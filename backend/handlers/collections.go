package handlers

import (
	"encoding/json"
	"net/http"

	"jrnlmd/auth"
	"jrnlmd/models"
)

func (h *Handler) GetCollections(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)

	cols, err := models.GetCollections(h.DB, sess.UserID)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	if cols == nil {
		cols = []*models.Collection{}
	}
	respondJSON(w, http.StatusOK, cols)
}

func (h *Handler) CreateCollection(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)

	var in models.CreateCollectionInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	if in.Title == "" {
		respondError(w, http.StatusBadRequest, "title is required")
		return
	}

	col, err := models.CreateCollection(h.DB, sess.UserID, &in)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusCreated, col)
}

func (h *Handler) UpdateCollection(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	id, err := parseIDParam(r, "id")
	if err != nil {
		respondError(w, http.StatusBadRequest, "invalid id")
		return
	}

	var in models.UpdateCollectionInput
	if err := json.NewDecoder(r.Body).Decode(&in); err != nil {
		respondError(w, http.StatusBadRequest, "invalid JSON")
		return
	}

	col, err := models.UpdateCollection(h.DB, id, sess.UserID, &in)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, col)
}

func (h *Handler) DeleteCollection(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	id, err := parseIDParam(r, "id")
	if err != nil {
		respondError(w, http.StatusBadRequest, "invalid id")
		return
	}

	if err := models.DeleteCollection(h.DB, id, sess.UserID); err != nil {
		respondError(w, http.StatusNotFound, err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
