-- UNIT USYD portal: Exec Hub features.
-- Paste the whole file into Supabase > SQL Editor > Run. Safe to run more than once.
-- It adds columns, tables and automation, and REPLACES the access rules on the tables
-- listed under "ACCESS RULES". It deletes no rows.

BEGIN;

-- ==================== COLUMNS AND TABLES ====================

ALTER TYPE task_status ADD VALUE IF NOT EXISTS 'waiting';

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS extra_access TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS requested_role user_role;

ALTER TABLE meetings
  ADD COLUMN IF NOT EXISTS group_key TEXT NOT NULL DEFAULT 'core',
  ADD COLUMN IF NOT EXISTS attendee_ids UUID[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS hub_id TEXT UNIQUE;

ALTER TABLE calendar_events
  ADD COLUMN IF NOT EXISTS chapter TEXT,
  ADD COLUMN IF NOT EXISTS audience TEXT,
  ADD COLUMN IF NOT EXISTS venue TEXT,
  ADD COLUMN IF NOT EXISTS tbc BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS hub_id TEXT UNIQUE;

-- Firms already in the portal are current sponsors, so they start on the "existing" list.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                 WHERE table_schema = 'public' AND table_name = 'sponsors' AND column_name = 'list') THEN
    ALTER TABLE sponsors ADD COLUMN list TEXT NOT NULL DEFAULT 'existing';
    ALTER TABLE sponsors ALTER COLUMN list SET DEFAULT 'new';
    ALTER TABLE sponsors ADD CONSTRAINT sponsors_list_check CHECK (list IN ('new', 'national', 'existing'));
  END IF;
END $$;

