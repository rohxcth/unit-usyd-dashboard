-- Automatic sponsor updates from the inbox and the national sponsor list. Adds tables and functions only; safe to run twice.

CREATE TABLE IF NOT EXISTS auto_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL CHECK (source IN ('email', 'sheet')),
  source_key TEXT NOT NULL UNIQUE,
  sponsor_id UUID REFERENCES sponsors(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  -- What was changed by itself, as {"field": [before, after]}.
  changes JSONB NOT NULL DEFAULT '{}',
  added_firm BOOLEAN NOT NULL DEFAULT FALSE,
  -- What a person still has to decide, as {"field": value}. Null when there is nothing to accept.
  proposal JSONB,
  sender_email TEXT,
  last_activity_before TEXT,
  state TEXT NOT NULL CHECK (state IN ('applied', 'review', 'accepted', 'ignored', 'undone')),
  resolved_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auto_updates_created ON auto_updates(created_at DESC);
ALTER TABLE auto_updates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "read" ON auto_updates;
CREATE POLICY "read" ON auto_updates FOR SELECT USING (can_edit_sponsors());

-- Where each source got up to, and whether the last check worked.
CREATE TABLE IF NOT EXISTS auto_sync (
  source TEXT PRIMARY KEY,
  data JSONB NOT NULL DEFAULT '{}',
  checked_at TIMESTAMPTZ,
  error TEXT
);
ALTER TABLE auto_sync ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "read" ON auto_sync;
CREATE POLICY "read" ON auto_sync FOR SELECT USING (can_edit_sponsors());

-- Emails already read, so none is read twice. Holds Gmail's message id only.
CREATE TABLE IF NOT EXISTS auto_seen (key TEXT PRIMARY KEY, seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW());
ALTER TABLE auto_seen ENABLE ROW LEVEL SECURITY;

-- The read-only inbox sign-in and the spreadsheet link. No access rules on purpose: only the server can read this table.
CREATE TABLE IF NOT EXISTS auto_connections (
  source TEXT PRIMARY KEY CHECK (source IN ('email', 'sheet')),
  secret TEXT NOT NULL,
  label TEXT NOT NULL,
  connected_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE auto_connections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON auto_connections, auto_seen FROM anon, authenticated;

-- Sets only the fields automation may ever touch.
CREATE OR REPLACE FUNCTION set_sponsor_fields(sid UUID, f JSONB) RETURNS VOID
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE sponsors s SET
    status = CASE WHEN f ? 'status' THEN f->>'status' ELSE s.status END,
    follow_up_date = CASE WHEN f ? 'follow_up_date' THEN (f->>'follow_up_date')::date ELSE s.follow_up_date END,
    package = CASE WHEN f ? 'package' THEN f->>'package' ELSE s.package END,
    contact_name = CASE WHEN f ? 'contact_name' THEN f->>'contact_name' ELSE s.contact_name END,
    contact_email = CASE WHEN f ? 'contact_email' THEN f->>'contact_email' ELSE s.contact_email END,
    chapter_director = CASE WHEN f ? 'chapter_director' THEN f->>'chapter_director' ELSE s.chapter_director END,
    contract_status = CASE WHEN f ? 'contract_status' THEN f->>'contract_status' ELSE s.contract_status END,
    payment_status = CASE WHEN f ? 'payment_status' THEN f->>'payment_status' ELSE s.payment_status END,
    updated_at = NOW()
  WHERE s.id = sid;
END $$;

-- Saves one automatic update in a single step. Returns null if this email or cell change was already handled.
CREATE OR REPLACE FUNCTION apply_auto_update(p JSONB) RETURNS UUID
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid UUID; sid UUID := (p->>'sponsor_id')::uuid; f JSONB := COALESCE(p->'fields', '{}'); firm JSONB; diff JSONB := '{}'; k TEXT;
BEGIN
  -- Decisions that belong to a person can never be made here, whatever the caller asks for.
  IF f ?| ARRAY['contract_status', 'payment_status'] OR (f ? 'status' AND f->>'status' <> 'reviewing') THEN
    RAISE EXCEPTION 'That change needs a person';
  END IF;
  INSERT INTO auto_updates (source, source_key, title, summary, proposal, sender_email, state)
    VALUES (p->>'source', p->>'source_key', p->>'title', p->>'summary', NULLIF(p->'proposal', 'null'), p->>'sender_email',
      CASE WHEN COALESCE((p->>'review')::boolean, FALSE) THEN 'review' ELSE 'applied' END)
    ON CONFLICT (source_key) DO NOTHING RETURNING id INTO uid;
  IF uid IS NULL THEN RETURN NULL; END IF;

  IF p ? 'new_firm' THEN
    INSERT INTO sponsors (name, chapter, status, category, list)
      VALUES (p->'new_firm'->>'name', p->'new_firm'->>'chapter', 'signed', 'National', 'existing') RETURNING id INTO sid;
    UPDATE auto_updates SET added_firm = TRUE WHERE id = uid;
  END IF;

  IF sid IS NOT NULL THEN
    SELECT to_jsonb(s) INTO firm FROM sponsors s WHERE id = sid FOR UPDATE;
    IF firm IS NULL THEN RAISE EXCEPTION 'Firm not found'; END IF;
    FOR k IN SELECT jsonb_object_keys(f) LOOP
      IF firm->k IS DISTINCT FROM f->k THEN diff := diff || jsonb_build_object(k, jsonb_build_array(firm->k, f->k)); END IF;
    END LOOP;
    IF diff <> '{}' THEN PERFORM set_sponsor_fields(sid, f); END IF;
    IF p->>'log' IS NOT NULL THEN
      INSERT INTO sponsor_logs (sponsor_id, author_label, body, created_at) VALUES (sid, 'Automatic', p->>'log', NOW());
    END IF;
    -- The stage change writes its own line. NOW() is the same for the whole step, which is how undo finds them all.
    UPDATE sponsor_logs SET author_label = 'Automatic' WHERE sponsor_id = sid AND created_at = NOW() AND author_id IS NULL;
    UPDATE auto_updates SET sponsor_id = sid, changes = diff, last_activity_before = firm->>'last_activity' WHERE id = uid;
  END IF;
  RETURN uid;
END $$;

-- Puts a firm back as it was. Anything a person has changed since then is left alone.
CREATE OR REPLACE FUNCTION undo_auto_update(uid UUID) RETURNS BOOLEAN
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u auto_updates; firm sponsors; back JSONB := '{}'; k TEXT;
BEGIN
  IF NOT can_edit_sponsors() THEN RAISE EXCEPTION 'You cannot change sponsors' USING ERRCODE = '42501'; END IF;
  SELECT * INTO u FROM auto_updates WHERE id = uid AND state IN ('applied', 'review') FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  SELECT * INTO firm FROM sponsors WHERE id = u.sponsor_id FOR UPDATE;
  IF FOUND AND u.added_firm THEN
    DELETE FROM sponsors WHERE id = firm.id;
  ELSIF FOUND THEN
    FOR k IN SELECT jsonb_object_keys(u.changes) LOOP
      IF to_jsonb(firm)->k IS NOT DISTINCT FROM u.changes->k->1 THEN back := back || jsonb_build_object(k, u.changes->k->0); END IF;
    END LOOP;
    IF back <> '{}' THEN
      PERFORM set_sponsor_fields(firm.id, back);
      -- Returning to "sent, awaiting reply" restarts the 7 day clock, so put those fields back too.
      UPDATE sponsors SET date_sent = firm.date_sent, sent_by = firm.sent_by, flag = firm.flag,
        follow_up_date = CASE WHEN back ? 'follow_up_date' THEN (back->>'follow_up_date')::date ELSE firm.follow_up_date END
        WHERE id = firm.id;
    END IF;
    DELETE FROM sponsor_logs WHERE sponsor_id = firm.id
      AND ((created_at = u.created_at AND author_label = 'Automatic') OR (created_at = NOW()));
    UPDATE sponsors SET last_activity = COALESCE((SELECT LEFT(body, 140) FROM sponsor_logs WHERE sponsor_id = firm.id
      AND created_at > u.created_at ORDER BY created_at DESC LIMIT 1), u.last_activity_before) WHERE id = firm.id;
  END IF;
  UPDATE auto_updates SET state = 'undone', resolved_by = auth.uid(), resolved_at = NOW() WHERE id = uid;
  RETURN TRUE;
END $$;

-- A person's answer to something automation would not decide. Ignoring the question keeps Undo for whatever was already changed. pick is the firm they chose for an unmatched email.
CREATE OR REPLACE FUNCTION resolve_auto_update(uid UUID, accept BOOLEAN, pick UUID DEFAULT NULL) RETURNS BOOLEAN
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u auto_updates;
BEGIN
  IF NOT can_edit_sponsors() THEN RAISE EXCEPTION 'You cannot change sponsors' USING ERRCODE = '42501'; END IF;
  SELECT * INTO u FROM auto_updates WHERE id = uid AND state = 'review' FOR UPDATE;
  IF NOT FOUND THEN RETURN FALSE; END IF;
  IF accept AND u.sponsor_id IS NOT NULL AND u.proposal IS NOT NULL THEN
    PERFORM set_sponsor_fields(u.sponsor_id, u.proposal);
  ELSIF accept AND u.sponsor_id IS NULL AND pick IS NOT NULL THEN
    INSERT INTO sponsor_logs (sponsor_id, author_id, body) VALUES (pick, auth.uid(), u.summary);
    -- Remember the address so the next email from them is matched without asking.
    UPDATE sponsors SET contact_email = u.sender_email WHERE id = pick AND COALESCE(contact_email, '') = '' AND u.sender_email IS NOT NULL;
    UPDATE auto_updates SET sponsor_id = pick WHERE id = uid;
  END IF;
  UPDATE auto_updates SET state = CASE WHEN accept THEN 'accepted' WHEN u.sponsor_id IS NOT NULL AND u.source = 'email' THEN 'applied' ELSE 'ignored' END, resolved_by = auth.uid(), resolved_at = NOW() WHERE id = uid;
  RETURN TRUE;
END $$;

REVOKE ALL ON FUNCTION set_sponsor_fields(UUID, JSONB), apply_auto_update(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION apply_auto_update(JSONB) TO service_role;
REVOKE ALL ON FUNCTION undo_auto_update(UUID), resolve_auto_update(UUID, BOOLEAN, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION undo_auto_update(UUID), resolve_auto_update(UUID, BOOLEAN, UUID) TO authenticated;
NOTIFY pgrst, 'reload schema';
