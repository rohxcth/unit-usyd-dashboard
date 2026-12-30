-- Groups events for colour coding: subcommittee recruiting, social or professional.
ALTER TABLE events ADD COLUMN category TEXT CHECK (category IN ('recruiting','social','professional'));
