-- Run with scripts/migrate.js, using the owner connection, not the web-service role.
CREATE SCHEMA IF NOT EXISTS wish_letter;
REVOKE ALL ON SCHEMA wish_letter FROM PUBLIC;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='wish_letter_app') THEN
    CREATE ROLE wish_letter_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
  END IF;
END $$;
ALTER ROLE wish_letter_app SET statement_timeout = '15s';
CREATE TABLE wish_letter.admin_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username text NOT NULL UNIQUE CHECK(username='afsana'),
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE wish_letter.wishes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name text NOT NULL CHECK(char_length(btrim(sender_name)) BETWEEN 1 AND 80),
  wish_message text NOT NULL CHECK(char_length(btrim(wish_message)) BETWEEN 1 AND 5000),
  category text NOT NULL DEFAULT 'Just Because' CHECK(category IN ('Birthday Wish','Love & Care','Special Wish','Appreciation','Good Luck','Happiness','Just Because')),
  is_read boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT false,
  allow_public boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK(NOT is_public OR allow_public)
);
CREATE INDEX wishes_created_idx ON wish_letter.wishes(created_at DESC,id DESC);
CREATE INDEX wishes_unread_idx ON wish_letter.wishes(created_at DESC) WHERE NOT is_read;
CREATE INDEX wishes_public_idx ON wish_letter.wishes(created_at DESC) WHERE is_public AND allow_public;
CREATE INDEX wishes_category_idx ON wish_letter.wishes(category,created_at DESC);
CREATE TABLE wish_letter.sessions (
  sid varchar PRIMARY KEY, sess json NOT NULL, expire timestamp(6) NOT NULL
);
CREATE INDEX sessions_expire_idx ON wish_letter.sessions(expire);
CREATE TABLE wish_letter.rate_limits (
  key text PRIMARY KEY, hits integer NOT NULL, expires_at timestamptz NOT NULL
);
CREATE INDEX rate_expire_idx ON wish_letter.rate_limits(expires_at);
CREATE TABLE wish_letter.submissions (
  key text PRIMARY KEY, payload_hash text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX submissions_created_idx ON wish_letter.submissions(created_at);
GRANT USAGE ON SCHEMA wish_letter TO wish_letter_app;
GRANT SELECT ON wish_letter.admin_users TO wish_letter_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON wish_letter.wishes,wish_letter.sessions,wish_letter.rate_limits,wish_letter.submissions TO wish_letter_app;
ALTER TABLE wish_letter.wishes ENABLE ROW LEVEL SECURITY;
ALTER TABLE wish_letter.wishes FORCE ROW LEVEL SECURITY;
CREATE POLICY wishes_public_read ON wish_letter.wishes FOR SELECT TO wish_letter_app
  USING(is_public AND allow_public);
CREATE POLICY wishes_submit ON wish_letter.wishes FOR INSERT TO wish_letter_app
  WITH CHECK(NOT is_read AND NOT is_public);
CREATE POLICY wishes_admin ON wish_letter.wishes FOR ALL TO wish_letter_app
  USING(EXISTS(SELECT 1 FROM wish_letter.admin_users a WHERE a.id::text=current_setting('wish_letter.admin_id',true)))
  WITH CHECK(EXISTS(SELECT 1 FROM wish_letter.admin_users a WHERE a.id::text=current_setting('wish_letter.admin_id',true)));
REVOKE ALL ON ALL TABLES IN SCHEMA wish_letter FROM PUBLIC;
-- No anon/authenticated/service-role grants; the schema must NOT be exposed in Supabase Data API.
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA wish_letter FROM %I',r);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA wish_letter FROM %I',r);
    END IF;
  END LOOP;
END $$;
