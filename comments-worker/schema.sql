-- Same tables the Worker creates on its first request; safe to run more than once.
CREATE TABLE IF NOT EXISTS users (num INTEGER PRIMARY KEY AUTOINCREMENT, token TEXT UNIQUE NOT NULL, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY AUTOINCREMENT, site TEXT NOT NULL, page TEXT NOT NULL, page_title TEXT, url TEXT, user_num INTEGER NOT NULL, mistake TEXT, answers TEXT, body TEXT, created TEXT NOT NULL, ip TEXT, status TEXT NOT NULL DEFAULT 'visible');
CREATE INDEX IF NOT EXISTS c_page ON comments (site, page, created);
CREATE INDEX IF NOT EXISTS c_created ON comments (created);
CREATE INDEX IF NOT EXISTS c_ip ON comments (ip, created);
CREATE INDEX IF NOT EXISTS c_user ON comments (user_num);
