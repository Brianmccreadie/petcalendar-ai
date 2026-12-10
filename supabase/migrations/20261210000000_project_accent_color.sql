-- The colour the customer picked for the dates page (month name, weekend dates).
-- Empty means the theme's own colour. Safe to run more than once.
ALTER TABLE projects ADD COLUMN IF NOT EXISTS accent_color TEXT;
