// Entry point: sets up Express and starts the server.
require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const { pool, initDb } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// --- Basic settings ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1); // needed behind Render's proxy for secure cookies

app.use(express.urlencoded({ extended: false })); // read <form> data into req.body
app.use(express.static(path.join(__dirname, 'public'))); // serve style.css

// --- Login sessions ---
// The session (who is logged in) is stored in PostgreSQL, so users stay
// logged in even after the server restarts.
app.use(
  session({
    store: new PgSession({ pool, createTableIfMissing: true }),
    secret: process.env.SESSION_SECRET || 'dev-secret-change-me',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      httpOnly: true, // JavaScript in the browser cannot read the cookie
      sameSite: 'lax', // blocks most cross-site form submissions
      secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    },
  })
);

// --- Values available in every EJS template ---
app.use(async (req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  res.locals.unreadCount = 0;
  res.locals.formatDate = (d) =>
    new Date(d).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });

  if (req.session.user) {
    const result = await pool.query(
      'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [req.session.user.id]
    );
    res.locals.unreadCount = result.rows[0].count;
  }
  next();
});

// --- Routes ---
app.use(require('./routes/auth'));
app.use(require('./routes/questions'));
app.use(require('./routes/notifications'));

// --- 404 and error pages ---
app.use((req, res) => {
  res.status(404).render('error', { message: 'ページが見つかりません' });
});
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).render('error', { message: 'サーバーでエラーが発生しました' });
});

// --- Start: create tables first, then listen ---
initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`Server running: http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