ALTER TABLE sponsors
  ADD COLUMN IF NOT EXISTS contact_email TEXT,
  ADD COLUMN IF NOT EXISTS next_action TEXT,
  ADD COLUMN IF NOT EXISTS flag TEXT,
  ADD COLUMN IF NOT EXISTS priority INTEGER,
  ADD COLUMN IF NOT EXISTS prospectus_file TEXT,
  ADD COLUMN IF NOT EXISTS date_sent DATE,
  ADD COLUMN IF NOT EXISTS sent_by TEXT,
  ADD COLUMN IF NOT EXISTS package TEXT,
  ADD COLUMN IF NOT EXISTS prev_director TEXT,
  ADD COLUMN IF NOT EXISTS chapters TEXT,
  ADD COLUMN IF NOT EXISTS industry TEXT,
  ADD COLUMN IF NOT EXISTS sponsors_fmaa BOOLEAN,
  ADD COLUMN IF NOT EXISTS other_societies TEXT,
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS last_activity TEXT,
  ADD COLUMN IF NOT EXISTS hub_id TEXT UNIQUE;

ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS is_private BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS assignee_ids UUID[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS assignee_groups TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS priority TEXT NOT NULL DEFAULT 'med' CHECK (priority IN ('high', 'med', 'low')),
  ADD COLUMN IF NOT EXISTS done_on DATE,
  ADD COLUMN IF NOT EXISTS meeting_id UUID REFERENCES meetings(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS sponsor_id UUID REFERENCES sponsors(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS pipeline_stage TEXT,
  ADD COLUMN IF NOT EXISTS from_action TEXT,
  ADD COLUMN IF NOT EXISTS last_update TEXT,
  ADD COLUMN IF NOT EXISTS last_update_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS hub_id TEXT UNIQUE;

UPDATE tasks SET assignee_ids = ARRAY[assigned_to]
  WHERE assigned_to IS NOT NULL AND cardinality(assignee_ids) = 0;

CREATE INDEX IF NOT EXISTS idx_tasks_assignee_ids ON tasks USING GIN (assignee_ids);
CREATE INDEX IF NOT EXISTS idx_tasks_meeting ON tasks(meeting_id);
CREATE INDEX IF NOT EXISTS idx_tasks_sponsor ON tasks(sponsor_id);

CREATE TABLE IF NOT EXISTS task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  body TEXT NOT NULL,
  hub_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_task_comments_task ON task_comments(task_id);

CREATE TABLE IF NOT EXISTS sponsor_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sponsor_id UUID NOT NULL REFERENCES sponsors(id) ON DELETE CASCADE,
  author_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  author_label TEXT,
  body TEXT NOT NULL,
  hub_id TEXT UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sponsor_logs_sponsor ON sponsor_logs(sponsor_id);

-- ==================== WHO IS WHO ====================

CREATE OR REPLACE FUNCTION get_my_role() RETURNS user_role
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT role FROM profiles WHERE id = auth.uid() AND status = 'active' $$;

CREATE OR REPLACE FUNCTION is_active() RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND status = 'active') $$;

CREATE OR REPLACE FUNCTION is_core() RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT COALESCE(get_my_role()::text IN ('president','vp_operations','vp_externals','vp_internals','secretary','treasurer'), FALSE) $$;

CREATE OR REPLACE FUNCTION can_assign_tasks() RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT COALESCE(get_my_role()::text <> 'subcommittee', FALSE) $$;

CREATE OR REPLACE FUNCTION is_president() RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT COALESCE(get_my_role()::text = 'president', FALSE) $$;

CREATE OR REPLACE FUNCTION is_vp(r TEXT) RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS
$$ SELECT COALESCE(r IN ('vp_operations','vp_externals','vp_internals'), FALSE) $$;

-- The unit a person belongs to. Operations covers Marketing and Publications.
CREATE OR REPLACE FUNCTION unit_of(r TEXT, p TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN r IN ('vp_externals','sponsorship_director') THEN 'sponsorship'
    WHEN r IN ('vp_internals','events_director') THEN 'events'
    WHEN r IN ('vp_operations','marketing_director','publications_director') THEN 'operations'
    WHEN r IN ('treasurer','secretary') THEN r
    WHEN r = 'subcommittee' AND p IN ('marketing','publications') THEN 'operations'
    WHEN r = 'subcommittee' AND p IN ('sponsorship','events') THEN p
  END $$;

-- Groups look like 'sponsorship:all', 'events:vp', 'operations:dirs', 'operations:team:marketing'.
CREATE OR REPLACE FUNCTION in_group(r TEXT, p TEXT, g TEXT) RETURNS BOOLEAN LANGUAGE sql IMMUTABLE AS $$
  SELECT COALESCE(unit_of(r, p) = split_part(g, ':', 1) AND CASE split_part(g, ':', 2)
    WHEN 'all' THEN TRUE
    WHEN 'vp' THEN is_vp(r)
    WHEN 'dirs' THEN NOT is_vp(r)
    WHEN 'team' THEN NOT is_vp(r) AND p = split_part(g, ':', 3)
    ELSE FALSE END, FALSE) $$;

CREATE OR REPLACE FUNCTION can_edit_sponsors() RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND status = 'active'
    AND (role::text = 'president' OR unit_of(role::text, portfolio::text) = 'sponsorship'
         OR 'sponsorship' = ANY(extra_access))) $$;

CREATE OR REPLACE FUNCTION in_meeting_group(g TEXT) RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT is_president() OR CASE WHEN g = 'core' THEN is_core() ELSE COALESCE(
     (SELECT unit_of(role::text, portfolio::text) = g FROM profiles WHERE id = auth.uid() AND status = 'active'), FALSE) END $$;

CREATE OR REPLACE FUNCTION can_see_meeting(m UUID) RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS
$$ SELECT EXISTS (SELECT 1 FROM meetings WHERE id = m AND is_active()
     AND (in_meeting_group(group_key) OR auth.uid() = ANY(attendee_ids))) $$;

-- ==================== TASK VISIBILITY ====================

CREATE OR REPLACE FUNCTION is_on_task(t tasks) RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() = ANY(t.assignee_ids) OR EXISTS (
    SELECT 1 FROM profiles me, unnest(t.assignee_groups) g
    WHERE me.id = auth.uid() AND in_group(me.role::text, me.portfolio::text, g)) $$;

-- Does the task involve anyone in this unit?
CREATE OR REPLACE FUNCTION task_in_unit(t tasks, u TEXT) RETURNS BOOLEAN
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM unnest(t.assignee_groups) g WHERE split_part(g, ':', 1) = u)
      OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = ANY(t.assignee_ids) AND unit_of(p.role::text, p.portfolio::text) = u) $$;

