
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const dbPath = fileURLToPath(
  new URL('./trailexplorer.db', import.meta.url)
)

const db = new DatabaseSync(dbPath)

db.exec('PRAGMA foreign_keys = ON')

// ==========================================
// TRAILEXPLORER - DATABASE
// ==========================================

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    display_name TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS trails (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    name TEXT NOT NULL,
    description TEXT,
    location TEXT,
    category TEXT DEFAULT 'Doğa Yürüyüşü',
    distance REAL DEFAULT 0,
    duration INTEGER DEFAULT 0,
    difficulty TEXT DEFAULT 'Orta',
    elevation_gain REAL DEFAULT 0,
    max_elevation REAL,
    image TEXT,
    is_public INTEGER DEFAULT 1,
    source_trail_id INTEGER,
    source_type TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (source_trail_id) REFERENCES trails(id)
  );

  CREATE TABLE IF NOT EXISTS track_points (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    trail_id INTEGER NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    altitude REAL,
    timestamp TEXT NOT NULL,
    segment_start INTEGER NOT NULL DEFAULT 0,

    FOREIGN KEY (trail_id)
      REFERENCES trails(id)
      ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS favorites (
    user_id TEXT NOT NULL,
    trail_id INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (user_id, trail_id),

    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (trail_id)
      REFERENCES trails(id)
      ON DELETE CASCADE
  );
`)

// ==========================================
// MEVCUT VERİ TABANINI GÜNCELLE
// ==========================================

// Mevcut kayıtları silmeden yeni kolon ekle

const trailColumns = db.prepare(
  'PRAGMA table_info(trails)'
).all()

const hasSourceType = trailColumns.some(
  column => column.name === 'source_type'
)

if (!hasSourceType) {

  db.exec(`
    ALTER TABLE trails
    ADD COLUMN source_type TEXT
  `)

  console.log(
    'trails tablosuna source_type alanı eklendi.'
  )
}

const trackPointColumns = db.prepare(
  'PRAGMA table_info(track_points)'
).all()

const hasSegmentStart = trackPointColumns.some(
  column => column.name === 'segment_start'
)

if (!hasSegmentStart) {

  db.exec(`
    ALTER TABLE track_points
    ADD COLUMN segment_start INTEGER
    NOT NULL DEFAULT 0
  `)

  console.log(
    'track_points tablosuna segment_start alanı eklendi.'
  )
}

// Her rotanın ilk noktası bir segment başlangıcıdır

db.exec(`
  UPDATE track_points
  SET segment_start = 1
  WHERE segment_start = 0
  AND id IN (
    SELECT MIN(id)
    FROM track_points
    GROUP BY trail_id
  )
`)

// ==========================================
// PERFORMANS İNDEKSLERİ
// ==========================================

db.exec(`
  CREATE INDEX IF NOT EXISTS idx_track_points_trail
  ON track_points(trail_id, id);

  CREATE INDEX IF NOT EXISTS idx_trails_user
  ON trails(user_id);

  CREATE INDEX IF NOT EXISTS idx_trails_source
  ON trails(source_trail_id);
`)

console.log(
  'SQLite veri tabanı başarıyla hazırlandı.'
)

export default db
