ALTER TABLE reader_accounts ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE reader_accounts ADD COLUMN IF NOT EXISTS last_reminder_day date;
