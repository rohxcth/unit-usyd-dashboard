-- Which UNIT chapter holds each partnership, and that chapter's sponsorship director. Only adds columns; safe to run twice.
ALTER TABLE sponsors
  ADD COLUMN IF NOT EXISTS chapter TEXT NOT NULL DEFAULT 'USYD' CHECK (chapter IN ('USYD', 'UNSW', 'UQ', 'Unimelb', 'Monash')),
  ADD COLUMN IF NOT EXISTS chapter_director TEXT;
NOTIFY pgrst, 'reload schema';
