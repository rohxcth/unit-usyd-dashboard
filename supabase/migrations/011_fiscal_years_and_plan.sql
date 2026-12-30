-- Fiscal years (1 November to 31 October), fixed and variable costs, and a yearly plan. Safe to run twice.
ALTER TABLE finance_entries ADD COLUMN IF NOT EXISTS cost_type TEXT CHECK (cost_type IN ('fixed', 'variable'));   -- empty means work it out from the category
ALTER TABLE finance_entries ADD COLUMN IF NOT EXISTS for_year INT CHECK (for_year BETWEEN 2020 AND 2100);          -- empty means go by the date

CREATE TABLE IF NOT EXISTS finance_plan (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  year INT NOT NULL CHECK (year BETWEEN 2020 AND 2100),
  section TEXT NOT NULL CHECK (section IN ('fixed', 'event', 'other', 'reserve')),
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  amount NUMERIC(10,2) NOT NULL CHECK (amount >= 0),
  note TEXT CHECK (length(note) <= 300),
  position INT NOT NULL DEFAULT 0,
  UNIQUE (year, section, name)
);
ALTER TABLE finance_plan ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON finance_plan FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON finance_plan TO authenticated;
DROP POLICY IF EXISTS "read" ON finance_plan;
DROP POLICY IF EXISTS "add" ON finance_plan;
DROP POLICY IF EXISTS "change" ON finance_plan;
DROP POLICY IF EXISTS "remove" ON finance_plan;
CREATE POLICY "read" ON finance_plan FOR SELECT USING (is_core());
CREATE POLICY "add" ON finance_plan FOR INSERT WITH CHECK (can_edit_finances());
CREATE POLICY "change" ON finance_plan FOR UPDATE USING (can_edit_finances()) WITH CHECK (can_edit_finances());
CREATE POLICY "remove" ON finance_plan FOR DELETE USING (can_edit_finances());

-- USYD sponsors with a package on the table, confirmed or not. Only what the budget needs.
CREATE OR REPLACE FUNCTION finance_outlook()
  RETURNS TABLE (id UUID, name TEXT, status TEXT, package TEXT, payment_status TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT s.id, s.name, s.status::text, s.package, s.payment_status FROM sponsors s
   WHERE is_core() AND s.chapter = 'USYD' AND s.status::text <> 'declined' AND (s.status::text = 'signed' OR s.package IS NOT NULL) ORDER BY s.name $$;
REVOKE ALL ON FUNCTION finance_outlook() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION finance_outlook() TO authenticated;
