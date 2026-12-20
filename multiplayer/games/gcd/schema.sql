CREATE TABLE rooms (code TEXT PRIMARY KEY, host TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE players (id TEXT PRIMARY KEY, room TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE, token_hash TEXT NOT NULL, name TEXT NOT NULL, state TEXT NOT NULL DEFAULT '{}', seen INTEGER NOT NULL, owner INTEGER NOT NULL DEFAULT 0, special INTEGER NOT NULL DEFAULT 0, challenge TEXT NOT NULL, sequence INTEGER NOT NULL DEFAULT 0, chat_window INTEGER NOT NULL DEFAULT 0, chat_count INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE INDEX players_room ON players(room,seen);
--> statement-breakpoint
CREATE TABLE events (id INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL REFERENCES rooms(code) ON DELETE CASCADE, player TEXT NOT NULL, name TEXT NOT NULL, kind TEXT NOT NULL, payload TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX events_room ON events(room,id);
