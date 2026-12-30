-- Grants get their own part of the budget, so they are never mistaken for a sponsor. Safe to run twice.
ALTER TABLE finance_plan DROP CONSTRAINT IF EXISTS finance_plan_section_check;
ALTER TABLE finance_plan ADD CONSTRAINT finance_plan_section_check CHECK (section IN ('fixed', 'event', 'other', 'reserve', 'income', 'grant'));