CREATE OR REPLACE FUNCTION can_see_task(t tasks) RETURNS BOOLEAN
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me profiles; my_unit TEXT;
BEGIN
  SELECT * INTO me FROM profiles WHERE id = auth.uid() AND status = 'active';
  IF me.id IS NULL THEN RETURN FALSE; END IF;
  IF t.assigned_by = me.id OR is_on_task(t) THEN RETURN TRUE; END IF;
  IF COALESCE(t.is_private, FALSE) THEN RETURN FALSE; END IF;
  IF me.role::text = 'president' THEN RETURN TRUE; END IF;
  IF t.meeting_id IS NOT NULL AND can_see_meeting(t.meeting_id) THEN RETURN TRUE; END IF;
  IF 'sponsorship' = ANY(me.extra_access) AND (t.sponsor_id IS NOT NULL OR task_in_unit(t, 'sponsorship')) THEN RETURN TRUE; END IF;
  my_unit := unit_of(me.role::text, me.portfolio::text);
  IF my_unit IS NULL THEN RETURN FALSE; END IF;
  IF is_vp(me.role::text) THEN RETURN task_in_unit(t, my_unit); END IF;
  IF my_unit IN ('treasurer','secretary') THEN RETURN FALSE; END IF;
  -- Directors and subcommittee: their own portfolio's team, not their VP's tasks.
  RETURN EXISTS (SELECT 1 FROM profiles p
    WHERE p.portfolio = me.portfolio AND NOT is_vp(p.role::text) AND p.status = 'active'
      AND (p.id = ANY(t.assignee_ids)
           OR EXISTS (SELECT 1 FROM unnest(t.assignee_groups) g WHERE in_group(p.role::text, p.portfolio::text, g))));
END $$;

CREATE OR REPLACE FUNCTION can_edit_task(t tasks) RETURNS BOOLEAN
  LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me profiles;
BEGIN
  SELECT * INTO me FROM profiles WHERE id = auth.uid() AND status = 'active';
  IF me.id IS NULL THEN RETURN FALSE; END IF;
  IF t.assigned_by = me.id OR is_on_task(t) THEN RETURN TRUE; END IF;
  IF COALESCE(t.is_private, FALSE) THEN RETURN FALSE; END IF;
  IF me.role::text = 'president' THEN RETURN TRUE; END IF;
  IF t.sponsor_id IS NOT NULL AND 'sponsorship' = ANY(me.extra_access) THEN RETURN TRUE; END IF;
  RETURN is_vp(me.role::text) AND task_in_unit(t, unit_of(me.role::text, me.portfolio::text));
END $$;

-- ==================== TASK RULES ====================

CREATE OR REPLACE FUNCTION tasks_before_write() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me profiles; added UUID[]; new_groups TEXT[]; my_unit TEXT; ok BOOLEAN;
BEGIN
  -- Keep the older single-person column and the new list in step.
  IF TG_OP = 'INSERT' THEN
    IF cardinality(NEW.assignee_ids) = 0 AND NEW.assigned_to IS NOT NULL THEN NEW.assignee_ids := ARRAY[NEW.assigned_to]; END IF;
  ELSIF NEW.assigned_to IS DISTINCT FROM OLD.assigned_to AND NEW.assignee_ids = OLD.assignee_ids THEN
    NEW.assignee_ids := CASE WHEN NEW.assigned_to IS NULL THEN '{}'::uuid[] ELSE ARRAY[NEW.assigned_to] END;
  END IF;
  NEW.assigned_to := NEW.assignee_ids[1];

  IF NEW.status::text = 'completed' THEN
    NEW.done_on := COALESCE(NEW.done_on, (NOW() AT TIME ZONE 'Australia/Sydney')::date);
  ELSE NEW.done_on := NULL; END IF;

  -- Automation and server jobs may assign anyone.
  IF auth.uid() IS NULL OR pg_trigger_depth() > 1 THEN RETURN NEW; END IF;

  SELECT * INTO me FROM profiles WHERE id = auth.uid() AND status = 'active';
  IF TG_OP = 'INSERT' THEN
    NEW.assigned_by := me.id; added := NEW.assignee_ids; new_groups := NEW.assignee_groups;
    NEW.pipeline_stage := NULL;
    IF NEW.sponsor_id IS NOT NULL AND NOT can_edit_sponsors() THEN RAISE EXCEPTION 'You cannot add sponsor tasks'; END IF;
    IF NEW.meeting_id IS NOT NULL AND NOT can_see_meeting(NEW.meeting_id) THEN RAISE EXCEPTION 'You are not in that meeting'; END IF;
  ELSE
    NEW.assigned_by := OLD.assigned_by; NEW.sponsor_id := OLD.sponsor_id;
    NEW.meeting_id := OLD.meeting_id; NEW.pipeline_stage := OLD.pipeline_stage;
    IF NEW.is_private IS DISTINCT FROM OLD.is_private AND OLD.assigned_by IS DISTINCT FROM me.id THEN NEW.is_private := OLD.is_private; END IF;
    SELECT COALESCE(array_agg(x), '{}') INTO added FROM unnest(NEW.assignee_ids) x WHERE x <> ALL(OLD.assignee_ids);
    SELECT COALESCE(array_agg(x), '{}') INTO new_groups FROM unnest(NEW.assignee_groups) x WHERE x <> ALL(OLD.assignee_groups);
    -- Only the assigner, a VP or the President may take people off a task.
    IF NOT (me.role::text = 'president' OR is_vp(me.role::text) OR OLD.assigned_by IS NOT DISTINCT FROM me.id)
       AND NOT (OLD.assignee_ids <@ NEW.assignee_ids AND OLD.assignee_groups <@ NEW.assignee_groups) THEN
      RAISE EXCEPTION 'Only a VP or the President can change who is on this task';
    END IF;
  END IF;

  IF cardinality(NEW.assignee_ids) = 0 AND cardinality(NEW.assignee_groups) = 0 THEN
    RAISE EXCEPTION 'Pick at least one person or portfolio';
  END IF;
  IF me.role::text = 'president' THEN RETURN NEW; END IF;

  my_unit := unit_of(me.role::text, me.portfolio::text);
  SELECT COALESCE(bool_and(p.id = me.id
      OR (is_vp(me.role::text) AND unit_of(p.role::text, p.portfolio::text) = my_unit)
      OR (NEW.sponsor_id IS NOT NULL AND can_edit_sponsors() AND unit_of(p.role::text, p.portfolio::text) = 'sponsorship')), TRUE)
    INTO ok FROM profiles p WHERE p.id = ANY(added);
  IF NOT ok THEN RAISE EXCEPTION 'You can only assign people in your own portfolio'; END IF;
  IF cardinality(new_groups) > 0 AND NOT (is_vp(me.role::text)
      AND NOT EXISTS (SELECT 1 FROM unnest(new_groups) g WHERE split_part(g, ':', 1) IS DISTINCT FROM my_unit)) THEN
    RAISE EXCEPTION 'Only a VP or the President can assign a whole portfolio';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS tasks_before_write ON tasks;
