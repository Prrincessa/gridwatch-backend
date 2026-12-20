-- GridWatch GH schema (PostgreSQL)
-- Run once on your Render Postgres database.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  city          VARCHAR(100),
  neighborhood  VARCHAR(100),
  backup_setup  VARCHAR(20) DEFAULT 'none' CHECK (backup_setup IN ('inverter', 'solar', 'power_bank', 'generator', 'none')),
  created_at    TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reports (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  city        VARCHAR(100) NOT NULL,
  area        VARCHAR(100) NOT NULL,
  status      VARCHAR(20) NOT NULL CHECK (status IN ('power_on', 'outage', 'low_voltage')),
  duration    VARCHAR(50),          -- e.g. "2 hours"
  notes       TEXT,
  verified    BOOLEAN NOT NULL DEFAULT FALSE,   -- set by admin
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_reports_area ON reports(area);
CREATE INDEX IF NOT EXISTS idx_reports_created ON reports(created_at DESC);

-- one confirmation per user per report
CREATE TABLE IF NOT EXISTS report_confirmations (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_id  INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, report_id)
);

CREATE TABLE IF NOT EXISTS tips (
  id         SERIAL PRIMARY KEY,
  title      VARCHAR(150) NOT NULL,
  category   VARCHAR(50) NOT NULL,   -- surge_protection, appliance_load, battery_care, energy_saving, safety
  content    TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tip_bookmarks (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tip_id     INTEGER NOT NULL REFERENCES tips(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, tip_id)
);

CREATE TABLE IF NOT EXISTS advisories (
  id         SERIAL PRIMARY KEY,
  admin_id   INTEGER REFERENCES users(id) ON DELETE SET NULL,
  title      VARCHAR(150) NOT NULL,
  body       TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Seed tips so the Tips section is not empty on demo day
INSERT INTO tips (title, category, content) VALUES
('Use a surge protector, not a plain extension', 'surge_protection', 'Voltage spikes when power returns can fry TVs and laptops. Use a rated surge protector and unplug expensive devices during an outage.'),
('Wait 5 minutes before switching appliances back on', 'appliance_load', 'When power returns, fridges and ACs can be damaged by instant restarts. Wait a few minutes and switch on heavy appliances one at a time.'),
('Do not run an inverter battery to zero', 'battery_care', 'Deep discharges shorten battery life. Switch off non-essentials when the battery drops under 30%.'),
('Switch to LED bulbs', 'energy_saving', 'LEDs use far less power than incandescent bulbs, so your backup lasts longer.'),
('Never run a generator indoors', 'safety', 'Generators produce carbon monoxide. Keep them outside, away from windows, and refuel only when switched off and cool.'),
('Charge power banks and phones before scheduled outages', 'energy_saving', 'Top up everything when the lights are on so you can study or work through an outage.');
