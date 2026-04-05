# jrnl.md — Self-Hostable Bullet Journal Application

## Overview

jrnl.md is a minimal, self-hostable bullet journal (BUJO) web application that faithfully implements the traditional Bullet Journal methodology by Ryder Carroll. It is a single-page application (SPA) with authentication, designed for personal productivity.

---

## Tech Stack

- **Frontend:** React (Vite), TypeScript, Tailwind CSS, shadcn/ui
- **Backend:** Go — minimal surface area (`net/http`, standard library preferred, chi router if needed)
- **Database:** SQLite (single-file, self-host friendly)
- **Auth:** Session-based (bcrypt password hashing, HTTP-only cookies)
- **Deployment:** Single Docker container (multi-stage build), compatible with Traefik reverse proxy
- **PWA:** Installable via `manifest.json` + basic service worker (see PWA section)

---

## Architecture

```
jrnl-md/
├── CLAUDE.md
├── docker-compose.yml
├── Dockerfile
├── backend/
│   ├── main.go
│   ├── auth/          # login, session, middleware
│   ├── handlers/      # REST API handlers
│   ├── models/        # DB models & queries
│   └── db/
│       └── migrations/
├── frontend/
│   ├── public/
│   │   ├── manifest.json
│   │   └── icons/            # PWA icons (192x192, 512x512)
│   ├── src/
│   │   ├── App.tsx
│   │   ├── sw.ts              # service worker (minimal, app-shell only)
│   │   ├── pages/
│   │   │   ├── LoginPage.tsx
│   │   │   └── JournalPage.tsx   # single main page
│   │   ├── components/
│   │   │   ├── Sidebar.tsx       # tab navigation
│   │   │   ├── IndexLog.tsx
│   │   │   ├── FutureLog.tsx
│   │   │   ├── MonthlyLog.tsx
│   │   │   ├── DailyLog.tsx
│   │   │   ├── Calendar.tsx
│   │   │   ├── EntryList.tsx
│   │   │   ├── EntryInput.tsx
│   │   │   ├── MigrateModal.tsx
│   │   │   ├── HelpButton.tsx
│   │   │   ├── SearchBar.tsx
│   │   │   ├── UndoToast.tsx
│   │   │   ├── CustomCollectionView.tsx
│   │   │   └── ExportDialog.tsx
│   │   ├── hooks/
│   │   │   └── useUndo.ts
│   │   ├── lib/
│   │   │   └── api.ts            # fetch wrapper
│   │   └── types/
│   │       └── entry.ts
│   └── index.html
└── data/                          # SQLite DB volume mount
```

---

## Pages

### 1. Login Page (`/login`)
- Simple centered card: username + password fields, submit button.
  - Password should be modifiable - add a password change option in setting page.
- On success → redirect to `/`.
- On failure → inline error message. No toast libraries.
- First-run: if no users exist, show a "Create Account" form instead (single-user mode).

### 2. Journal Page (`/`) — Authenticated
- **Single page** with a left-side tab bar (vertical) to switch between the 4 core collections:
  1. Index
  2. Future Log
  3. Monthly Log
  4. Daily Log (default active tab)
- All tab content renders in the same main content area. No page navigation; state-driven rendering.
- **Global search bar** at the top of the content area (see Search & Filter section).

---

## Core Collections (Tabs)

### Tab 1: Index

The Index is the table of contents for the entire journal.

- Displays a list of all collections (Future Log months, Monthly Log months, custom collections) with their page/date references.
- Each entry shows: **title**, **type** (future / monthly / custom), **date range**.
- Entries are auto-generated as the user creates monthly/future logs.
- **Migration action:** Each index entry has a `→` (migrate) button to move its items into Future Log or Monthly Log via a modal.

**Custom Collections:**
- A `+ New Collection` button at the bottom of the Index list.
- Opens an inline form: title input + optional icon/emoji picker.
- Custom collections appear in the Index alongside month-based entries, sorted by `sort_order` (drag to reorder).
- Clicking a custom collection opens `CustomCollectionView.tsx` in the main content area — a simple entry list with rapid logging input, same bullet system as Daily Log.
- Examples: "Books to Read", "Project Ideas", "Habit Tracker", "Gift Ideas".
- Custom collections can be archived (hidden from Index but data preserved) or deleted (with confirmation).