CREATE TRIGGER tasks_before_write BEFORE INSERT OR UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION tasks_before_write();

CREATE OR REPLACE FUNCTION task_comment_added() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE tasks SET last_update = LEFT(NEW.body, 140), last_update_by = NEW.author_id WHERE id = NEW.task_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS task_comment_added ON task_comments;
CREATE TRIGGER task_comment_added AFTER INSERT ON task_comments FOR EACH ROW EXECUTE FUNCTION task_comment_added();

-- ==================== SPONSOR AUTOMATION ====================
-- First draft (owner) > Review (President + VP) > Find contact (President + VP) > Send out (owner) > Sent.

CREATE OR REPLACE FUNCTION next_stage(s TEXT) RETURNS TEXT LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE s WHEN 'first_draft' THEN 'review_draft' WHEN 'review_draft' THEN 'find_contact'
                WHEN 'find_contact' THEN 'send_out' WHEN 'send_out' THEN 'sent_awaiting' END $$;

CREATE OR REPLACE FUNCTION sponsors_before_update() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE today DATE := (NOW() AT TIME ZONE 'Australia/Sydney')::date;
BEGIN
  IF NEW.status = 'sent_awaiting' AND OLD.status IS DISTINCT FROM 'sent_awaiting' THEN
    NEW.date_sent := today;
    NEW.follow_up_date := today + 7;
    NEW.flag := NULL;
    NEW.sent_by := COALESCE((SELECT full_name FROM profiles WHERE id = auth.uid()), NEW.sent_by);
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS sponsors_before_update ON sponsors;
CREATE TRIGGER sponsors_before_update BEFORE UPDATE ON sponsors FOR EACH ROW EXECUTE FUNCTION sponsors_before_update();

