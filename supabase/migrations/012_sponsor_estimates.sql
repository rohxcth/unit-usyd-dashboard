-- Estimates for sponsors with no fee yet, kept with the budget so the Sponsors page is untouched. Safe to run twice.
ALTER TABLE finance_plan DROP CONSTRAINT IF EXISTS finance_plan_section_check;
ALTER TABLE finance_plan ADD CONSTRAINT finance_plan_section_check CHECK (section IN ('fixed', 'event', 'other', 'reserve', 'income'));

-- Every USYD firm that is confirmed or talking to us, with or without a fee.
CREATE OR REPLACE FUNCTION finance_outlook()
  RETURNS TABLE (id UUID, name TEXT, status TEXT, package TEXT, payment_status TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT s.id, s.name, s.status::text, s.package, s.payment_status FROM sponsors s
   WHERE is_core() AND s.chapter = 'USYD' AND s.status::text <> 'declined'
     AND (s.status::text IN ('signed', 'in_discussion', 'reviewing') OR s.package IS NOT NULL) ORDER BY s.name $$;