### Tab 2: Future Log

A 6-month overview for long-term planning.

- **Header** displays the **year** prominently (e.g., "2026" or "2026–2027" if the 6-month window spans two years). Updates automatically based on the visible month range.
- Displays a grid/list of **6 month blocks** (configurable start month).
- Each month block shows entries (tasks, events, notes) assigned to that month.
- Users can add entries directly to any future month.
- Navigation arrows to shift the 6-month window forward/backward.
- Entries here can be **migrated forward** into a Monthly Log when that month arrives.

**Layout:**
```
┌──────────────┬──────────────┐
│   January    │   February   │
│ • task 1     │ ○ event A    │
│ • task 2     │ - note B     │
├──────────────┼──────────────┤
│   March      │   April      │
│              │ • task 3     │
├──────────────┼──────────────┤
│   May        │   June       │
│ ○ event C    │              │
└──────────────┴──────────────┘
```

### Tab 3: Monthly Log

Two-part view for the selected month:

**Left panel — Calendar page:**
- Vertical list of all days in the month (number + day-of-week abbreviation).
- Each day row can have a brief event/task note inline.

**Right panel — Task page:**
- A running list of tasks, events, and notes for the month.
- Items can be migrated from here → Future Log (scheduled later) or marked complete/irrelevant.

**Highlights summary:**
- Below the task list, a collapsible "Highlights" section shows all highlighted entries from that month's daily logs, grouped by color:
  - 🔥 **Key Moments** (warm highlights)
  - 🧊 **Follow-ups** (cool highlights)
- Each highlight links back to its source date in the Daily Log.

**Month selector:** Dropdown or left/right arrows to navigate between months.

### Tab 4: Daily Log (Default)

The primary workspace. Two-column layout:

**Left column — Calendar widget:**
- Mini calendar for the current month.
- Click a date → loads that day's log on the right.
- Visual indicators (dots) on dates that have entries.
- Today is highlighted.

**Right column — Day's rapid log:**
- Header: full date (e.g., "Monday, April 6, 2026").
- A vertical list of entries for that day, each with a bullet signifier.
- **Mode toggle** in the top-right of the right column — a compact icon button that switches between the two modes. Shows a **pencil icon** (✏️) for Rapid Log mode and a **book-open icon** (📖) for Reflection mode.

#### Mode 1: Rapid Log Mode (Default)
- The standard capture mode. Optimized for speed.
- Input field at the bottom for rapid entry (see Rapid Logging below).
- Entries are editable inline (click to edit, Enter to save, Esc to cancel).
- Entries can be reordered (drag or keyboard).
- No highlighting available in this mode — focus is purely on capture.

#### Mode 2: Reflection Mode
- All entries are **read-only / fixed** — no editing, no reordering, no new entries.
- Purpose: step back, review the day, and intentionally process what was logged.
- **Migration controls appear** — each open task shows migrate (`>`) and schedule (`<`) action buttons.
- Bulk actions bar at the top: "Mark complete", "Mark irrelevant", "Migrate selected".

**Highlighting (2 colors):**
Reflection mode enables a two-color highlighting system for mindful review:

| Color                        | Label          | Purpose                                                        |
|------------------------------|----------------|----------------------------------------------------------------|
| **Warm** (amber / `--highlight-warm`) | 🔥 Key Moment   | Mark entries that were meaningful, impactful, or worth remembering — wins, insights, turning points. These feed into personal growth and gratitude tracking. |
| **Cool** (blue / `--highlight-cool`)  | 🧊 Follow-up    | Mark entries that need further action, deeper thought, or future attention — unresolved threads, ideas to explore, things to revisit. These are migration candidates. |

- User clicks/taps an entry to cycle: **no highlight → warm → cool → no highlight**.
- Highlights are persisted on the entry (`highlight` field: `null`, `"warm"`, `"cool"`).
- Highlighted entries surface in the **Monthly Log** as a "Highlights" summary section, grouped by color, giving the user a filtered view of what mattered and what still needs attention.