CREATE OR REPLACE FUNCTION sponsor_stage_changed() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  today DATE := (NOW() AT TIME ZONE 'Australia/Sydney')::date;
  leads UUID[]; who UUID[]; owner_ok BOOLEAN; job TEXT; days INTEGER;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN RETURN NEW; END IF;

  INSERT INTO sponsor_logs (sponsor_id, author_id, body) VALUES (NEW.id, auth.uid(),
    CASE WHEN NEW.status = 'sent_awaiting' THEN 'Prospectus sent. Follow up ' || to_char(NEW.follow_up_date, 'FMDD Mon') || '.'
         ELSE 'Stage: ' || replace(NEW.status, '_', ' ') END);

  UPDATE tasks SET status = 'completed'
    WHERE sponsor_id = NEW.id AND pipeline_stage IS NOT NULL AND pipeline_stage <> NEW.status AND status::text <> 'completed';

  IF NEW.list = 'existing' OR next_stage(NEW.status) IS NULL THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM tasks WHERE sponsor_id = NEW.id AND pipeline_stage = NEW.status AND status::text <> 'completed') THEN RETURN NEW; END IF;

  SELECT COALESCE(array_agg(id), '{}') INTO leads FROM profiles WHERE status = 'active' AND role::text IN ('president', 'vp_externals');
  owner_ok := EXISTS (SELECT 1 FROM profiles WHERE id = NEW.owner_id AND status = 'active');
  who := CASE WHEN NEW.status IN ('first_draft', 'send_out') AND owner_ok THEN ARRAY[NEW.owner_id] ELSE leads END;
  job := CASE NEW.status WHEN 'first_draft' THEN 'Write the first draft of the prospectus'
                         WHEN 'review_draft' THEN 'Review the first draft'
                         WHEN 'find_contact' THEN 'Find the right contact'
                         ELSE 'Send out the prospectus' END;
  days := CASE NEW.status WHEN 'review_draft' THEN 3 WHEN 'find_contact' THEN 5 WHEN 'send_out' THEN 3 END;

  INSERT INTO tasks (title, notes, assignee_ids, assigned_by, portfolio, due_date, priority, sponsor_id, pipeline_stage)
  VALUES (NEW.name || ': ' || job,
    'Sponsor pipeline. Completing this task moves the firm to the next stage.'
      || CASE WHEN NEW.status IN ('first_draft', 'send_out') AND NOT owner_ok THEN ' This firm has no owner yet, so it sits with the President and VP.' ELSE '' END,
    who, auth.uid(), 'sponsorship', today + days, CASE WHEN NEW.priority = 1 THEN 'high' ELSE 'med' END, NEW.id, NEW.status);
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS sponsor_stage_changed ON sponsors;
CREATE TRIGGER sponsor_stage_changed AFTER UPDATE ON sponsors FOR EACH ROW EXECUTE FUNCTION sponsor_stage_changed();

CREATE OR REPLACE FUNCTION sponsor_task_done() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- Depth above 1 means the stage change itself closed this task.
  IF pg_trigger_depth() > 1 OR NEW.sponsor_id IS NULL OR NEW.status::text <> 'completed' OR OLD.status::text = 'completed' THEN RETURN NEW; END IF;
  INSERT INTO sponsor_logs (sponsor_id, author_id, body) VALUES (NEW.sponsor_id, auth.uid(), 'Task done: ' || NEW.title);
  IF NEW.pipeline_stage IS NOT NULL THEN
    UPDATE sponsors SET status = next_stage(NEW.pipeline_stage)
      WHERE id = NEW.sponsor_id AND status = NEW.pipeline_stage AND list <> 'existing' AND next_stage(NEW.pipeline_stage) IS NOT NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS sponsor_task_done ON tasks;
CREATE TRIGGER sponsor_task_done AFTER UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION sponsor_task_done();

CREATE OR REPLACE FUNCTION sponsor_log_added() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE sponsors SET last_activity = LEFT(NEW.body, 140) WHERE id = NEW.sponsor_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS sponsor_log_added ON sponsor_logs;
CREATE TRIGGER sponsor_log_added AFTER INSERT ON sponsor_logs FOR EACH ROW EXECUTE FUNCTION sponsor_log_added();

-- ==================== SIGN-UP AND ROLES ====================

-- Only the President can change roles, status, portfolio or extra access.
CREATE OR REPLACE FUNCTION guard_profile() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_president() AND
     (NEW.role, NEW.status, NEW.portfolio, NEW.extra_access, NEW.email) IS DISTINCT FROM (OLD.role, OLD.status, OLD.portfolio, OLD.extra_access, OLD.email) THEN
    RAISE EXCEPTION 'Only the President can change roles and access';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_profile ON profiles;
CREATE TRIGGER guard_profile BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION guard_profile();

