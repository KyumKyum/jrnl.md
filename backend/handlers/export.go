package handlers

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"time"

	"jrnlmd/auth"
	"jrnlmd/models"
)

type exportData struct {
	ExportedAt  string                `json:"exported_at"`
	Entries     []*models.Entry       `json:"entries"`
	Collections []*models.Collection  `json:"collections"`
}

func (h *Handler) Export(w http.ResponseWriter, r *http.Request) {
	sess := auth.SessionFromContext(r)
	format := r.URL.Query().Get("format")

	entries, err := models.GetAllEntriesForUser(h.DB, sess.UserID)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if entries == nil {
		entries = []*models.Entry{}
	}

	collections, err := models.GetAllCollectionsForUser(h.DB, sess.UserID)
	if err != nil {
		respondError(w, http.StatusInternalServerError, err.Error())
		return
	}
	if collections == nil {
		collections = []*models.Collection{}
	}

	today := time.Now().UTC().Format("2006-01-02")

	switch format {
	case "json":
		data := exportData{
			ExportedAt:  time.Now().UTC().Format(time.RFC3339),
			Entries:     entries,
			Collections: collections,
		}
		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="jrnl-md-export-%s.json"`, today))
		json.NewEncoder(w).Encode(data)

	case "md":
		md := buildMarkdownExport(entries, collections)
		w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
		w.Header().Set("Content-Disposition", fmt.Sprintf(`attachment; filename="jrnl-md-export-%s.md"`, today))
		fmt.Fprint(w, md)

	default:
		respondError(w, http.StatusBadRequest, "format must be 'json' or 'md'")
	}
}

func buildMarkdownExport(entries []*models.Entry, collections []*models.Collection) string {
	var sb strings.Builder

	sb.WriteString("# jrnl.md Export\n\n")

	// Group entries by collection type
	futureByMonth := map[string][]*models.Entry{}
	monthlyByMonth := map[string][]*models.Entry{}
	dailyByDate := map[string][]*models.Entry{}
	customByCollectionID := map[int64][]*models.Entry{}

	for _, e := range entries {
		switch e.Collection {
		case "future":
			key := ""
			if e.Month != nil {
				key = *e.Month
			}
			futureByMonth[key] = append(futureByMonth[key], e)
		case "monthly":
			key := ""
			if e.Month != nil {
				key = *e.Month
			}
			monthlyByMonth[key] = append(monthlyByMonth[key], e)
		case "daily":
			key := ""
			if e.Date != nil {
				key = *e.Date
			}
			dailyByDate[key] = append(dailyByDate[key], e)
		case "custom":
			if e.CollectionID != nil {
				customByCollectionID[*e.CollectionID] = append(customByCollectionID[*e.CollectionID], e)
			}
		}
	}

	// Future Log
	sb.WriteString("# Future Log\n\n")
	for month, es := range futureByMonth {
		sb.WriteString(fmt.Sprintf("## %s\n", formatMonth(month)))
		for _, e := range es {
			sb.WriteString(formatEntryMD(e))
		}
		sb.WriteString("\n")
	}

	// Monthly Log
	sb.WriteString("# Monthly Log\n\n")
	for month, es := range monthlyByMonth {
		sb.WriteString(fmt.Sprintf("## %s\n", formatMonth(month)))
		for _, e := range es {
			sb.WriteString(formatEntryMD(e))
		}
		sb.WriteString("\n")
	}

	// Daily Log
	sb.WriteString("# Daily Log\n\n")
	for date, es := range dailyByDate {
		sb.WriteString(fmt.Sprintf("## %s\n", formatDate(date)))
		for _, e := range es {
			sb.WriteString(formatEntryMD(e))
		}
		sb.WriteString("\n")
	}

	// Custom Collections
	if len(customByCollectionID) > 0 {
		sb.WriteString("# Collections\n\n")
		// Build a lookup map for collections
		colMap := map[int64]*models.Collection{}
		for _, c := range collections {
			colMap[c.ID] = c
		}
		for colID, es := range customByCollectionID {
			title := fmt.Sprintf("Collection %d", colID)
			if col, ok := colMap[colID]; ok {
				title = col.Title
				if col.Icon != nil && *col.Icon != "" {
					title = *col.Icon + " " + title
				}
			}
			sb.WriteString(fmt.Sprintf("## %s\n", title))
			for _, e := range es {
				sb.WriteString(formatEntryMD(e))
			}
			sb.WriteString("\n")
		}
	}

	return sb.String()
}

func formatEntryMD(e *models.Entry) string {
	indent := strings.Repeat("  ", e.Indent)

	// Bullet symbol
	bullet := bulletSymbol(e)

	// Signifier prefix
	prefix := ""
	switch e.Signifier {
	case "priority":
		prefix = "* "
	case "inspiration":
		prefix = "! "
	}

	// Highlight suffix
	highlightSuffix := ""
	if e.Highlight != nil {
		switch *e.Highlight {
		case "warm":
			highlightSuffix = " [🔥]"
		case "cool":
			highlightSuffix = " [🧊]"
		}
	}

	return fmt.Sprintf("%s%s %s%s%s\n", indent, bullet, prefix, e.Content, highlightSuffix)
}

func bulletSymbol(e *models.Entry) string {
	if e.Type == "event" {
		return "○"
	}
	if e.Type == "note" {
		return "-"
	}
	// task
	switch e.State {
	case "complete":
		return "×"
	case "migrated":
		return ">"
	case "scheduled":
		return "<"
	case "irrelevant":
		return "~~•~~"
	default:
		return "•"
	}
}

func formatMonth(month string) string {
	if month == "" {
		return "Unknown"
	}
	t, err := time.Parse("2006-01", month)
	if err != nil {
		return month
	}
	return t.Format("January 2006")
}

func formatDate(date string) string {
	if date == "" {
		return "Unknown"
	}
	t, err := time.Parse("2006-01-02", date)
	if err != nil {
		return date
	}
	return fmt.Sprintf("%s — %s", date, t.Format("Monday"))
}
