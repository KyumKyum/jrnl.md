package handlers

import (
	"net/http"

	"github.com/go-chi/chi/v5"

	"jrnlmd/auth"
	"jrnlmd/models"
)

func (h *Handler) StatsMonth(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	month := chi.URLParam(r, "month")

	if month == "" {
		respondError(w, http.StatusBadRequest, "month is required")
		return
	}

	dates, err := models.GetDatesWithEntriesForMonth(h.DB, sess.UserID, month)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	if dates == nil {
		dates = []string{}
	}

	respondJSON(w, http.StatusOK, map[string][]string{
		"dates_with_entries": dates,
	})
}
