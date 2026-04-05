package handlers

import (
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/go-chi/chi/v5"

	"jrnlmd/auth"
	"jrnlmd/models"
)

func (h *Handler) GetEntries(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	q := r.URL.Query()

	collection := q.Get("collection")
	date := q.Get("date")
	month := q.Get("month")
	var collectionID *int64
	if cidStr := q.Get("collection_id"); cidStr != "" {
		cid, err := strconv.ParseInt(cidStr, 10, 64)
		if err != nil {
			respondError(w, http.StatusBadRequest, "invalid collection_id")
			return
		}
		collectionID = &cid
	}

	entries, err := models.GetEntries(h.DB, sess.UserID, collection, date, month, collectionID)
	if err != nil {
		respondError(w, http.StatusBadRequest, err.Error())
		return
	}

	if entries == nil {
		entries = []*models.Entry{}
	}
	respondJSON(w, http.StatusOK, entries)
}

func (h *Handler) CreateEntry(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)

	var in models.CreateEntryInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	entry, err := models.CreateEntry(h.DB, sess.UserID, &in)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusCreated, entry)
}

func (h *Handler) UpdateEntry(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	id, err := parseIDParam(r, "id")
	if err != nil {
		respondError(w, http.StatusBadRequest, "invalid id")
		return
	}

	var in models.UpdateEntryInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	entry, err := models.UpdateEntry(h.DB, id, sess.UserID, &in)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, entry)
}

func (h *Handler) DeleteEntry(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	id, err := parseIDParam(r, "id")
	if err != nil {
		respondError(w, http.StatusBadRequest, "invalid id")
		return
	}

	if err := models.DeleteEntry(h.DB, id, sess.UserID); err != nil {
		respondError(w, http.StatusNotFound, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (h *Handler) MigrateEntry(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	id, err := parseIDParam(r, "id")
	if err != nil {
		respondError(w, http.StatusBadRequest, "invalid id")
		return
	}

	var body struct {
		TargetCollection   string  `json:"target_collection"`
		TargetDate         string  `json:"target_date,omitempty"`
		TargetMonth        string  `json:"target_month,omitempty"`
		TargetCollectionID *int64  `json:"target_collection_id,omitempty"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	if body.TargetCollection == "" {
		respondError(w, http.StatusBadRequest, "target_collection is required")
		return
	}

	entry, err := models.MigrateEntry(h.DB, id, sess.UserID,
		body.TargetCollection, body.TargetDate, body.TargetMonth, body.TargetCollectionID)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusCreated, entry)
}

func parseIDParam(r *http.Request, name string) (int64, error) {
	return strconv.ParseInt(chi.URLParam(r, name), 10, 64)
}
