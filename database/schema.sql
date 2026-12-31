-- CivicLens Anonymous Relational Database Schema (PostgreSQL 14+)
-- Strict Privacy Policy: ZERO personal identity tables or columns are stored.
-- Run against a PostgreSQL database: psql -d civiclens -f database/schema.sql

-- 1. Departments table (Configurable category-to-department mapping)
CREATE TABLE IF NOT EXISTS departments (
  id SERIAL PRIMARY KEY,
  department_name VARCHAR(150) NOT NULL UNIQUE,
  category VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT ''
);

-- 2. Complaints table (Issue data only — no citizen PII, no user accounts, no IP addresses)
CREATE TABLE IF NOT EXISTS complaints (
  id SERIAL PRIMARY KEY,
  complaint_number VARCHAR(32) NOT NULL UNIQUE,
  tracking_token_hash CHAR(64) NOT NULL, -- SHA-256 hash of private tracking token (raw token never stored)
  category VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  location TEXT NOT NULL,
  latitude DOUBLE PRECISION CHECK (latitude IS NULL OR (latitude >= -90 AND latitude <= 90)),
  longitude DOUBLE PRECISION CHECK (longitude IS NULL OR (longitude >= -180 AND longitude <= 180)),
  image_path TEXT,
  department_id INTEGER REFERENCES departments (id) ON DELETE SET NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'Submitted'
    CHECK (status IN ('Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved')),
  resolution_notes TEXT,
  is_sample BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_complaints_number ON complaints (complaint_number);
CREATE INDEX IF NOT EXISTS idx_complaints_category ON complaints (category);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints (status);
CREATE INDEX IF NOT EXISTS idx_complaints_department_id ON complaints (department_id);
CREATE INDEX IF NOT EXISTS idx_complaints_created_at ON complaints (created_at DESC);

-- 3. Complaint History table (Audit trail with role label only — no personal names)
CREATE TABLE IF NOT EXISTS complaint_history (
  id SERIAL PRIMARY KEY,
  complaint_id INTEGER NOT NULL REFERENCES complaints (id) ON DELETE CASCADE,
  previous_status VARCHAR(32),
  new_status VARCHAR(32) NOT NULL
    CHECK (new_status IN ('Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved')),
  remarks TEXT NOT NULL DEFAULT '',
  actor_role VARCHAR(40) NOT NULL DEFAULT 'Administrator'
    CHECK (actor_role IN ('Anonymous Submission', 'Administrator', 'Sample Archive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_history_complaint_id ON complaint_history (complaint_id, created_at ASC);

-- 4. Admin Passcode Config table (Passcode hash only — no email, username, or personal info)
CREATE TABLE IF NOT EXISTS admin_config (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  passcode_hash TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Automatically refresh updated_at on complaint changes
CREATE OR REPLACE FUNCTION update_complaints_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_complaints_updated_at ON complaints;
CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON complaints
  FOR EACH ROW
  EXECUTE FUNCTION update_complaints_timestamp();

-- Default configurable department directory
INSERT INTO departments (department_name, category, description) VALUES
  ('Sanitation Department', 'Garbage Overflow', 'Waste collection, overflow clearance, bin replacement, and street sweeping.'),
  ('Roads and Engineering Department', 'Road Damage and Potholes', 'Asphalt patching, crosswalk restoration, curb maintenance, and pavement repair.'),
  ('Water Supply Department', 'Water Leakage', 'Pipeline leaks, roadside valve repairs, service line maintenance, and pressure faults.'),
  ('Drainage Department', 'Drainage Problems', 'Storm drain clearance, culvert inspection, sewer blockage relief, and waterlogging.'),
  ('Electricity Department', 'Broken Streetlights', 'Streetlight pole outages, lamp replacement, underground wiring faults, and timers.'),
  ('Municipal Administration', 'Public Property Damage', 'General civic maintenance, benches, signage, parks, and cross-department issues.')
ON CONFLICT (department_name) DO NOTHING;
