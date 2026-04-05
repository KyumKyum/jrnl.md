package main

import (
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net/http"
	"os"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"jrnlmd/auth"
	"jrnlmd/db"
	"jrnlmd/handlers"
)

func main() {
	migrate := flag.Bool("migrate", false, "run database migrations and exit")
	flag.Parse()

	dbPath := os.Getenv("JRNL_DB_PATH")
	if dbPath == "" {
		dbPath = "./data/jrnl.db"
	}

	database, err := db.Open(dbPath)
	if err != nil {
		log.Fatalf("failed to open database: %v", err)
	}
	defer database.Close()

	if *migrate {
		fmt.Println("Migrations applied successfully.")
		return
	}

	sessionStore := auth.DefaultStore

	h := handlers.New(database)
	authH := handlers.NewAuthHandler(database, sessionStore)

	r := chi.NewRouter()
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(corsMiddleware)

	// Auth routes (public)
	r.Route("/api/auth", func(r chi.Router) {
		r.Post("/login", authH.Login)
		r.Post("/logout", authH.Logout)
		r.Post("/register", authH.Register)
		r.Get("/first-run", authH.CheckFirstRun)
		r.Get("/me", authH.Me)
		r.With(auth.Middleware(sessionStore)).Put("/password", authH.ChangePassword)
	})

	// Protected API routes
	r.Group(func(r chi.Router) {
		r.Use(auth.Middleware(sessionStore))

		// Entries
		r.Get("/api/entries", h.GetEntries)
		r.Post("/api/entries", h.CreateEntry)
		r.Put("/api/entries/{id}", h.UpdateEntry)
		r.Delete("/api/entries/{id}", h.DeleteEntry)
		r.Post("/api/entries/{id}/migrate", h.MigrateEntry)

		// Collections
		r.Get("/api/collections", h.GetCollections)
		r.Post("/api/collections", h.CreateCollection)
		r.Put("/api/collections/{id}", h.UpdateCollection)
		r.Delete("/api/collections/{id}", h.DeleteCollection)

		// Search
		r.Get("/api/search", h.Search)

		// Stats
		r.Get("/api/stats/month/{month}", h.StatsMonth)

		// Export
		r.Get("/api/export", h.Export)
	})

	// Serve frontend static files
	r.Get("/*", frontendHandler())

	addr := ":8080"
	log.Printf("jrnl.md server starting on %s", addr)
	if err := http.ListenAndServe(addr, r); err != nil {
		log.Fatalf("server error: %v", err)
	}
}

func frontendHandler() http.HandlerFunc {
	// Try ./frontend/dist (Docker) then ../frontend/dist (local dev)
	distPath := "./frontend/dist"
	if info, err := os.Stat(distPath); err != nil || !info.IsDir() {
		distPath = "../frontend/dist"
	}
	if info, err := os.Stat(distPath); err == nil && info.IsDir() {
		fsys := os.DirFS(distPath)
		fileServer := http.FileServer(http.FS(fsys))
		return func(w http.ResponseWriter, r *http.Request) {
			// Try to serve the file; if not found, serve index.html for SPA routing
			path := r.URL.Path
			if path == "/" || path == "" {
				path = "/index.html"
			}
			if _, err := fs.Stat(fsys, path[1:]); err != nil {
				// File not found → serve index.html for SPA routing
				r2 := r.Clone(r.Context())
				r2.URL.Path = "/"
				http.ServeFile(w, r2, distPath+"/index.html")
				return
			}
			fileServer.ServeHTTP(w, r)
		}
	}

	// Fallback: 404 with helpful message
	return func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/" || r.URL.Path == "" {
			w.Header().Set("Content-Type", "text/html")
			fmt.Fprint(w, `<!DOCTYPE html><html><body>
<h1>jrnl.md</h1>
<p>Frontend not built. Run <code>cd frontend && npm run build</code> first.</p>
</body></html>`)
			return
		}
		http.NotFound(w, r)
	}
}

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", r.Header.Get("Origin"))
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}
