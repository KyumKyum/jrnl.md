package models

import (
	"database/sql"
	"fmt"
	"time"
)

type Entry struct {
	ID            int64   `json:"id"`
	UserID        int64   `json:"user_id"`
	Collection    string  `json:"collection"`
	CollectionID  *int64  `json:"collection_id,omitempty"`
	Date          *string `json:"date,omitempty"`
	Month         *string `json:"month,omitempty"`
	Type          string  `json:"type"`
	State         string  `json:"state"`
	Signifier     string  `json:"signifier"`
	Content       string  `json:"content"`
	Highlight     *string `json:"highlight"`
	Indent        int     `json:"indent"`
	SortOrder     int     `json:"sort_order"`
	MigratedTo    *int64  `json:"migrated_to,omitempty"`
	MigratedFrom  *int64  `json:"migrated_from,omitempty"`
	CreatedAt     string  `json:"created_at"`
	UpdatedAt     string  `json:"updated_at"`
}

type CreateEntryInput struct {
	Collection   string  `json:"collection"`
	CollectionID *int64  `json:"collection_id,omitempty"`
	Date         *string `json:"date,omitempty"`
	Month        *string `json:"month,omitempty"`
	Type         string  `json:"type"`
	State        string  `json:"state,omitempty"`
	Signifier    string  `json:"signifier,omitempty"`
	Content      string  `json:"content"`
	Highlight    *string `json:"highlight,omitempty"`
	Indent       int     `json:"indent,omitempty"`
	SortOrder    int     `json:"sort_order,omitempty"`
}

type UpdateEntryInput struct {
	State     *string `json:"state,omitempty"`
	Content   *string `json:"content,omitempty"`
	Signifier *string `json:"signifier,omitempty"`
	Highlight *string `json:"highlight,omitempty"`
	Indent    *int    `json:"indent,omitempty"`
	SortOrder *int    `json:"sort_order,omitempty"`
}

