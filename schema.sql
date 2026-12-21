-- Schema definition for D1 database initialization

CREATE TABLE IF NOT EXISTS Announcements (
  id TEXT PRIMARY KEY,
  title TEXT,
  body TEXT,
  images TEXT,
  timestamp TEXT,
  video TEXT,
  pin INTEGER DEFAULT 0
);

CREATE TABLE IF NOT EXISTS Columns (
  id TEXT PRIMARY KEY,
  title TEXT,
  body TEXT,
  images TEXT,
  timestamp TEXT
);

CREATE INDEX IF NOT EXISTS idx_announcements_pin_timestamp ON Announcements(pin, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_announcements_timestamp ON Announcements(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_columns_timestamp ON Columns(timestamp DESC);

CREATE TABLE IF NOT EXISTS fcm_tokens (
  token TEXT PRIMARY KEY,
  sub TEXT,
  roles TEXT DEFAULT '[]',
  expires_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_fcm_tokens_sub ON fcm_tokens(sub);
CREATE INDEX IF NOT EXISTS idx_fcm_tokens_expires ON fcm_tokens(expires_at);

CREATE TABLE IF NOT EXISTS Albums (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  cover TEXT NOT NULL,
  images TEXT NOT NULL,
  year INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_albums_year_timestamp ON Albums(year, timestamp DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_albums_timestamp ON Albums(timestamp DESC, id DESC);

CREATE TABLE IF NOT EXISTS MeditationON (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  cover TEXT NOT NULL,
  images TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_meditationon_timestamp ON MeditationON(timestamp DESC, id DESC);

CREATE TABLE IF NOT EXISTS garden_gathering_reports (
  id TEXT PRIMARY KEY,
  garden_name TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT DEFAULT '',
  location TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  attendees TEXT NOT NULL DEFAULT '[]',
  absentees TEXT NOT NULL DEFAULT '[]',
  attendee_count INTEGER NOT NULL DEFAULT 0,
  total_count INTEGER NOT NULL DEFAULT 0,
  submitted_by TEXT DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(garden_name, date)
);

CREATE INDEX IF NOT EXISTS idx_garden_gathering_reports_date ON garden_gathering_reports(date DESC, garden_name);
CREATE INDEX IF NOT EXISTS idx_garden_gathering_reports_garden_date ON garden_gathering_reports(garden_name, date DESC);

-- ====================================================================
-- Church Registry & Ministry Management Tables
-- ====================================================================

CREATE TABLE IF NOT EXISTS gardens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  category TEXT NOT NULL DEFAULT 'ADULT',
  leader_member_id INTEGER NULL,
  sub_leader_member_id INTEGER NULL,
  order_num INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT 1,
  FOREIGN KEY (leader_member_id) REFERENCES church_members(id),
  FOREIGN KEY (sub_leader_member_id) REFERENCES church_members(id)
);

CREATE INDEX IF NOT EXISTS idx_gardens_active_order ON gardens(is_active, order_num);
CREATE INDEX IF NOT EXISTS idx_gardens_leader ON gardens(leader_member_id) WHERE leader_member_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_gardens_sub_leader ON gardens(sub_leader_member_id) WHERE sub_leader_member_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS garden_sub_leaders (
  garden_id INTEGER NOT NULL REFERENCES gardens(id) ON DELETE CASCADE,
  member_id INTEGER NOT NULL REFERENCES church_members(id) ON DELETE CASCADE,
  PRIMARY KEY (garden_id, member_id)
);

CREATE INDEX IF NOT EXISTS idx_garden_sub_leaders_member ON garden_sub_leaders(member_id);

INSERT OR IGNORE INTO gardens (id, name, order_num, is_active) VALUES (1, '미배정', 999, 1);

CREATE TABLE IF NOT EXISTS households (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_name TEXT,
  garden_id INTEGER NOT NULL DEFAULT 1,
  address TEXT,
  address_detail TEXT,
  city TEXT DEFAULT 'Edmonton',
  province TEXT DEFAULT 'AB',
  postal_code TEXT,
  notes TEXT,
  FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_households_garden_id ON households(garden_id);

CREATE TABLE IF NOT EXISTS church_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id INTEGER NOT NULL,
  is_head BOOLEAN NOT NULL DEFAULT 0,
  relationship TEXT NOT NULL CHECK (relationship IN ('HEAD', 'SPOUSE', 'CHILD', 'PARENT', 'OTHER')),
  name TEXT NOT NULL,
  name_en TEXT NULL,
  birth_date DATE,
  gender TEXT CHECK (gender IN ('M', 'F')),
  phone TEXT,
  phone_clean TEXT,
  baptism_status TEXT NOT NULL DEFAULT 'NONE'
      CHECK (baptism_status IN ('NONE', 'INFANT', 'CONFIRMATION', 'BAPTIZED')),
  position TEXT NOT NULL DEFAULT '성도',
  department TEXT NOT NULL DEFAULT '장년부',
  custom_garden_id INTEGER NULL,
  registration_date DATE NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'REMOVED')),
  is_registered BOOLEAN NOT NULL DEFAULT 0,
  cognito_sub TEXT UNIQUE NULL,
  FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE RESTRICT,
  FOREIGN KEY (custom_garden_id) REFERENCES gardens(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_head_per_household
ON church_members(household_id) WHERE is_head = 1 AND status != 'REMOVED';
CREATE INDEX IF NOT EXISTS idx_members_household_id ON church_members(household_id);
CREATE INDEX IF NOT EXISTS idx_members_custom_garden ON church_members(custom_garden_id) WHERE custom_garden_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_members_auth_lookup
ON church_members(name, phone_clean) WHERE status != 'REMOVED';
CREATE INDEX IF NOT EXISTS idx_members_cognito_sub
ON church_members(cognito_sub) WHERE cognito_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_members_position ON church_members(position) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_members_baptism
ON church_members(baptism_status) WHERE status != 'REMOVED';
CREATE INDEX IF NOT EXISTS idx_members_status_dept
ON church_members(status, department);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT UNIQUE NOT NULL,
  category TEXT NULL,
  description TEXT NULL,
  order_num INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT 1
);

CREATE INDEX IF NOT EXISTS idx_courses_active_order ON courses(is_active, order_num);

CREATE TABLE IF NOT EXISTS course_cohorts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL,
  term_name TEXT NOT NULL,
  instructor TEXT NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS'
      CHECK (status IN ('OPEN', 'IN_PROGRESS', 'COMPLETED')),
  notes TEXT NULL,
  FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE,
  UNIQUE(course_id, term_name)
);

CREATE INDEX IF NOT EXISTS idx_course_cohorts_course ON course_cohorts(course_id, status);

CREATE TABLE IF NOT EXISTS member_courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL,
  cohort_id INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS'
      CHECK (status IN ('COMPLETED', 'IN_PROGRESS')),
  completion_date DATE NULL,
  notes TEXT NULL,
  FOREIGN KEY (member_id) REFERENCES church_members(id) ON DELETE CASCADE,
  FOREIGN KEY (cohort_id) REFERENCES course_cohorts(id) ON DELETE CASCADE,
  UNIQUE(member_id, cohort_id)
);

CREATE INDEX IF NOT EXISTS idx_member_courses_member ON member_courses(member_id, status);
CREATE INDEX IF NOT EXISTS idx_member_courses_cohort ON member_courses(cohort_id, status);

CREATE TABLE IF NOT EXISTS visitation_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id INTEGER NOT NULL,
  member_id INTEGER NULL,
  visit_date DATE NOT NULL,
  visit_type TEXT NOT NULL CHECK (visit_type IN ('REGULAR', 'SICK', 'COMFORT', 'CELEBRATION', 'COUNSEL', 'NEW_MEMBER')),
  visitors TEXT NOT NULL,
  scripture TEXT,
  hymn TEXT,
  prayer_requests TEXT,
  notes TEXT,
  is_confidential BOOLEAN NOT NULL DEFAULT 1,
  follow_up_date DATE NULL,
  created_by TEXT NOT NULL,
  FOREIGN KEY (household_id) REFERENCES households(id) ON DELETE CASCADE,
  FOREIGN KEY (member_id) REFERENCES church_members(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_visitations_timeline
ON visitation_records(household_id, visit_date DESC);

CREATE TABLE IF NOT EXISTS sunday_garden_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  garden_id INTEGER NOT NULL,
  garden_name TEXT NOT NULL,
  reported INTEGER NOT NULL DEFAULT 0,
  total_members_snapshot INTEGER NOT NULL DEFAULT 0,
  attendee_count_snapshot INTEGER NOT NULL DEFAULT 0,
  absentee_count_snapshot INTEGER NOT NULL DEFAULT 0,
  submitted_by TEXT DEFAULT '',
  submitted_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (date, garden_id),
  FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_sunday_garden_reports_date
  ON sunday_garden_reports(date DESC, garden_id);

CREATE TABLE IF NOT EXISTS sunday_attendance_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date TEXT NOT NULL,
  garden_id INTEGER NOT NULL,
  member_id INTEGER NULL,
  member_name TEXT NOT NULL,
  department_snapshot TEXT NULL,
  is_present INTEGER NOT NULL DEFAULT 0,
  absence_reason TEXT DEFAULT '',
  source TEXT NOT NULL DEFAULT 'LEADER'
    CHECK (source IN ('LEADER', 'SELF_NFC', 'SELF_GPS', 'SELF_QR', 'FAMILY', 'MIGRATED')),
  checked_in_by_member_id INTEGER NULL,
  checked_in_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE CASCADE,
  FOREIGN KEY (member_id) REFERENCES church_members(id) ON DELETE SET NULL,
  FOREIGN KEY (checked_in_by_member_id) REFERENCES church_members(id) ON DELETE SET NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sunday_att_date_member
  ON sunday_attendance_records(date, member_id)
  WHERE member_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sunday_att_date_legacy_name
  ON sunday_attendance_records(date, garden_id, member_name)
  WHERE member_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_sunday_att_date_garden
  ON sunday_attendance_records(date DESC, garden_id);
CREATE INDEX IF NOT EXISTS idx_sunday_att_member_date
  ON sunday_attendance_records(member_id, date DESC)
  WHERE member_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS gathering_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  garden_id INTEGER NOT NULL,
  gathering_date DATE NOT NULL,
  gathering_time TEXT,
  location TEXT NOT NULL,
  submitter_member_id INTEGER,
  notes TEXT,
  FOREIGN KEY (garden_id) REFERENCES gardens(id) ON DELETE CASCADE,
  FOREIGN KEY (submitter_member_id) REFERENCES church_members(id) ON DELETE SET NULL
);