---

## Rapid Logging System

Every entry has a **type** (bullet) and optional **signifiers**.

### Bullet Types

| Symbol | Type   | Description                     |
|--------|--------|---------------------------------|
| `•`    | Task   | An actionable item              |
| `○`    | Event  | A date-related experience/event |
| `-`    | Note   | A fact, idea, or observation    |

### Task States

| Symbol | State       | Description                          |
|--------|-------------|--------------------------------------|
| `•`    | Open        | Not yet started                      |
| `×`    | Complete    | Done                                 |
| `>`    | Migrated    | Moved to another collection/month    |
| `<`    | Scheduled   | Moved to Future Log                  |
| `~~•~~`| Irrelevant  | Strikethrough — no longer matters    |

### Signifiers (Optional Prefixes)

| Symbol | Meaning     |
|--------|-------------|
| `*`    | Priority    |
| `!`    | Inspiration |

### Input Behavior

- Default new entry type: **Task** (`•`).
- User can cycle type with a keyboard shortcut (e.g., `Ctrl+Shift+T` to cycle `• → ○ → -`).
- Typing `*` or `!` at the start of input toggles the signifier.
- Press `Enter` to submit entry. Press `Shift+Enter` for newline within an entry.
- Entries support **nesting** (indent level 0–3) via `Tab` / `Shift+Tab`.

---

## Search & Filter

A global search system accessible from any tab.

### Search Bar (`SearchBar.tsx`)
- Positioned at the **top of the content area**, always visible.
- Activated by clicking or pressing `Ctrl+K` (global shortcut).
- Uses shadcn/ui `Command` (cmdk-style) palette for a polished experience.

### Search Capabilities
- **Full-text search** across all entry content, all collections.
- Results grouped by collection type (Daily → Monthly → Future → Custom).
- Each result shows: bullet type icon, content snippet (with match highlighted), date/month, and collection name.
- Clicking a result navigates to that entry's location (switches tab, selects date/month).

### Filters (collapsible row below search input)
- **Entry type:** Task / Event / Note (multi-select toggle buttons)
- **Signifier:** Priority / Inspiration
- **Highlight:** 🔥 Key Moment / 🧊 Follow-up
- **State:** Open / Complete / Migrated / Scheduled / Irrelevant
- **Date range:** From / To date pickers
- Filters combine with AND logic. Active filter count shown as a badge.

### API
```
GET /api/search?q=keyword&type=task,event&highlight=warm&from=2026-01-01&to=2026-04-06
```
- Backend uses SQLite FTS5 (full-text search) for fast queries.
- Returns entries with match context and collection metadata.

---

## Migration

Migration is a core BUJO concept — reviewing and intentionally moving entries.

### Migration Modal (`MigrateModal.tsx`)

Triggered by:
- Clicking `>` (migrate) on any task entry.
- Clicking the migrate button on an Index entry.

Modal contents:
- Shows the entry text.
- Destination picker: **Future Log** (pick month) or **Monthly Log** (pick month) or **Daily Log** (pick date) or **Custom Collection** (pick collection).
- On confirm:
  - Original entry is marked as `>` (migrated) or `<` (scheduled).
  - A copy is created in the target collection.

### Migration Trail
- Migrated entries display a subtle **link chip** showing the destination (e.g., "→ Apr 12" or "→ Books to Read").
- Clicking the chip navigates directly to the destination entry (switches tab, selects date/collection).
- The destination entry also shows a **back-link** chip: "← Mar 28" pointing to the origin.
- This creates a **bidirectional chain** — users can trace any entry's full migration history.
- If an entry has been migrated multiple times (A → B → C), each hop is visible as a chain: "← Mar 28 → May 3".

### Monthly Migration Flow

At the start of each month, prompt the user (banner on Daily Log tab):
> "Review last month's open tasks — migrate, schedule, or mark irrelevant?"

This opens a filtered view of all incomplete tasks from the previous month, with bulk actions.

---

## Undo System

A lightweight undo mechanism for destructive or state-changing actions.

