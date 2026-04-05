-- Users table
CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL
);

-- Collections table
CREATE TABLE IF NOT EXISTS collections (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id),
    title      TEXT NOT NULL,
    type       TEXT NOT NULL CHECK (type IN ('future', 'monthly', 'custom')),
    icon       TEXT,
    ref_month  TEXT,
    archived   INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
);

-- Entries table
CREATE TABLE IF NOT EXISTS entries (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id        INTEGER NOT NULL REFERENCES users(id),
    collection     TEXT NOT NULL CHECK (collection IN ('daily', 'monthly', 'future', 'custom')),
    collection_id  INTEGER REFERENCES collections(id),
    date           TEXT,
    month          TEXT,
    type           TEXT NOT NULL CHECK (type IN ('task', 'event', 'note')),
    state          TEXT NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'complete', 'migrated', 'scheduled', 'irrelevant')),
    signifier      TEXT NOT NULL DEFAULT '' CHECK (signifier IN ('', 'priority', 'inspiration')),
    content        TEXT NOT NULL DEFAULT '',
    highlight      TEXT CHECK (highlight IS NULL OR highlight IN ('warm', 'cool')),
    indent         INTEGER NOT NULL DEFAULT 0 CHECK (indent BETWEEN 0 AND 3),
    sort_order     INTEGER NOT NULL DEFAULT 0,
    migrated_to    INTEGER REFERENCES entries(id),
    migrated_from  INTEGER REFERENCES entries(id),
    created_at     TEXT NOT NULL,
    updated_at     TEXT NOT NULL
);

-- FTS5 virtual table for full-text search
CREATE VIRTUAL TABLE IF NOT EXISTS entries_fts USING fts5(
    content,
    content='entries',
    content_rowid='id'
);

-- Triggers to keep FTS in sync
CREATE TRIGGER IF NOT EXISTS entries_ai AFTER INSERT ON entries BEGIN
    INSERT INTO entries_fts(rowid, content) VALUES (new.id, new.content);
END;

CREATE TRIGGER IF NOT EXISTS entries_ad AFTER DELETE ON entries BEGIN
    INSERT INTO entries_fts(entries_fts, rowid, content) VALUES ('delete', old.id, old.content);
END;

CREATE TRIGGER IF NOT EXISTS entries_au AFTER UPDATE ON entries BEGIN
    INSERT INTO entries_fts(entries_fts, rowid, content) VALUES ('delete', old.id, old.content);
    INSERT INTO entries_fts(rowid, content) VALUES (new.id, new.content);
END;
