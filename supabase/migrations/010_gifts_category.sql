-- Gifts get their own category, apart from prizes. Safe to run twice.
ALTER TABLE finance_entries DROP CONSTRAINT IF EXISTS finance_entries_category_check;
ALTER TABLE finance_entries ADD CONSTRAINT finance_entries_category_check CHECK (category IN
  ('uncategorised','sponsorship','membership','grants','food','venue','prizes','gifts','marketing','socials','software','fees','other'));
