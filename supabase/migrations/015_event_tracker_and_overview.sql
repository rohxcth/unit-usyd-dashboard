-- Event tracker (from the "2027_UNIT Event Tracker_v1" spreadsheet) and an overview for each event.

-- ==================== EVENTS: TRACKER SWITCHES AND OVERVIEW ====================
ALTER TABLE events
  ADD COLUMN tracker BOOLEAN NOT NULL DEFAULT TRUE,          -- has the full checklist
  ADD COLUMN screened BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN room_booking BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN catering BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN payment BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN has_sponsors BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN rego_close DATE,
  ADD COLUMN semester_start DATE,
  ADD COLUMN tbc BOOLEAN NOT NULL DEFAULT FALSE,             -- date is a placeholder
  ADD COLUMN event_type TEXT,
  ADD COLUMN end_time TIME,
  ADD COLUMN format TEXT,
  ADD COLUMN cohost TEXT,
  ADD COLUMN audience TEXT,
  ADD COLUMN capacity INTEGER CHECK (capacity >= 0),
  ADD COLUMN venue_status TEXT NOT NULL DEFAULT 'none' CHECK (venue_status IN ('none','enquired','booked')),
  ADD COLUMN venue_notes TEXT,
  ADD COLUMN catering_notes TEXT,
  ADD COLUMN lead_ids UUID[] NOT NULL DEFAULT '{}',
  ADD COLUMN notes TEXT;

-- Events that already happened don't get a checklist.
UPDATE events SET tracker = FALSE;

-- ==================== TEMPLATE ====================
ALTER TABLE event_template_tasks
  ALTER COLUMN bucket TYPE TEXT USING bucket::text,
  ADD COLUMN needs TEXT[] NOT NULL DEFAULT '{}',             -- which switches must be on
  ADD COLUMN due_rule TEXT NOT NULL DEFAULT 'event' CHECK (due_rule IN ('event','rego','semester'));

-- The checklist keeps its own copy, so changing the template never changes an event already under way.
ALTER TABLE event_tasks
  ADD COLUMN bucket TEXT,
  ADD COLUMN needs TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN due_rule TEXT,                                  -- null = added by hand
  ADD COLUMN offset_days INTEGER,
  ADD COLUMN position INTEGER NOT NULL DEFAULT 1000,
  ADD COLUMN off BOOLEAN NOT NULL DEFAULT FALSE;             -- hidden by a switch; keeps its progress

