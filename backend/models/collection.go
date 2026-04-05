package models

import (
	"database/sql"
	"fmt"
	"time"
)

type Collection struct {
	ID        int64   `json:"id"`
	UserID    int64   `json:"user_id"`
	Title     string  `json:"title"`
	Type      string  `json:"type"`
	Icon      *string `json:"icon,omitempty"`
	RefMonth  *string `json:"ref_month,omitempty"`
	Archived  bool    `json:"archived"`
	SortOrder int     `json:"sort_order"`
	CreatedAt string  `json:"created_at"`
}

type CreateCollectionInput struct {
	Title    string  `json:"title"`
	Type     string  `json:"type"`
	Icon     *string `json:"icon,omitempty"`
	RefMonth *string `json:"ref_month,omitempty"`
}

type UpdateCollectionInput struct {
	Title     *string `json:"title,omitempty"`
	Icon      *string `json:"icon,omitempty"`
	Archived  *bool   `json:"archived,omitempty"`
	SortOrder *int    `json:"sort_order,omitempty"`
}

func GetCollections(db *sql.DB, userID int64) ([]*Collection, error) {
	rows, err := db.Query(`SELECT id, user_id, title, type, icon, ref_month, archived, sort_order, created_at
		FROM collections WHERE user_id = ? ORDER BY sort_order ASC, id ASC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanCollections(rows)
}

func GetCollectionByID(db *sql.DB, id, userID int64) (*Collection, error) {
	row := db.QueryRow(`SELECT id, user_id, title, type, icon, ref_month, archived, sort_order, created_at
		FROM collections WHERE id = ? AND user_id = ?`, id, userID)
	return scanCollection(row)
}

func CreateCollection(db *sql.DB, userID int64, in *CreateCollectionInput) (*Collection, error) {
	now := time.Now().UTC().Format(time.RFC3339)

	res, err := db.Exec(`INSERT INTO collections (user_id, title, type, icon, ref_month, archived, sort_order, created_at)
		VALUES (?, ?, ?, ?, ?, 0, 0, ?)`,
		userID, in.Title, in.Type, in.Icon, in.RefMonth, now,
	)
	if err != nil {
		return nil, err
	}

	id, err := res.LastInsertId()
	if err != nil {
		return nil, err
	}

	return GetCollectionByID(db, id, userID)
}

func UpdateCollection(db *sql.DB, id, userID int64, in *UpdateCollectionInput) (*Collection, error) {
	setClauses := "id = id" // no-op start for building
	args := []interface{}{}

	if in.Title != nil {
		setClauses += ", title = ?"
		args = append(args, *in.Title)
	}
	if in.Icon != nil {
		setClauses += ", icon = ?"
		args = append(args, *in.Icon)
	}
	if in.Archived != nil {
		val := 0
		if *in.Archived {
			val = 1
		}
		setClauses += ", archived = ?"
		args = append(args, val)
	}
	if in.SortOrder != nil {
		setClauses += ", sort_order = ?"
		args = append(args, *in.SortOrder)
	}

	args = append(args, id, userID)
	_, err := db.Exec(fmt.Sprintf("UPDATE collections SET %s WHERE id = ? AND user_id = ?", setClauses), args...)
	if err != nil {
		return nil, err
	}

	return GetCollectionByID(db, id, userID)
}

func DeleteCollection(db *sql.DB, id, userID int64) error {
	res, err := db.Exec("DELETE FROM collections WHERE id = ? AND user_id = ?", id, userID)
	if err != nil {
		return err
	}
	n, _ := res.RowsAffected()
	if n == 0 {
		return fmt.Errorf("collection not found")
	}
	return nil
}

func GetAllCollectionsForUser(db *sql.DB, userID int64) ([]*Collection, error) {
	rows, err := db.Query(`SELECT id, user_id, title, type, icon, ref_month, archived, sort_order, created_at
		FROM collections WHERE user_id = ? ORDER BY sort_order ASC, id ASC`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanCollections(rows)
}

func CountUsers(db *sql.DB) (int, error) {
	var count int
	err := db.QueryRow("SELECT COUNT(*) FROM users").Scan(&count)
	return count, err
}

func scanCollection(row *sql.Row) (*Collection, error) {
	c := &Collection{}
	var archived int
	err := row.Scan(&c.ID, &c.UserID, &c.Title, &c.Type, &c.Icon, &c.RefMonth, &archived, &c.SortOrder, &c.CreatedAt)
	if err != nil {
		return nil, err
	}
	c.Archived = archived != 0
	return c, nil
}

func scanCollections(rows *sql.Rows) ([]*Collection, error) {
	var cols []*Collection
	for rows.Next() {
		c := &Collection{}
		var archived int
		err := rows.Scan(&c.ID, &c.UserID, &c.Title, &c.Type, &c.Icon, &c.RefMonth, &archived, &c.SortOrder, &c.CreatedAt)
		if err != nil {
			return nil, err
		}
		c.Archived = archived != 0
		cols = append(cols, c)
	}
	return cols, rows.Err()
}