CREATE OR REPLACE FUNCTION handle_new_user() RETURNS TRIGGER
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, avatar_url, status)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'avatar_url', 'pending');
  INSERT INTO approval_requests (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;

-- ==================== ACCESS RULES ====================
-- Replaces every existing policy on these tables.

DO $$ DECLARE r RECORD; t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['profiles','tasks','task_comments','events','event_tasks','meetings','calendar_events',
                           'sponsors','sponsor_tasks','sponsor_logs','approval_requests'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    FOR r IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = t LOOP
      EXECUTE format('DROP POLICY %I ON %I', r.policyname, t);
    END LOOP;
  END LOOP;
END $$;

CREATE POLICY "read" ON profiles FOR SELECT USING (is_active() OR id = auth.uid());
CREATE POLICY "update" ON profiles FOR UPDATE USING (id = auth.uid() OR is_president());

CREATE POLICY "read" ON approval_requests FOR SELECT USING (is_president() OR user_id = auth.uid());
CREATE POLICY "update" ON approval_requests FOR UPDATE USING (is_president());

CREATE POLICY "read" ON tasks FOR SELECT USING (can_see_task(tasks));
CREATE POLICY "create" ON tasks FOR INSERT WITH CHECK (is_active());
CREATE POLICY "update" ON tasks FOR UPDATE USING (can_edit_task(tasks)) WITH CHECK (is_active());
CREATE POLICY "delete" ON tasks FOR DELETE USING (can_edit_task(tasks));

CREATE POLICY "read" ON task_comments FOR SELECT
  USING (EXISTS (SELECT 1 FROM tasks t WHERE t.id = task_id AND can_see_task(t)));
CREATE POLICY "create" ON task_comments FOR INSERT
  WITH CHECK (author_id = auth.uid() AND EXISTS (SELECT 1 FROM tasks t WHERE t.id = task_id AND can_edit_task(t)));

CREATE POLICY "read" ON events FOR SELECT USING (is_active());
CREATE POLICY "create" ON events FOR INSERT WITH CHECK (can_assign_tasks());
CREATE POLICY "update" ON events FOR UPDATE USING (can_assign_tasks());
CREATE POLICY "delete" ON events FOR DELETE USING (is_core() OR created_by = auth.uid());

CREATE POLICY "read" ON event_tasks FOR SELECT USING (is_active());
CREATE POLICY "create" ON event_tasks FOR INSERT WITH CHECK (can_assign_tasks());
CREATE POLICY "update" ON event_tasks FOR UPDATE USING (can_assign_tasks() OR assigned_to = auth.uid());
CREATE POLICY "delete" ON event_tasks FOR DELETE USING (can_assign_tasks());

CREATE POLICY "read" ON meetings FOR SELECT
  USING (is_active() AND (in_meeting_group(group_key) OR auth.uid() = ANY(attendee_ids)));
CREATE POLICY "create" ON meetings FOR INSERT WITH CHECK (in_meeting_group(group_key));
CREATE POLICY "update" ON meetings FOR UPDATE USING (in_meeting_group(group_key));
CREATE POLICY "delete" ON meetings FOR DELETE USING (in_meeting_group(group_key));

CREATE POLICY "read" ON calendar_events FOR SELECT USING (is_active());
CREATE POLICY "create" ON calendar_events FOR INSERT WITH CHECK (is_active());
CREATE POLICY "update" ON calendar_events FOR UPDATE USING (is_core() OR created_by = auth.uid());
CREATE POLICY "delete" ON calendar_events FOR DELETE USING (is_core() OR created_by = auth.uid());

CREATE POLICY "all" ON sponsors FOR ALL USING (can_edit_sponsors()) WITH CHECK (can_edit_sponsors());
CREATE POLICY "all" ON sponsor_tasks FOR ALL USING (can_edit_sponsors()) WITH CHECK (can_edit_sponsors());
CREATE POLICY "read" ON sponsor_logs FOR SELECT USING (can_edit_sponsors());
CREATE POLICY "create" ON sponsor_logs FOR INSERT WITH CHECK (can_edit_sponsors() AND author_id = auth.uid());

-- Sponsor tasks now live with all other tasks, so they show on each person's list.
INSERT INTO tasks (title, notes, assigned_to, portfolio, due_date, status, sponsor_id, created_at, hub_id)
  SELECT title, notes, assigned_to, 'sponsorship', due_date, status::text::task_status, sponsor_id, created_at, 'sponsor_task:' || id
  FROM sponsor_tasks ON CONFLICT (hub_id) DO NOTHING;

COMMIT;
