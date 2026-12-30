-- Works out when a firm needs a new contact. Safe to run twice.

ALTER TABLE sponsors
  -- First email to the current contact, and the first follow-up they have not answered.
  ADD COLUMN IF NOT EXISTS emailed_on DATE,
  ADD COLUMN IF NOT EXISTS chased_on DATE,
  -- Set when something shows the contact is wrong, such as a bounced email.
  ADD COLUMN IF NOT EXISTS new_contact_reason TEXT;

CREATE OR REPLACE FUNCTION sponsors_before_update() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE today DATE := (NOW() AT TIME ZONE 'Australia/Sydney')::date; fresh BOOLEAN := FALSE;
BEGIN
  IF NEW.status = 'sent_awaiting' AND OLD.status IS DISTINCT FROM 'sent_awaiting' THEN
    NEW.date_sent := today;
    NEW.follow_up_date := today + 7;
    NEW.flag := NULL;
    NEW.sent_by := COALESCE((SELECT full_name FROM profiles WHERE id = auth.uid()), NEW.sent_by);
    NEW.emailed_on := today;
    fresh := TRUE;
  ELSIF (NEW.contact_name IS DISTINCT FROM OLD.contact_name AND NEW.contact_name IS NOT NULL)
     OR (NEW.contact_email IS DISTINCT FROM OLD.contact_email AND NEW.contact_email IS NOT NULL) THEN
    IF NEW.emailed_on IS NOT DISTINCT FROM OLD.emailed_on THEN NEW.emailed_on := NULL; END IF;
    IF NEW.flag = 'newcontact' AND OLD.flag = 'newcontact' THEN NEW.flag := NULL; END IF;
    fresh := TRUE;
  END IF;
  -- A new contact starts with a clean slate, unless this same change sets these on purpose (as Undo does).
  IF fresh THEN
    IF NEW.chased_on IS NOT DISTINCT FROM OLD.chased_on THEN NEW.chased_on := NULL; END IF;
    IF NEW.new_contact_reason IS NOT DISTINCT FROM OLD.new_contact_reason THEN NEW.new_contact_reason := NULL; END IF;
  END IF;
  RETURN NEW;
END $$;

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
    emailed_on = CASE WHEN f ? 'emailed_on' THEN (f->>'emailed_on')::date ELSE s.emailed_on END,
    chased_on = CASE WHEN f ? 'chased_on' THEN (f->>'chased_on')::date ELSE s.chased_on END,
    new_contact_reason = CASE WHEN f ? 'new_contact_reason' THEN f->>'new_contact_reason' ELSE s.new_contact_reason END,
    updated_at = NOW()
  WHERE s.id = sid;
END $$;
REVOKE ALL ON FUNCTION set_sponsor_fields(UUID, JSONB) FROM PUBLIC, anon, authenticated;

UPDATE sponsors SET emailed_on = date_sent WHERE emailed_on IS NULL AND date_sent IS NOT NULL AND status IN ('sent_awaiting', 'reviewing');
NOTIFY pgrst, 'reload schema';
