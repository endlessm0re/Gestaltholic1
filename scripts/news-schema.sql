-- Optional standalone addition. Does not change the booking schema marker.
CREATE TABLE IF NOT EXISTS practice_news (
 id TEXT PRIMARY KEY, day TEXT NOT NULL, category TEXT NOT NULL,
 translations TEXT NOT NULL, photo INTEGER NOT NULL CHECK(photo IN (0,1))
);
