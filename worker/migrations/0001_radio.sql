CREATE TABLE IF NOT EXISTS radio_usage (day INTEGER NOT NULL, hour INTEGER NOT NULL, visitor TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS radio_daily ON radio_usage(day);
CREATE INDEX IF NOT EXISTS radio_hourly ON radio_usage(hour,visitor);
CREATE TRIGGER IF NOT EXISTS radio_cleanup AFTER INSERT ON radio_usage
BEGIN
  DELETE FROM radio_usage WHERE day < NEW.day;
END;