DELETE FROM event_template_tasks;
INSERT INTO event_template_tasks (bucket, offset_days, portfolio, action_item, action_details, needs, due_rule, order_index) VALUES
('semester_week2', 0, 'events', 'Create event tracker', NULL, '{}', 'semester', 1),
('semester_week2', 0, 'events', 'Create event proposal', NULL, '{}', 'semester', 2),
('semester_week2', 0, 'events', 'Send event proposal to Treasurer', 'Add treasurer to event group chat', '{}', 'semester', 3),
('semester_week2', 0, 'events', 'Book room', 'Confirm room booking', '{room}', 'semester', 4),
('weeks_5_prior', -35, 'events', 'Create event group chat', '- Add President, VPE, VPI and VPO and ask them to add relevant Directors
- Share event tracker to group chat and pin message
- Share event proposal to group chat and pin message
- Add subcom event helpers', '{}', 'event', 5),
('weeks_5_prior', -35, 'events', 'Team meeting', 'Discuss the following in meeting:
- Event structure
- Firms to invite
- Responsibilities between Directors', '{}', 'event', 6),
('weeks_4_prior', -28, 'events', 'Create rego form', '- Send to Publications Director when complete
- Create excel for responses on jotform', '{screened}', 'event', 7),
('weeks_4_prior', -28, 'events', 'Create rego form', '- Send to Publications Director when complete
- Create excel for responses on the google form', '{unscreened}', 'event', 8),
('weeks_4_prior', -28, 'sponsorship', 'Sponsor reach out', '- Attach event proposal
- Ask sponsors to confirm interest by 2 weeks prior event', '{sponsors}', 'event', 9),
('weeks_4_prior', -28, 'marketing', 'Design cover photo', '- Both Facebook and Instagram (different sizes)', '{}', 'event', 10),
('weeks_4_prior', -28, 'events', 'Write event description', '- Send to Marketing Director when complete', '{}', 'event', 11),
('weeks_4_prior', -28, 'events', 'Sign up to Jotform paid subscription', '- Upgrade before the rego form launches so payments can be collected', '{payment}', 'event', 12),
('weeks_3_5_prior', -25, 'marketing', 'Finalise event description', '- Add emojis to event description
- Copy and paste event description into rego form', '{}', 'event', 13),
('weeks_3_prior', -21, 'events', 'Submit event on USU website', '- Login to USU --> UNIT --> Manage Events --> Create New Event', '{}', 'event', 14),
('weeks_3_prior', -21, 'events', 'Submit event to Business School', 'https://forms-business.sydney.edu.au/students/clubs-and-socs-event', '{}', 'event', 15),
('weeks_3_prior', -21, 'events', 'Submit event to be included in Business School Newsletter', '- Due the Friday (12pm) before publication week
https://forms-business.sydney.edu.au/students/newsletter', '{}', 'event', 16),
('weeks_3_prior', -21, 'sponsorship', 'Follow up with sponsors', NULL, '{sponsors}', 'event', 17),
('weeks_3_prior', -21, 'marketing', 'Facebook launch', '- Launch event page (please double and triple check ALL information before launching)
- Pin event to our Facebook page (should appear in ''featured'')
- @ everyone in UNIT Fam Chat (notify event launch, click going, register for event, invite friends)', '{}', 'event', 18),
('weeks_3_prior', -21, 'marketing', 'Instagram Launch', '- Post event (change description to "register via the link in our bio")
- Add rego form link to Linktree', '{}', 'event', 19),
('weeks_2_prior', -14, 'sponsorship', 'Confirm reps', 'After sponsors RSVP, reply and ask to confirm the following 1 week prior event
- Names of attending reps
- Headshots of reps
- Short bio of reps
Also ask if sponsor if they would like to submit any slides to our presentation deck (if applicable)', '{sponsors}', 'event', 20),
('weeks_2_prior', -14, 'marketing', 'Create sharing roster', '- Post sharing roster to UNIT Exec Team Facebook Group
- Remind everyone to post with a caption, react and comment to other exec''s posts
- @ everyone in comments to remind people to post that day
- Spread everyone out from 14 days prior event to 2 days prior event', '{}', 'event', 21),
('weeks_2_prior', -14, 'marketing', 'Launch 2 week countdown', '- Facebook - launch on Event Page only
- Instagram - post on feed and share story (tag UNIT execs)', '{}', 'event', 22),
('weeks_2_prior', -10, 'events', 'Close rego form', '- Close the rego form on the rego close date
- Remove rego link from Linktree and update event page / posts to say registrations have closed', '{screened}', 'rego', 23),
('weeks_2_prior', -10, 'events', 'Review applications for Round 1', '- Review all applications and select first-round attendees', '{screened}', 'event', 24),
('weeks_2_prior', -9, 'events', 'Round 1: Confirmation email to first-round attendees (9 days prior)', '- Confirmation email (BCC) to accepted attendees with event details', '{screened}', 'event', 25),
('weeks_2_prior', -8, 'events', 'Review applications for Round 2', '- Select second-round attendees from remaining applicants', '{screened}', 'event', 26),
('week_1_prior', -7, 'events', 'Finish structured Q&A questions', '- Send to Sponsorship Director', '{sponsors}', 'event', 27),
('week_1_prior', -7, 'events', 'Check event rego numbers', '- Bump Fam Chat to click going, register, invite friends', '{}', 'event', 28),
('week_1_prior', -7, 'marketing', 'Launch 1 week countdown', '- Facebook - launch on Event Page only
- Instagram - post on feed and share story (tag UNIT execs)', '{}', 'event', 29),
('week_1_prior', -7, 'events', 'Round 2: Confirmation email to second-round attendees (7 days prior)', '- Confirmation email (BCC) to accepted attendees with event details', '{screened}', 'event', 30),
('week_1_prior', -7, 'events', 'Order catering', '- Order catering at ABS Cafe', '{catering}', 'event', 31),
('days_6_5_prior', -6, 'marketing', 'Launch rep intros part one', '- Facebook - launch on Event Page only
- Instagram - post on feed and share story (tag UNIT execs)', '{sponsors}', 'event', 32),
('days_6_5_prior', -6, 'marketing', 'Sponsor reveal post', '- Facebook - launch on Event Page only
- Instagram - post on feed and share story (tag UNIT execs)', '{sponsors}', 'event', 33),
('days_6_5_prior', -5, 'sponsorship', 'Send structured Q&A questions to sponsors', '- Send structured Q&A questions to sponsors', '{sponsors}', 'event', 34),
('days_6_5_prior', -5, 'marketing', 'Launch 5 day countdown', '- Facebook - launch on Event Page only
- Instagram - post on feed and share story (tag UNIT execs)', '{}', 'event', 35),
('days_6_5_prior', -6, 'events', 'Review applications for Round 3', '- Select third-round attendees from remaining applicants and any spots freed up by Rounds 1-2', '{screened}', 'event', 36),
('days_6_5_prior', -5, 'events', 'Round 3: Confirmation email to third-round attendees (5 days prior)', '- Confirmation email (BCC) to accepted attendees with event details', '{screened}', 'event', 37),
('days_6_5_prior', -5, 'events', 'Send rejection emails and refund deposits', '- Email (BCC) all applicants not accepted in Rounds 1-3 to let them know they were unsuccessful and that their deposit has been refunded
- Refund deposits via Jotform', '{screened,payment}', 'event', 38),
('days_6_5_prior', -5, 'events', 'Send rejection emails', '- Email (BCC) all applicants not accepted in Rounds 1-3 to let them know they were unsuccessful', '{screened,no_payment}', 'event', 39),
('days_4_prior', -4, 'events', 'Create internal event runsheet', NULL, '{}', 'event', 40),
('days_4_prior', -4, 'events', 'Create external event runsheet', NULL, '{sponsors}', 'event', 41),
('days_4_prior', -4, 'marketing', 'Launch rep intros part two', '- Facebook - launch on Event Page only
- Instagram - post on feed and share story (tag UNIT execs)
- Include intros for each panellist (degree and what they''re doing now)', '{sponsors}', 'event', 42),
('days_4_prior', -4, 'events', 'Check event rego numbers', '- Bump Fam Chat to invite friends', '{unscreened}', 'event', 43),
('days_3_prior', -3, 'sponsorship', 'Send external runsheet to sponsors', '[Add template]', '{sponsors}', 'event', 44),
('days_3_prior', -3, 'marketing', 'Launch 3 day countdown', '- Design to include ALL sponsor / rep logos
- Facebook - launch on Event Page AND REPOST on UNIT feed
- Instagram - post on feed, share story (tag UNIT execs) and send post to other societies (ask to share story)', '{}', 'event', 45),
('days_3_prior', -3, 'events', 'Email attendees (3 days reminder)', '- Reminder email (BCC) to all attendees with event details', '{unscreened}', 'event', 46),
('days_2_prior', -2, 'marketing', 'Launch 2 day countdown', '- Design to include ALL sponsor / rep logos
- Facebook - launch on Event Page AND REPOST on UNIT feed
- Instagram - post on feed, share story (tag UNIT execs) and send post to other societies (ask to share story)', '{}', 'event', 47),
('day_1_prior', -1, 'events', 'Final check of event registration numbers', '- Bump Fam Chat to invite friends', '{}', 'event', 48),
('day_1_prior', -1, 'events', 'Add regos from USU into google sheet rego form', '- Go to event on USU and add regos to our google sheet rego form', '{}', 'event', 49),
('day_1_prior', -1, 'events', 'Share internal event runsheet', '- Send to UNIT Fam Chat', '{}', 'event', 50),
('day_1_prior', -1, 'events', 'Finish MC Script', '- Send to VPI for final check', '{}', 'event', 51),
('day_1_prior', -1, 'events', 'Create event feedback form', '[Add template]', '{}', 'event', 52),
('day_1_prior', -1, 'events', 'Finish Presentation Slide Deck', '- Send to VPI for final check', '{}', 'event', 53),
('day_1_prior', -1, 'events', 'Buy gifts for reps', '- Buy gifts + gift bags for reps', '{sponsors}', 'event', 54),
('day_1_prior', -1, 'sponsorship', 'Email sponsors', '- "Looking forward to seeing you there"
- Include time and location', '{sponsors}', 'event', 55),
('day_1_prior', -1, 'events', 'Email attendees (1 day reminder)', '- Reminder email (BCC) to all attendees with event details
[TEMPLATE] Attendee Reminder Email', '{}', 'event', 56),
('day_1_prior', -1, 'events', 'Dm all volunteers about time of arrival + details', '- Dm all volunteers on internal runsheet', '{}', 'event', 57),
('day_1_prior', -1, 'marketing', 'Launch 1 day countdown', '- Design to include ALL sponsor / rep logos
- Facebook - launch on Event Page AND REPOST on UNIT feed
- Instagram - post on feed, share story (tag UNIT execs)', '{}', 'event', 58),
('day_1_prior', -1, 'marketing', 'Design QR code for event rego form', '- Print out QR code', '{}', 'event', 59),
('day_1_prior', -1, 'marketing', 'Design name tags', '- Print AND cut out name tags
- Include spare name tags', '{}', 'event', 60),
('day_of', 0, 'marketing', 'Instagram reminder', '- Post original event post as story on Instagram at 12:00pm', '{}', 'event', 61),
('day_of', 0, 'marketing', 'Instagram reminder 2', '- Take photo of event location / banner at event and post as story at 6:00pm', '{}', 'event', 62),
('day_of', 0, 'marketing', 'Photograph the event', '- Take photos and short videos of event', '{}', 'event', 63),
('day_of', 0, 'events', 'Buy water', '- Buy 2 packs of 24 water bottles', '{catering}', 'event', 64),
('day_1_post', 1, 'events', 'Post thank you message on Facebook Group', '- @ everyone who helped organise the event', '{}', 'event', 65),
('day_1_post', 1, 'sponsorship', 'Send thank you email to sponsors', '- Preface that we will send photos later in the next few days', '{sponsors}', 'event', 66),
('day_1_post', 1, 'marketing', 'Update Instagram', '- Remove rego link from Linktree
- Archive countdown posts', '{}', 'event', 67),
('days_3_post', 3, 'marketing', 'Save Photos', 'Save in Marketing Drive
- Create new event folder
- Create folders for each sponsor firm that will be sent out to sponsors (include BOTH audience photos and any photos with their reps)
- Download and zip folders to reduce size to less than 25MB and send to Sponsorships Directors
- Create an "Event Recap" folder with 5~ photos to be posted on social media', '{}', 'event', 68),
('days_3_post', 3, 'events', 'Write Event Recap Post description', NULL, '{}', 'event', 69),
('days_5_post', 5, 'sponsorship', 'Send photos to sponsors', 'Save in Marketing Drive
- Create new event folder
- Create folders for each sponsor firm that will be sent out to sponsors (include BOTH audience photos and any photos with their reps)
- Download and zip folders to reduce size to less than 25MB and send to Sponsorships Directors
- Create an "Event Recap" folder with 5~ photos to be posted on social media', '{sponsors}', 'event', 70),
('days_5_post', 5, 'marketing', 'Post event recap', '- Post on Facebook, Instagram and LinkedIn
- Tag sponsor firms and reps on LinkedIn', '{}', 'event', 71),
('days_5_post', 5, 'marketing', 'Post event feedback form', '- Post on story with event recap on Facebook, Instagram
- Add to Linktree', '{}', 'event', 72),
('days_5_post', 5, 'events', 'Go down a tier in Jotform subscription', '- Downgrade once all payments are received and refunds settled', '{payment}', 'event', 73);

-- ==================== KEEPING THE CHECKLIST IN STEP ====================
CREATE FUNCTION event_task_due(e events, rule TEXT, days INTEGER) RETURNS DATE LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE rule
    -- "By week 1 of semester", unless the event is so early that five weeks before comes first.
    WHEN 'semester' THEN CASE WHEN e.semester_start IS NULL THEN NULL ELSE LEAST(e.semester_start, e.event_date - 35) END
    WHEN 'rego' THEN e.rego_close
    ELSE e.event_date + days END
$$;

CREATE FUNCTION event_task_on(e events, needs TEXT[]) RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT e.tracker
    AND (e.screened OR NOT 'screened' = ANY(needs)) AND (NOT e.screened OR NOT 'unscreened' = ANY(needs))
    AND (e.payment OR NOT 'payment' = ANY(needs)) AND (NOT e.payment OR NOT 'no_payment' = ANY(needs))
    AND (e.room_booking OR NOT 'room' = ANY(needs)) AND (e.catering OR NOT 'catering' = ANY(needs))
    AND (e.has_sponsors OR NOT 'sponsors' = ANY(needs))
$$;

CREATE FUNCTION events_before_save() RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  -- Rego closes 10 days before, and moves with the event unless it was set in the same change.
  IF TG_OP = 'UPDATE' AND NEW.event_date <> OLD.event_date AND NEW.rego_close IS NOT DISTINCT FROM OLD.rego_close THEN
    NEW.rego_close := OLD.rego_close + (NEW.event_date - OLD.event_date);
  END IF;
  IF NEW.screened AND NEW.rego_close IS NULL THEN NEW.rego_close := NEW.event_date - 10; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER events_before_save BEFORE INSERT OR UPDATE ON events FOR EACH ROW EXECUTE FUNCTION events_before_save();

CREATE FUNCTION events_sync_tracker() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    UPDATE event_tasks t SET
      off = t.due_rule IS NOT NULL AND NOT event_task_on(NEW, t.needs),
      deadline = CASE
        WHEN t.due_rule IS NOT NULL AND t.deadline IS NOT DISTINCT FROM event_task_due(OLD, t.due_rule, t.offset_days)
          THEN event_task_due(NEW, t.due_rule, t.offset_days)
        -- A deadline someone changed or added by hand moves by the same number of days.
        ELSE t.deadline + (NEW.event_date - OLD.event_date) END
    WHERE t.event_id = NEW.id;
  END IF;
  IF NEW.tracker AND NOT EXISTS (SELECT 1 FROM event_tasks WHERE event_id = NEW.id AND due_rule IS NOT NULL) THEN
    INSERT INTO event_tasks (event_id, template_task_id, portfolio, action_item, action_details, bucket, needs, due_rule, offset_days, position, deadline, off, status)
    SELECT NEW.id, p.id, p.portfolio, p.action_item, p.action_details, p.bucket, p.needs, p.due_rule, p.offset_days, p.order_index,
      event_task_due(NEW, p.due_rule, p.offset_days), NOT event_task_on(NEW, p.needs), 'not_started'
    FROM event_template_tasks p;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER events_sync_tracker AFTER INSERT OR UPDATE ON events FOR EACH ROW EXECUTE FUNCTION events_sync_tracker();
REVOKE EXECUTE ON FUNCTION events_sync_tracker(), events_before_save() FROM PUBLIC, anon, authenticated;

-- Switched-off items disappear everywhere on the site.
DROP POLICY "read" ON event_tasks;
CREATE POLICY "read" ON event_tasks FOR SELECT USING (is_active() AND NOT off);

-- ==================== OVERVIEW: FIRMS, REPS AND BUDGET ====================
CREATE TABLE event_sponsors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  sponsor_id UUID REFERENCES sponsors(id) ON DELETE SET NULL,
  firm TEXT NOT NULL CHECK (btrim(firm) <> ''),
  status TEXT NOT NULL DEFAULT 'to_invite' CHECK (status IN ('to_invite','invited','confirmed','declined')),
  reps TEXT,                                                 -- one per line: name, role
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE event_budget (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  item TEXT NOT NULL CHECK (btrim(item) <> ''),
  kind TEXT NOT NULL DEFAULT 'cost' CHECK (kind IN ('cost','income')),
  amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (amount >= 0),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_event_sponsors_event ON event_sponsors(event_id);
CREATE INDEX idx_event_budget_event ON event_budget(event_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON event_sponsors, event_budget TO authenticated;
ALTER TABLE event_sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_budget ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read" ON event_sponsors FOR SELECT USING (is_active());
CREATE POLICY "create" ON event_sponsors FOR INSERT WITH CHECK (is_active() AND can_assign_tasks());
CREATE POLICY "update" ON event_sponsors FOR UPDATE USING (is_active() AND can_assign_tasks());
CREATE POLICY "delete" ON event_sponsors FOR DELETE USING (is_active() AND can_assign_tasks());
-- Directors and core exec only.
CREATE POLICY "read" ON event_budget FOR SELECT USING (is_active() AND can_assign_tasks());
CREATE POLICY "create" ON event_budget FOR INSERT WITH CHECK (is_active() AND can_assign_tasks());
CREATE POLICY "update" ON event_budget FOR UPDATE USING (is_active() AND can_assign_tasks());
CREATE POLICY "delete" ON event_budget FOR DELETE USING (is_active() AND can_assign_tasks());

-- Lets core exec see the treasury's figure on the event itself. finance_plan stays core exec only.
ALTER TABLE finance_plan ADD COLUMN event_id UUID REFERENCES events(id) ON DELETE SET NULL;
