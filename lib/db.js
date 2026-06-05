import { neon } from '@neondatabase/serverless';

let _sql = null;
let _migrated = false;

export function getSql() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
  if (!_sql) _sql = neon(process.env.DATABASE_URL);
  return _sql;
}

export async function ensureMigrated() {
  if (_migrated) return;
  const sql = getSql();
  await sql`CREATE TABLE IF NOT EXISTS rides (
    id UUID PRIMARY KEY,
    title TEXT NOT NULL,
    date DATE NOT NULL,
    location TEXT,
    distance_km NUMERIC,
    story TEXT,
    route_geojson JSONB,
    cover_photo_key TEXT,
    is_public BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS photos (
    id UUID PRIMARY KEY,
    ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
    r2_key TEXT NOT NULL,
    caption TEXT,
    sort_order INTEGER DEFAULT 0,
    gps_lat NUMERIC,
    gps_lng NUMERIC,
    taken_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS comments (
    id UUID PRIMARY KEY,
    ride_id UUID NOT NULL REFERENCES rides(id) ON DELETE CASCADE,
    author_name TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`;
  await sql`CREATE TABLE IF NOT EXISTS admin_users (
    id UUID PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
  )`;
  await sql`CREATE INDEX IF NOT EXISTS idx_rides_date ON rides(date DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_photos_ride ON photos(ride_id, sort_order)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_comments_ride ON comments(ride_id, created_at DESC)`;
  // Idempotent column adds (safe if already exists)
  await sql`ALTER TABLE rides ADD COLUMN IF NOT EXISTS is_public BOOLEAN DEFAULT FALSE`;
  await sql`ALTER TABLE photos ADD COLUMN IF NOT EXISTS gps_lat NUMERIC`;
  await sql`ALTER TABLE photos ADD COLUMN IF NOT EXISTS gps_lng NUMERIC`;
  await sql`ALTER TABLE photos ADD COLUMN IF NOT EXISTS taken_at TIMESTAMPTZ`;
  _migrated = true;
}
