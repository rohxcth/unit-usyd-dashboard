-- Finances. Core exec can look; only the President and Treasurer can change anything. Safe to run twice.
CREATE OR REPLACE FUNCTION can_edit_finances() RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT COALESCE(get_my_role()::text IN ('president', 'treasurer'), FALSE) $$;

CREATE TABLE IF NOT EXISTS finance_entries (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  happened_on DATE NOT NULL,
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 300),
  amount      NUMERIC(10,2) NOT NULL CHECK (amount <> 0),   -- money in is positive, money out is negative
  category    TEXT NOT NULL DEFAULT 'uncategorised' CHECK (category IN
    ('uncategorised','sponsorship','membership','grants','food','venue','prizes','marketing','socials','software','fees','other')),
  event_id    UUID REFERENCES events(id) ON DELETE SET NULL,
  note        TEXT,
  receipt_url TEXT CHECK (receipt_url ~ '^https://'),
  import_key  TEXT UNIQUE,                                  -- stops the same bank line being added twice
  created_by  UUID DEFAULT auth.uid() REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS finance_entries_day ON finance_entries (happened_on DESC);

CREATE TABLE IF NOT EXISTS finance_budgets (
  year INT NOT NULL CHECK (year BETWEEN 2020 AND 2100), category TEXT NOT NULL,
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0), PRIMARY KEY (year, category)
);
-- The bank balance at the start of one day. Everything from that day on is added to it.
CREATE TABLE IF NOT EXISTS finance_start (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id), balance NUMERIC(10,2) NOT NULL, on_date DATE NOT NULL
);

DO $rules$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['finance_entries', 'finance_budgets', 'finance_start'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON %I FROM anon', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS "read" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "add" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "change" ON %I', t);
    EXECUTE format('DROP POLICY IF EXISTS "remove" ON %I', t);
    EXECUTE format('CREATE POLICY "read" ON %I FOR SELECT USING (is_core())', t);
    EXECUTE format('CREATE POLICY "add" ON %I FOR INSERT WITH CHECK (can_edit_finances())', t);
    EXECUTE format('CREATE POLICY "change" ON %I FOR UPDATE USING (can_edit_finances()) WITH CHECK (can_edit_finances())', t);
    EXECUTE format('CREATE POLICY "remove" ON %I FOR DELETE USING (can_edit_finances())', t);
  END LOOP;
END $rules$;

-- Core exec outside sponsorship cannot open the sponsor list, so this gives them only what the money needs.
CREATE OR REPLACE FUNCTION finance_sponsors()
  RETURNS TABLE (id UUID, name TEXT, package TEXT, invoice_status TEXT, payment_status TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT s.id, s.name, s.package, s.invoice_status, s.payment_status FROM sponsors s
   WHERE is_core() AND s.status = 'signed' AND s.chapter = 'USYD' ORDER BY s.name $$;
REVOKE ALL ON FUNCTION finance_sponsors() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION finance_sponsors() TO authenticated;
