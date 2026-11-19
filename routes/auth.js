// User registration, login and logout.
const express = require('express');
const bcrypt = require('bcryptjs');
const { pool } = require('../db');

const router = express.Router();

// Log the user in: create a fresh session (prevents session fixation) and remember the user.
function startSession(req, res, next, user) {
  req.session.regenerate((err) => {
    if (err) return next(err);
    req.session.user = { id: user.id, username: user.username };
    res.redirect('/');
  });
}

// GET /register : show the sign-up form
router.get('/register', (req, res) => {
  res.render('register', { error: null, username: '' });
});

// POST /register : create a new user
router.post('/register', async (req, res, next) => {
  const username = (req.body.username || '').trim();
  const password = req.body.password || '';

  if (username.length < 3 || username.length > 30) {
    return res.render('register', { error: 'ユーザー名は3〜30文字にしてください', username });
  }
  if (password.length < 8) {
    return res.render('register', { error: 'パスワードは8文字以上にしてください', username });
  }

  const exists = await pool.query('SELECT id FROM users WHERE username = $1', [username]);
  if (exists.rows.length > 0) {
    return res.render('register', { error: 'そのユーザー名は既に使われています', username });
  }

  // Hash the password. 10 = cost factor (bigger = slower = harder to brute-force).
  const passwordHash = await bcrypt.hash(password, 10);
  const result = await pool.query(
    'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username',
    [username, passwordHash]
  );
  startSession(req, res, next, result.rows[0]);
});

// GET /login : show the login form
router.get('/login', (req, res) => {
  res.render('login', { error: null, username: '' });
});

// POST /login : check username + password
router.post('/login', async (req, res, next) => {
  const username = (req.body.username || '').trim();
  const password = req.body.password || '';

  const result = await pool.query('SELECT * FROM users WHERE username = $1', [username]);
  const user = result.rows[0];

  // bcrypt.compare hashes the typed password and compares it with the stored hash.
  const ok = user && (await bcrypt.compare(password, user.password_hash));
  if (!ok) {
    return res.render('login', { error: 'ユーザー名またはパスワードが違います', username });
  }
  startSession(req, res, next, user);
});

// POST /logout : forget the session
router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.redirect('/');
  });
});

module.exports = router;
