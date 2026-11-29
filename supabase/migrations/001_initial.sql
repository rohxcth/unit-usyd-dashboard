-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==================== ENUMS ====================

CREATE TYPE user_role AS ENUM (
  'president',
  'vp_operations',
  'vp_externals',
  'vp_internals',
  'secretary',
  'treasurer',
  'marketing_director',
  'sponsorship_director',
  'events_director',
  'publications_director',
  'subcommittee'
);

CREATE TYPE portfolio AS ENUM (
  'marketing',
  'sponsorship',
  'events',
  'publications',
  'core'
);

CREATE TYPE task_status AS ENUM (
  'not_started',
  'in_progress',
  'completed'
);

CREATE TYPE user_status AS ENUM (
  'pending',
  'active',
  'inactive'
);

CREATE TYPE template_bucket AS ENUM (
  'semester_week2',
  'weeks_7_prior',
  'weeks_4_prior',
  'days_10_prior',
  'week_1_prior',
  'day_1_prior',
  'day_of',
  'day_1_post',
  'days_5_post',
  'days_7_post'
);

-- ==================== TABLES ====================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT UNIQUE NOT NULL,
  avatar_url TEXT,
  role user_role,
  portfolio portfolio,
  status user_status DEFAULT 'pending',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  event_date DATE NOT NULL,
  event_time TIME,
  location TEXT,
  description TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  notes TEXT,
  assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
  assigned_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  portfolio portfolio NOT NULL,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  due_date DATE,
  status task_status DEFAULT 'not_started',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE event_template_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  bucket template_bucket NOT NULL,
  offset_days INTEGER NOT NULL,
  portfolio portfolio NOT NULL,
  action_item TEXT NOT NULL,
  action_details TEXT,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE event_tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  template_task_id UUID REFERENCES event_template_tasks(id) ON DELETE SET NULL,
  portfolio portfolio NOT NULL,
  action_item TEXT NOT NULL,
  action_details TEXT,
  deadline DATE,
  assigned_to UUID REFERENCES profiles(id) ON DELETE SET NULL,
  status task_status DEFAULT 'not_started',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE meetings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  meeting_date DATE NOT NULL,
  meeting_time TIME,
  location TEXT,
  agenda TEXT,
  notes TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE meeting_attendees (
  meeting_id UUID REFERENCES meetings(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  rsvp TEXT CHECK (rsvp IN ('yes', 'no', 'maybe', 'pending')) DEFAULT 'pending',
  PRIMARY KEY (meeting_id, user_id)
);

CREATE TABLE calendar_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  event_date DATE NOT NULL,
  event_time TIME,
  kind TEXT CHECK (kind IN ('key', 'usyd', 'national', 'meeting')) DEFAULT 'key',
  description TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  google_event_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE approval_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  status TEXT CHECK (status IN ('pending', 'approved', 'rejected')) DEFAULT 'pending',
  reviewed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT,
  read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE google_calendar_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  access_token TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expiry_date BIGINT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==================== INDEXES ====================

CREATE INDEX idx_tasks_assigned_to ON tasks(assigned_to);
CREATE INDEX idx_tasks_portfolio ON tasks(portfolio);
CREATE INDEX idx_tasks_event_id ON tasks(event_id);
CREATE INDEX idx_event_tasks_event_id ON event_tasks(event_id);
CREATE INDEX idx_event_tasks_assigned_to ON event_tasks(assigned_to);
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_read ON notifications(read);

-- ==================== TRIGGERS ====================

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER tasks_updated_at BEFORE UPDATE ON tasks FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER events_updated_at BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER event_tasks_updated_at BEFORE UPDATE ON event_tasks FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER meetings_updated_at BEFORE UPDATE ON meetings FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Auto-create profile on sign-up
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, email, full_name, avatar_url, status)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url',
    'pending'
  );
  INSERT INTO approval_requests (user_id) VALUES (NEW.id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ==================== ROW LEVEL SECURITY ====================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_template_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE meeting_attendees ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE google_calendar_tokens ENABLE ROW LEVEL SECURITY;

-- Helper functions for RLS
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION get_my_status()
RETURNS user_status AS $$
  SELECT status FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION get_my_portfolio()
RETURNS portfolio AS $$
  SELECT portfolio FROM profiles WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION is_core()
RETURNS BOOLEAN AS $$
  SELECT get_my_role() IN ('president','vp_operations','vp_externals','vp_internals','secretary','treasurer')
  AND get_my_status() = 'active';
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION is_active()
RETURNS BOOLEAN AS $$
  SELECT get_my_status() = 'active';
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION can_assign_tasks()
RETURNS BOOLEAN AS $$
  SELECT get_my_role() IN (
    'president','vp_operations','vp_externals','vp_internals','secretary','treasurer',
    'marketing_director','sponsorship_director','events_director','publications_director'
  ) AND get_my_status() = 'active';
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Profiles policies
CREATE POLICY "Active users can read profiles" ON profiles
  FOR SELECT USING (is_active() OR id = auth.uid());

CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (id = auth.uid());

CREATE POLICY "Core can update any profile" ON profiles
  FOR UPDATE USING (is_core());

CREATE POLICY "Service role full access to profiles" ON profiles
  FOR ALL USING (auth.role() = 'service_role');

-- Tasks policies
CREATE POLICY "Core sees all tasks" ON tasks
  FOR SELECT USING (is_core());

CREATE POLICY "Directors see portfolio tasks" ON tasks
  FOR SELECT USING (
    is_active()
    AND get_my_role() IN ('marketing_director','sponsorship_director','events_director','publications_director')
    AND portfolio = get_my_portfolio()
  );

CREATE POLICY "Subcom sees own tasks" ON tasks
  FOR SELECT USING (
    is_active()
    AND assigned_to = auth.uid()
  );

CREATE POLICY "Assigners can create tasks" ON tasks
  FOR INSERT WITH CHECK (can_assign_tasks());

CREATE POLICY "Assigners can update tasks" ON tasks
  FOR UPDATE USING (can_assign_tasks() OR assigned_to = auth.uid());

CREATE POLICY "Core can delete tasks" ON tasks
  FOR DELETE USING (is_core());

CREATE POLICY "Service role full access to tasks" ON tasks
  FOR ALL USING (auth.role() = 'service_role');

-- Events policies
CREATE POLICY "Active users can read events" ON events
  FOR SELECT USING (is_active());

CREATE POLICY "Directors and core can create events" ON events
  FOR INSERT WITH CHECK (can_assign_tasks());

CREATE POLICY "Directors and core can update events" ON events
  FOR UPDATE USING (can_assign_tasks());

CREATE POLICY "Core can delete events" ON events
  FOR DELETE USING (is_core());

CREATE POLICY "Service role full access to events" ON events
  FOR ALL USING (auth.role() = 'service_role');

-- Event template tasks policies
CREATE POLICY "Active users can read templates" ON event_template_tasks
  FOR SELECT USING (is_active());

CREATE POLICY "Directors and core can manage templates" ON event_template_tasks
  FOR ALL USING (can_assign_tasks());

CREATE POLICY "Service role full access to templates" ON event_template_tasks
  FOR ALL USING (auth.role() = 'service_role');

-- Event tasks policies
CREATE POLICY "Active users can read event tasks" ON event_tasks
  FOR SELECT USING (is_active());

CREATE POLICY "Directors and core can manage event tasks" ON event_tasks
  FOR INSERT WITH CHECK (can_assign_tasks());

CREATE POLICY "Directors/core/assignee can update event tasks" ON event_tasks
  FOR UPDATE USING (can_assign_tasks() OR assigned_to = auth.uid());

CREATE POLICY "Core can delete event tasks" ON event_tasks
  FOR DELETE USING (is_core());

CREATE POLICY "Service role full access to event tasks" ON event_tasks
  FOR ALL USING (auth.role() = 'service_role');

-- Meetings policies
CREATE POLICY "Active users can read meetings" ON meetings
  FOR SELECT USING (is_active());

CREATE POLICY "Active users can create meetings" ON meetings
  FOR INSERT WITH CHECK (is_active());

CREATE POLICY "Creator or core can update meetings" ON meetings
  FOR UPDATE USING (created_by = auth.uid() OR is_core());

CREATE POLICY "Core can delete meetings" ON meetings
  FOR DELETE USING (is_core());

-- Meeting attendees policies
CREATE POLICY "Active users can read attendees" ON meeting_attendees
  FOR SELECT USING (is_active());

CREATE POLICY "Active users can manage own attendance" ON meeting_attendees
  FOR ALL USING (user_id = auth.uid() OR is_core());

-- Calendar events policies
CREATE POLICY "Active users can read calendar" ON calendar_events
  FOR SELECT USING (is_active());

CREATE POLICY "Active users can create calendar events" ON calendar_events
  FOR INSERT WITH CHECK (is_active());

CREATE POLICY "Creator or core can update calendar events" ON calendar_events
  FOR UPDATE USING (created_by = auth.uid() OR is_core());

CREATE POLICY "Core can delete calendar events" ON calendar_events
  FOR DELETE USING (is_core());

-- Approval requests policies
CREATE POLICY "Core can read all approval requests" ON approval_requests
  FOR SELECT USING (is_core() OR user_id = auth.uid());

CREATE POLICY "Core can update approval requests" ON approval_requests
  FOR UPDATE USING (is_core());

CREATE POLICY "Service role full access to approvals" ON approval_requests
  FOR ALL USING (auth.role() = 'service_role');

-- Notifications policies
CREATE POLICY "Users can read own notifications" ON notifications
  FOR SELECT USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications" ON notifications
  FOR UPDATE USING (user_id = auth.uid());

CREATE POLICY "Service role full access to notifications" ON notifications
  FOR ALL USING (auth.role() = 'service_role');

-- Google calendar tokens (service role only)
CREATE POLICY "Service role full access to tokens" ON google_calendar_tokens
  FOR ALL USING (auth.role() = 'service_role');

CREATE POLICY "Core can read tokens" ON google_calendar_tokens
  FOR SELECT USING (is_core());

-- ==================== SEED: EVENT TEMPLATE TASKS ====================

INSERT INTO event_template_tasks (bucket, offset_days, portfolio, action_item, action_details, order_index) VALUES
-- By Week 2 of Semester
('semester_week2', -60, 'events', 'Create event Facebook group', 'Set up a Facebook group for the event for internal coordination', 1),
('semester_week2', -60, 'events', 'Create event group chat', 'Set up a WhatsApp/Messenger group chat for all involved members', 2),
('semester_week2', -60, 'sponsorship', 'Send Presenters UFT reply and ask to confirm the following 1 week prior items', 'Names of attendees, Confirm if they would like to submit any applications to our presentation stack (if applicable)', 3),

-- 7 Weeks Prior
('weeks_7_prior', -49, 'events', 'Confirm meal', 'Confirm food arrangements for the event', 1),
('weeks_7_prior', -49, 'marketing', 'Create sharing roster', 'Spreadsheet excel from 14 days prior event to 3 days after event. Facebook, Instagram post and story', 2),
('weeks_7_prior', -49, 'events', 'Registration link countdown creation', 'Create event countdown for 2 weeks prior to registration close', 3),
('weeks_7_prior', -49, 'sponsorship', 'Sponsor modal', 'Prepare sponsor details for the event', 4),
('weeks_7_prior', -49, 'events', 'Team meeting', 'Schedule and run event planning team meeting', 5),

-- 4 Weeks Prior
('weeks_4_prior', -28, 'events', 'Create logo form', 'Create a Google Form for firm logo submissions for the event program', 1),
('weeks_4_prior', -28, 'marketing', 'Design logo poster', 'Design event logo/poster incorporating sponsor logos', 2),
('weeks_4_prior', -28, 'marketing', 'Design event poster', 'Design main promotional poster for the event', 3),
('weeks_4_prior', -28, 'marketing', 'Design event countdown', 'Create countdown graphics for social media', 4),
('weeks_4_prior', -28, 'publications', 'Create event flyer description', 'Write event description copy for all promotional materials', 5),

-- 1.5 Weeks Prior (10 days)
('days_10_prior', -10, 'publications', 'Finalise event description', 'Finalise and approve event description for all channels', 1),

-- 1 Week Prior
('week_1_prior', -7, 'events', 'Submit event to USYD Business School', 'Submit event details to Business School for listing and promotion', 1),
('week_1_prior', -7, 'events', 'Submit event to UNIT website', 'Login to UNIT → Manage → Marketing Events → Create New Event', 2),
('week_1_prior', -7, 'marketing', 'Facebook launch', 'Post event on UNIT Facebook page (check sharing appears as Facebook)', 3),
('week_1_prior', -7, 'marketing', 'Instagram launch', 'Post launch on USYD UNIT Instagram feed and story (May UNIT story)', 4),
('week_1_prior', -7, 'marketing', 'Launch Instagram story part one', 'Part 1 of Instagram story series for event launch', 5),
('week_1_prior', -7, 'marketing', 'Launch registration link countdown', 'Post registration countdown via UNIT Instagram story and feed', 6),
('week_1_prior', -7, 'marketing', 'Launch registration link', 'Share registration link across all platforms', 7),
('week_1_prior', -7, 'events', 'Check structural Q&A questions to sponsors', 'Send confirmed Q&A questions to sponsors for preparation', 8),
('week_1_prior', -7, 'events', 'Invite friends', 'Personally invite relevant friends/contacts to the event', 9),

-- 1 Day Prior
('day_1_prior', -1, 'events', 'Email all attendees event information', 'TEMPLATE: Send confirmed event details including time, location, dress code', 1),
('day_1_prior', -1, 'events', 'Email attendees about collection tokens', 'Send token/entry collection information to registered attendees', 2),
('day_1_prior', -1, 'marketing', 'Launch reminder post', 'Post reminder on Facebook and Instagram (story + feed)', 3),
('day_1_prior', -1, 'marketing', 'Instagram reminder 1 day', 'Instagram - post on feed and share story (day UNIT series)', 4),
('day_1_prior', -1, 'marketing', 'Launch registration link countdown', 'Final registration countdown post', 5),
('day_1_prior', -1, 'marketing', 'Launch registration link', 'Final call registration link share', 6),
('day_1_prior', -1, 'marketing', 'Launch registration link to other societies', 'Share event to other societies to increase reach and send out link to societies to share story', 7),

-- Day of Event
('day_of', 0, 'events', 'Post of event at Business School', 'Post event setup/arrival photos at Business School venue', 1),
('day_of', 0, 'marketing', 'Instagram reminder 2', 'Instagram - post on feed and share story (day UNIT series)', 2),
('day_of', 0, 'marketing', 'Launch Instagram story part two', 'Part 2 of Instagram story series on day of event', 3),
('day_of', 0, 'events', 'Take photos of event', 'Document the event with photos for future social media and archives', 4),
('day_of', 0, 'events', 'Gift for firm rep', 'Prepare and present gift to firm/sponsor representatives', 5),

-- 1 Day Post
('day_1_post', 1, 'events', 'Post thank you message in Facebook Group', 'Post personalised thank you in the event Facebook group', 1),
('day_1_post', 1, 'marketing', 'Upload photos', 'Upload and tag event photos to UNIT Facebook and Instagram', 2),
('day_1_post', 1, 'events', 'Create event feedback form', 'Create and send Google Form feedback survey to all attendees', 3),
('day_1_post', 1, 'events', 'Give gifts for reps', 'Distribute any remaining gifts or follow-up gift for firm reps', 4),
('day_1_post', 1, 'sponsorship', 'Email sponsors', 'Send thank you email to all sponsors with attendance numbers and highlights', 5),

-- 5 Days Post
('days_5_post', 5, 'events', 'Email all attendees', 'Follow up with all attendees: thank you, resources, next event details', 1),
('days_5_post', 5, 'events', 'Email feedback from reps', 'Send feedback form/request to firm representatives', 2),
('days_5_post', 5, 'publications', 'Create folder for firm''s logo on team drive', 'Create a team folder for each firm''s logos to send to sponsors', 3),

-- 7 Days Post
('days_7_post', 7, 'events', 'Send photos to sponsors', 'Create folders for each sponsor firm and send photos with both UNIT and firm''s logo; Include photos taken at event; Photos to be sent to Sponsorship Directors and send to sponsors', 1),
('days_7_post', 7, 'events', 'Send event recap post description', 'Create recap post copy for social media highlighting event success', 2);
