package handlers

import (
	"net/http"

	"jrnlmd/auth"
	"jrnlmd/models"
)

func (h *Handler) Search(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	q := r.URL.Query()

	keyword := q.Get("q")
	if keyword == "" {
		respondError(w, http.StatusBadRequest, "q parameter is required")
		return
	}

	types := q.Get("type")
	highlight := q.Get("highlight")
	state := q.Get("state")
	from := q.Get("from")
	to := q.Get("to")

	results, err := models.SearchEntries(h.DB, sess.UserID, keyword, types, highlight, state, from, to)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	if results == nil {
		results = []*models.SearchResult{}
	}
	respondJSON(w, http.StatusOK, results)
}