func GetEntries(db *sql.DB, userID int64, collection, date, month string, collectionID *int64) ([]*Entry, error) {
	query := `SELECT id, user_id, collection, collection_id, date, month, type, state, signifier,
		content, highlight, indent, sort_order, migrated_to, migrated_from, created_at, updated_at
		FROM entries WHERE user_id = ? AND collection = ?`
	args := []interface{}{userID, collection}

	switch collection {
	case "daily":
		if date == "" {
			return nil, fmt.Errorf("date required for daily collection")
		}
		query += " AND date = ?"
		args = append(args, date)
	case "monthly", "future":
		if month == "" {
			return nil, fmt.Errorf("month required for %s collection", collection)
		}
		query += " AND month = ?"
		args = append(args, month)
	case "custom":
		if collectionID == nil {
			return nil, fmt.Errorf("collection_id required for custom collection")
		}
		query += " AND collection_id = ?"
		args = append(args, *collectionID)
	}

	query += " ORDER BY sort_order ASC, id ASC"

	rows, err := db.Query(query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	return scanEntries(rows)
}

func GetEntryByID(db *sql.DB, id, userID int64) (*Entry, error) {
	row := db.QueryRow(`SELECT id, user_id, collection, collection_id, date, month, type, state, signifier,
		content, highlight, indent, sort_order, migrated_to, migrated_from, created_at, updated_at
		FROM entries WHERE id = ? AND user_id = ?`, id, userID)
	return scanEntry(row)
}

func CreateEntry(db *sql.DB, userID int64, in *CreateEntryInput) (*Entry, error) {
	now := time.Now().UTC().Format(time.RFC3339)
	state := in.State
	if state == "" {
		state = "open"
	}

	res, err := db.Exec(`INSERT INTO entries
		(user_id, collection, collection_id, date, month, type, state, signifier, content, highlight, indent, sort_order, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		userID, in.Collection, in.CollectionID, in.Date, in.Month,
		in.Type, state, in.Signifier, in.Content, in.Highlight,
		in.Indent, in.SortOrder, now, now,
	)
	if err != nil {
		return nil, err
	}

	id, err := res.LastInsertId()
	if err != nil {
		return nil, err
	}

	return GetEntryByID(db, id, userID)
}

func UpdateEntry(db *sql.DB, id, userID int64, in *UpdateEntryInput) (*Entry, error) {
	now := time.Now().UTC().Format(time.RFC3339)

	setClauses := "updated_at = ?"
	args := []interface{}{now}

	if in.State != nil {
		setClauses += ", state = ?"
		args = append(args, *in.State)
	}
	if in.Content != nil {
		setClauses += ", content = ?"
		args = append(args, *in.Content)
	}
	if in.Signifier != nil {
		setClauses += ", signifier = ?"
		args = append(args, *in.Signifier)
	}
	if in.Highlight != nil {
		if *in.Highlight == "" {
			setClauses += ", highlight = NULL"
		} else {
			setClauses += ", highlight = ?"
			args = append(args, *in.Highlight)
		}
	}
	if in.Indent != nil {
		setClauses += ", indent = ?"
		args = append(args, *in.Indent)
	}
	if in.SortOrder != nil {
		setClauses += ", sort_order = ?"
		args = append(args, *in.SortOrder)
	}

	args = append(args, id, userID)
	_, err := db.Exec(fmt.Sprintf("UPDATE entries SET %s WHERE id = ? AND user_id = ?", setClauses), args...)
	if err != nil {
		return nil, err
	}

	return GetEntryByID(db, id, userID)
}

func DeleteEntry(db *sql.DB, id, userID int64) error {
	res, err := db.Exec("DELETE FROM entries WHERE id = ? AND user_id = ?", id, userID)
	if err != nil {
		return err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return fmt.Errorf("entry not found")
	}
	return nil
}

func MigrateEntry(db *sql.DB, originID, userID int64, targetCollection, targetDate, targetMonth string, targetCollectionID *int64) (*Entry, error) {
	origin, err := GetEntryByID(db, originID, userID)
	if err != nil {
		return nil, fmt.Errorf("origin entry not found: %w", err)
	}

	// Determine new state for origin
	newState := "migrated"
	if targetCollection == "future" {
		newState = "scheduled"
	}

	now := time.Now().UTC().Format(time.RFC3339)

	// Create the new entry in the target
	res, err := db.Exec(`INSERT INTO entries
		(user_id, collection, collection_id, date, month, type, state, signifier, content, highlight, indent, sort_order, migrated_from, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, 'open', ?, ?, NULL, ?, 0, ?, ?, ?)`,
		userID, targetCollection, targetCollectionID,
		nullStr(targetDate), nullStr(targetMonth),
		origin.Type, origin.Signifier, origin.Content,
		origin.Indent, originID, now, now,
	)
	if err != nil {
		return nil, fmt.Errorf("create target entry: %w", err)
	}

	newID, err := res.LastInsertId()
	if err != nil {
		return nil, err
	}

	// Update original entry
	_, err = db.Exec(`UPDATE entries SET state = ?, migrated_to = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
		newState, newID, now, originID, userID,
	)
	if err != nil {
		return nil, fmt.Errorf("update origin entry: %w", err)
	}

	return GetEntryByID(db, newID, userID)
}

func GetAllEntriesForUser(db *sql.DB, userID int64) ([]*Entry, error) {
	rows, err := db.Query(`SELECT id, user_id, collection, collection_id, date, month, type, state, signifier,
		content, highlight, indent, sort_order, migrated_to, migrated_from, created_at, updated_at
		FROM entries WHERE user_id = ? ORDER BY id ASC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanEntries(rows)
}

func GetDatesWithEntriesForMonth(db *sql.DB, userID int64, month string) ([]string, error) {
	rows, err := db.Query(`SELECT DISTINCT date FROM entries
		WHERE user_id = ? AND collection = 'daily' AND date LIKE ?
		ORDER BY date ASC`, userID, month+"%")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var dates []string
	for rows.Next() {
		var d string
		if err := rows.Scan(&d); err != nil {
			return nil, err
		}
		dates = append(dates, d)
	}
	return dates, rows.Err()
}

type SearchResult struct {
	ID              int64   `json:"id"`
	UserID          int64   `json:"user_id"`
	Collection      string  `json:"collection"`
	CollectionID    *int64  `json:"collection_id,omitempty"`
	Date            *string `json:"date,omitempty"`
	Month           *string `json:"month,omitempty"`
	Type            string  `json:"type"`
	State           string  `json:"state"`
	Signifier       string  `json:"signifier"`
	Content         string  `json:"content"`
	Highlight       *string `json:"highlight"`
	Indent          int     `json:"indent"`
	SortOrder       int     `json:"sort_order"`
	MigratedTo      *int64  `json:"migrated_to,omitempty"`
	MigratedFrom    *int64  `json:"migrated_from,omitempty"`
	CreatedAt       string  `json:"created_at"`
	UpdatedAt       string  `json:"updated_at"`
	Snippet         string  `json:"snippet"`
	CollectionTitle string  `json:"collection_title,omitempty"`
}

func SearchEntries(db *sql.DB, userID int64, q, types, highlight, state, from, to string) ([]*SearchResult, error) {
	// Use FTS5 for full-text search
	baseQuery := `SELECT e.id, e.user_id, e.collection, e.collection_id, e.date, e.month, e.type, e.state, e.signifier,
		e.content, e.highlight, e.indent, e.sort_order, e.migrated_to, e.migrated_from, e.created_at, e.updated_at,
		snippet(entries_fts, 0, '<mark>', '</mark>', '...', 20) AS snippet
		FROM entries_fts
		JOIN entries e ON e.id = entries_fts.rowid
		WHERE entries_fts MATCH ? AND e.user_id = ?`

	args := []interface{}{q, userID}

	if types != "" {
		baseQuery += " AND e.type IN (" + buildInPlaceholders(types) + ")"
		for _, t := range splitCSV(types) {
			args = append(args, t)
		}
	}
	if highlight != "" {
		baseQuery += " AND e.highlight = ?"
		args = append(args, highlight)
	}
	if state != "" {
		baseQuery += " AND e.state IN (" + buildInPlaceholders(state) + ")"
		for _, s := range splitCSV(state) {
			args = append(args, s)
		}
	}
	if from != "" {
		baseQuery += " AND (e.date >= ? OR e.month >= ?)"
		args = append(args, from, from[:7])
	}
	if to != "" {
		baseQuery += " AND (e.date <= ? OR e.month <= ?)"
		args = append(args, to, to[:7])
	}

	baseQuery += " ORDER BY e.date DESC, e.month DESC, e.id DESC LIMIT 100"

	rows, err := db.Query(baseQuery, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var results []*SearchResult
	for rows.Next() {
		r := &SearchResult{}
		err := rows.Scan(
			&r.ID, &r.UserID, &r.Collection, &r.CollectionID, &r.Date, &r.Month,
			&r.Type, &r.State, &r.Signifier, &r.Content, &r.Highlight,
			&r.Indent, &r.SortOrder, &r.MigratedTo, &r.MigratedFrom,
			&r.CreatedAt, &r.UpdatedAt, &r.Snippet,
		)
		if err != nil {
			return nil, err
		}
		results = append(results, r)
	}
	return results, rows.Err()
}

// scanEntry scans a single *sql.Row into an Entry.
func scanEntry(row *sql.Row) (*Entry, error) {
	e := &Entry{}
	err := row.Scan(
		&e.ID, &e.UserID, &e.Collection, &e.CollectionID, &e.Date, &e.Month,
		&e.Type, &e.State, &e.Signifier, &e.Content, &e.Highlight,
		&e.Indent, &e.SortOrder, &e.MigratedTo, &e.MigratedFrom,
		&e.CreatedAt, &e.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}
	return e, nil
}

// scanEntries scans multiple rows into Entry slice.
func scanEntries(rows *sql.Rows) ([]*Entry, error) {
	var entries []*Entry
	for rows.Next() {
		e := &Entry{}
		err := rows.Scan(
			&e.ID, &e.UserID, &e.Collection, &e.CollectionID, &e.Date, &e.Month,
			&e.Type, &e.State, &e.Signifier, &e.Content, &e.Highlight,
			&e.Indent, &e.SortOrder, &e.MigratedTo, &e.MigratedFrom,
			&e.CreatedAt, &e.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}
		entries = append(entries, e)
	}
	return entries, rows.Err()
}

func nullStr(s string) interface{} {
	if s == "" {
		return nil
	}
	return s
}

func splitCSV(s string) []string {
	var out []string
	start := 0
	for i := 0; i <= len(s); i++ {
		if i == len(s) || s[i] == ',' {
			part := s[start:i]
			if part != "" {
				out = append(out, part)
			}
			start = i + 1
		}
	}
	return out
}

func buildInPlaceholders(csv string) string {
	parts := splitCSV(csv)
	if len(parts) == 0 {
		return "?"
	}
	placeholders := "?"
	for i := 1; i < len(parts); i++ {
		placeholders += ", ?"
	}
	return placeholders
}
