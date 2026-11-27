-- Database tables. "IF NOT EXISTS" makes this safe to run on every server start.

-- Registered users. Only the bcrypt hash of the password is stored, never the password itself.
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      VARCHAR(30) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Questions. is_resolved = false means "unresolved" (default for new questions).
-- best_answer_id points to answers.id (no FK constraint to avoid a circular reference;
-- answers are only removed together with their question, so it cannot dangle).
CREATE TABLE IF NOT EXISTS questions (
  id             SERIAL PRIMARY KEY,
  user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title          VARCHAR(100) NOT NULL,
  body           TEXT NOT NULL,
  category       VARCHAR(30) NOT NULL DEFAULT 'その他',
  is_resolved    BOOLEAN NOT NULL DEFAULT FALSE,
  best_answer_id INTEGER,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- For databases created before "category" existed: add the column if it is missing.
-- (CREATE TABLE IF NOT EXISTS does nothing when the table already exists.)
ALTER TABLE questions ADD COLUMN IF NOT EXISTS category VARCHAR(30) NOT NULL DEFAULT 'その他';

-- Answers. Deleting a question deletes its answers too (ON DELETE CASCADE).
CREATE TABLE IF NOT EXISTS answers (
  id          SERIAL PRIMARY KEY,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- "Likes" on answers. The composite primary key means one user can like an answer only once.
CREATE TABLE IF NOT EXISTS likes (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  answer_id  INTEGER NOT NULL REFERENCES answers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, answer_id)
);

-- In-app notifications. user_id is the person who RECEIVES the notification.
CREATE TABLE IF NOT EXISTS notifications (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question_id INTEGER NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
