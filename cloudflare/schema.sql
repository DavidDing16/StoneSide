CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY,
  received_at TEXT NOT NULL DEFAULT (datetime('now','+8 hours')),
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  contact TEXT NOT NULL DEFAULT '',
  version TEXT NOT NULL,
  request_id TEXT NOT NULL UNIQUE
);
CREATE INDEX IF NOT EXISTS feedback_time ON feedback(received_at);

CREATE TABLE IF NOT EXISTS daily_usage (
  day TEXT NOT NULL,
  site TEXT NOT NULL,
  opens INTEGER NOT NULL,
  games INTEGER NOT NULL,
  visible_ms INTEGER NOT NULL,
  playing_ms INTEGER NOT NULL,
  PRIMARY KEY (day,site)
) WITHOUT ROWID;

CREATE VIEW IF NOT EXISTS daily_summary AS
SELECT day AS 日期, SUM(opens) AS 打开次数, SUM(games) AS 开局数,
       ROUND(SUM(visible_ms)/60000.0,1) AS 前台分钟,
       ROUND(SUM(playing_ms)/60000.0,1) AS 对弈分钟,
       ROUND(SUM(visible_ms)/60000.0/NULLIF(SUM(opens),0),1) AS 每次打开平均前台分钟
FROM daily_usage GROUP BY day ORDER BY day DESC;

CREATE TABLE IF NOT EXISTS notifier (digest TEXT PRIMARY KEY NOT NULL);