### Behavior
- When the user performs a destructive action, a **toast notification** appears at the bottom-center of the screen with an "Undo" button.
- The toast auto-dismisses after **5 seconds**. Clicking "Undo" reverts the action immediately.
- Uses `UndoToast.tsx` + `useUndo.ts` hook for state management.

### Covered Actions
- Marking a task as **complete** (`×`)
- Marking a task as **irrelevant** (strikethrough)
- **Deleting** an entry
- **Migrating** an entry (undo removes the copy and reverts the original's state)
- **Bulk actions** in Reflection mode (undo reverts all items in the batch)

### Implementation
- On action, the previous state is stored in a `useRef`-based buffer (no API needed for the undo window).
- If "Undo" is clicked: restore from buffer, send a `PUT` to revert the entry's state.
- If the toast expires: discard the buffer. The action is final.
- Only **one undo** is active at a time — a new destructive action replaces the previous undo buffer.

---

## Data Export

### Export Dialog (`ExportDialog.tsx`)
- Accessible from a **gear/settings icon** in the top-right corner of the Journal page (next to the theme toggle).
- Opens a shadcn `Dialog` with export options.

### Export Formats

**JSON (full backup):**
- Exports all entries, collections, and highlights as a single structured JSON file.
- File name: `jrnl-md-export-YYYY-MM-DD.json`
- Structure preserves all fields, relationships, and migration links.
- Can be used for future import functionality.

**Markdown (human-readable):**
- Exports as a `.md` file organized by collection:
  ```
  # Future Log
  ## January 2026
  • task 1
  ○ event A

  # Monthly Log — April 2026
  ...

  # Daily Log
  ## 2026-04-06 — Monday
  • * Important task
  × Completed task
  - A note
  ...

  # Collections
  ## Books to Read
  • Book title
  ...
  ```
- Bullet symbols and states rendered as their BUJO characters.
- Highlights indicated with `[🔥]` or `[🧊]` prefix.

### API
```
GET /api/export?format=json   → Content-Type: application/json, Content-Disposition: attachment
GET /api/export?format=md     → Content-Type: text/markdown, Content-Disposition: attachment
```

---

## PWA (Progressive Web App)

Minimal PWA support for installability — not offline-first.

### Manifest (`public/manifest.json`)
```json
{
  "name": "jrnl.md",
  "short_name": "jrnl",
  "description": "Self-hosted bullet journal",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#fafafa",
  "theme_color": "#1a1a1a",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png" }
  ]
}
```

### Service Worker (`sw.ts`)
- **App-shell caching only** — cache `index.html`, JS/CSS bundles, font file.
- API calls are always network-first (no offline data access in v1).
- Enables "Add to Home Screen" prompt on mobile and desktop.
- Registered in `main.tsx` on app load.

---

## Data Model

### `users`
| Column       | Type    | Notes                  |
|-------------|---------|------------------------|
| id          | INTEGER | PK, autoincrement      |
| username    | TEXT    | UNIQUE, NOT NULL       |
| password_hash | TEXT  | bcrypt                 |
| created_at  | TEXT    | ISO 8601               |

### `entries`
| Column       | Type    | Notes                                      |
|-------------|---------|---------------------------------------------|
| id          | INTEGER | PK, autoincrement                           |
| user_id     | INTEGER | FK → users.id                               |
| collection  | TEXT    | `"daily"`, `"monthly"`, `"future"`, `"custom"` |
| collection_id | INTEGER | FK → collections.id (nullable, for custom collections) |
| date        | TEXT    | ISO date (`2026-04-06`) — for daily entries  |
| month       | TEXT    | `2026-04` — for monthly/future entries       |
| type        | TEXT    | `"task"`, `"event"`, `"note"`               |
| state       | TEXT    | `"open"`, `"complete"`, `"migrated"`, `"scheduled"`, `"irrelevant"` |
| signifier   | TEXT    | `""`, `"priority"`, `"inspiration"`         |
| content     | TEXT    | The entry text                              |
| highlight   | TEXT    | `null`, `"warm"`, `"cool"` — set in Reflection mode |
| indent      | INTEGER | 0–3, nesting level                          |
| sort_order  | INTEGER | Position within its collection/date          |
| migrated_to | INTEGER | FK → entries.id (nullable)                  |
| migrated_from | INTEGER | FK → entries.id (nullable) — back-link    |
| created_at  | TEXT    | ISO 8601                                    |
| updated_at  | TEXT    | ISO 8601                                    |

### `entries_fts` (FTS5 virtual table)
- Mirrors `entries.content` for full-text search.
- Kept in sync via SQLite triggers on INSERT/UPDATE/DELETE.

### `collections` (Index)
| Column       | Type    | Notes                                 |
|-------------|---------|----------------------------------------|
| id          | INTEGER | PK                                     |
| user_id     | INTEGER | FK → users.id                          |
| title       | TEXT    | e.g., "April 2026", "Books to Read"   |
| type        | TEXT    | `"future"`, `"monthly"`, `"custom"`   |
| icon        | TEXT    | Emoji or null (for custom collections) |
| ref_month   | TEXT    | `2026-04` (nullable, for month-based)  |
| archived    | BOOLEAN | Default false — hides from Index when true |
| sort_order  | INTEGER |                                        |
| created_at  | TEXT    | ISO 8601                               |

---

### Backend Design Principles
- **Minimal surface area.** The Go backend's only job is: serve static files, handle auth, CRUD entries. No ORM, no framework bloat.
- Prefer Go standard library (`net/http`, `encoding/json`, `database/sql`). Only reach for `chi` if routing gets complex.
- SQLite via `modernc.org/sqlite` (pure Go, no CGO) for zero-dependency builds.
- All business logic lives in handlers — no service layer unless complexity demands it.

## API Endpoints

All endpoints except `/api/auth/*` require a valid session cookie.

```
POST   /api/auth/login          { username, password } → set cookie
POST   /api/auth/logout         → clear cookie
POST   /api/auth/register       { username, password } → only if no users exist

GET    /api/entries?collection=daily&date=2026-04-06
GET    /api/entries?collection=monthly&month=2026-04
GET    /api/entries?collection=future&month=2026-04
GET    /api/entries?collection=custom&collection_id=5
POST   /api/entries              { collection, date?, month?, collection_id?, type, content, ... }
PUT    /api/entries/:id          { state?, content?, signifier?, highlight?, indent?, sort_order? }
DELETE /api/entries/:id

POST   /api/entries/:id/migrate  { target_collection, target_date?, target_month?, target_collection_id? }

GET    /api/collections          → Index list
POST   /api/collections          { title, type, icon?, ref_month? }
PUT    /api/collections/:id      { title?, icon?, archived?, sort_order? }
DELETE /api/collections/:id

GET    /api/search?q=keyword&type=task,event&highlight=warm&state=open&from=2026-01-01&to=2026-04-06
GET    /api/stats/month/:month   → { dates_with_entries: ["2026-04-01", ...] }

GET    /api/export?format=json
GET    /api/export?format=md
```

---

## UI / UX Guidelines

### Design Philosophy
- **Sleek and minimal.** Think paper journal, not enterprise dashboard. Every element earns its place.
- **No visual clutter.** Generous whitespace, clean borders, restrained use of color.

### Component Library
- Use **shadcn/ui** as the component foundation (Button, Input, Dialog, Tabs, Calendar, Dropdown, Command, etc.).
- Customize shadcn defaults to feel more editorial/typographic — reduce border-radius, tighten padding where appropriate.
- Do NOT install additional UI libraries. shadcn/ui + Tailwind covers everything.

### Typography
- **Primary font for all text:** `AndolScienceOrbit` — a custom Korean-friendly font loaded via CDN.
- Load in `index.html` or global CSS:
  ```css
  @font-face {
      font-family: 'AndolScienceOrbit';
      src: url('https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2205@1.0/Unreal_science_orbit.woff2') format('woff2');
      font-weight: normal;
      font-display: swap;
  }
  ```
- Set as the base font in Tailwind config:
  ```js
  fontFamily: {
    sans: ['AndolScienceOrbit', 'system-ui', 'sans-serif'],
  }
  ```
- This applies globally — entries, UI chrome, headers, buttons all use the same typeface for a cohesive, branded feel.

### Theming — Light & Dark Mode
- Implement via shadcn/ui's built-in theme system (`next-themes` pattern with CSS variables).
- **Light mode:** Off-white background (`--background: 0 0% 98%`), near-black text. Warm, paper-like feel.
- **Dark mode:** Deep charcoal background (`--background: 0 0% 7%`), soft white text. Easy on the eyes.
- A single toggle (sun/moon icon) in the top-right corner of the Journal page.
- Persist preference in `localStorage`.
- Accent color: A single muted tone (e.g., slate blue or warm amber) for active states, today highlight, and interactive elements. Defined as `--primary` in both themes.

### Animations
- Subtle only — entry appear/disappear via CSS transitions (`opacity`, `transform`).
- Undo toast slides up from bottom, fades out on dismiss.
- No spring physics, no heavy animation libraries.

### Responsive
- **Mobile-first is mandatory.** The app must be fully usable on mobile screens — not just "not broken," but a first-class experience. All features (rapid logging, reflection mode, migration, search) must work well on touch devices.
- **Desktop (≥1024px):** Vertical tab bar on the left, content area fills remaining width.
- **Tablet (768–1023px):** Tabs collapse to icons. Two-column layouts stack if needed.
- **Mobile (<768px):** Tabs become a bottom nav bar. Calendar and log stack vertically. Touch targets ≥44px. Swipe gestures for tab switching (optional).

### Keyboard-First
- All rapid logging actions achievable without a mouse.
- `Ctrl+K` — focus search bar (global).
- `Ctrl+Shift+T` — cycle entry type.
- `Tab` / `Shift+Tab` — indent / outdent.
- `Enter` — submit entry. `Shift+Enter` — newline.
- `Escape` — cancel edit.
- `Ctrl+Z` — trigger undo (if an undo toast is active).

### Help Button (`?`)
- A small **floating action button** with a `?` icon, positioned at the **bottom-left corner** of the Journal page.
- Uses shadcn/ui `Popover` (or `Dialog` on mobile) — not a full page or route.
- On click, opens a compact overlay explaining:
  - **Bullet types:** `•` Task, `○` Event, `-` Note
  - **Task states:** `×` Complete, `>` Migrated, `<` Scheduled, `~~` Irrelevant
  - **Signifiers:** `*` Priority, `!` Inspiration
  - **Keyboard shortcuts** table
  - **Modes:** Rapid Log (capture) vs Reflection (review, migrate, highlight)
  - **Highlights:** 🔥 Key Moment (warm) vs 🧊 Follow-up (cool)
- Content is static — no API call needed.
- Dismissible by clicking outside, pressing `Escape`, or clicking `×`.
- Subtle styling: semi-transparent backdrop, rounded card, matches current theme (light/dark).

---

## Docker / Deployment

```yaml
# docker-compose.yml
services:
  jrnl-md:
    build: .
    container_name: jrnl-md
    restart: unless-stopped
    volumes:
      - ./data:/app/data
    environment:
      - JRNL_DB_PATH=/app/data/jrnl.db
      - JRNL_SESSION_SECRET=${SESSION_SECRET}
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.jrnl-md.rule=Host(`jrnl.lab.kyumerican0.com`)"
      - "traefik.http.routers.jrnl-md.entrypoints=websecure"
      - "traefik.http.routers.jrnl-md.tls.certresolver=cloudflare"
      - "traefik.http.services.jrnl-md.loadbalancer.server.port=8080"
    networks:
      - traefik-net

networks:
  traefik-net:
    external: true
```

The Go backend serves the built frontend static files and the API on `:8080`.

---

## Development Commands

```bash
# Backend
cd backend && go run .

# Frontend
cd frontend && npm run dev

# Build & run with Docker
docker compose up --build

# Run DB migrations
go run . --migrate
```

---

## Non-Goals (v1)

- No collaboration / multi-user sharing.
- No Markdown rendering inside entries (plain text only).
- No file/image attachments.
- No mobile native app (PWA covers installability).
- No offline data access (app-shell caching only).
- No import from external sources (export only in v1).
