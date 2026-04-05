package handlers

import (
	"database/sql"
	"encoding/json"
	"net/http"

	"jrnlmd/auth"
	"jrnlmd/models"
)

type AuthHandler struct {
	DB    *sql.DB
	Store *auth.Store
}

func NewAuthHandler(db *sql.DB, store *auth.Store) *AuthHandler {
	return &AuthHandler{DB: db, Store: store}
}

func (h *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	if body.Username == "" || body.Password == "" {
		respondError(w, http.StatusBadRequest, "username and password are required")
		return
	}

	if err := auth.Login(h.DB, h.Store, w, body.Username, body.Password); err != nil {
		respondError(w, http.StatusUnauthorized, "invalid credentials")
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *AuthHandler) Logout(w http.ResponseWriter, r *http.Request) {
	auth.Logout(h.Store, w, r)
	respondJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	// Only allow if no users exist
	count, err := models.CountUsers(h.DB)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if count > 0 {
		respondError(w, http.StatusForbidden, "registration is closed")
		return
	}

	var body struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	if body.Username == "" || body.Password == "" {
		respondError(w, http.StatusBadRequest, "username and password are required")
		return
	}

	userID, err := auth.Register(h.DB, body.Username, body.Password)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	// Auto-login after registration
	token, err := h.Store.Create(userID, body.Username)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "registered but could not create session")
		return
	}

	http.SetCookie(w, &http.Cookie{
		Name:     auth.CookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(auth.SessionExpiry.Seconds()),
	})

	respondJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

// ChangePassword allows the authenticated user to change their password.
func (h *AuthHandler) ChangePassword(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	if sess == nil {
		respondError(w, http.StatusUnauthorized, "unauthorized")
		return
	}

	var body struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}
	if body.CurrentPassword == "" || body.NewPassword == "" {
		respondError(w, http.StatusBadRequest, "current_password and new_password are required")
		return
	}
	if len(body.NewPassword) < 8 {
		respondError(w, http.StatusBadRequest, "new password must be at least 8 characters")
		return
	}

	// Verify current password
	var hash string
	err := h.DB.QueryRow("SELECT password_hash FROM users WHERE id = ?", sess.UserID).Scan(&hash)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "db error")
		return
	}
	if !auth.CheckPassword(hash, body.CurrentPassword) {
		respondError(w, http.StatusUnauthorized, "current password is incorrect")
		return
	}

	// Hash and save new password
	newHash, err := auth.HashPassword(body.NewPassword)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "failed to hash password")
		return
	}
	if _, err := h.DB.Exec("UPDATE users SET password_hash = ? WHERE id = ?", newHash, sess.UserID); err != nil {
		respondError(w, http.StatusInternalServerError, "failed to update password")
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// Me returns the currently authenticated user's info without requiring middleware.
func (h *AuthHandler) Me(w http.ResponseWriter, r *http.Request) {
	cookie, err := r.Cookie(auth.CookieName)
	if err != nil {
		respondJSON(w, http.StatusOK, map[string]any{"authenticated": false})
		return
	}
	sess, ok := h.Store.Get(cookie.Value)
	if !ok {
		respondJSON(w, http.StatusOK, map[string]any{"authenticated": false})
		return
	}
	respondJSON(w, http.StatusOK, map[string]any{"authenticated": true, "username": sess.Username})
}

// CheckFirstRun returns whether registration is allowed (no users exist).
func (h *AuthHandler) CheckFirstRun(w http.ResponseWriter, r *http.Request) {
	count, err := models.CountUsers(h.DB)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}
	respondJSON(w, http.StatusOK, map[string]bool{"first_run": count == 0})
}
