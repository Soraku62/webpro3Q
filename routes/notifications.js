// In-app notifications: list, mark read/unread, mark all read.
const express = require('express');
const { pool } = require('../db');
const { requireLogin, toId } = require('../middleware');

const router = express.Router();

// GET /notifications : my notifications, newest first
router.get('/notifications', requireLogin, async (req, res) => {
  const result = await pool.query(
    'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC',
    [req.session.user.id]
  );
  res.render('notifications', { notifications: result.rows });
});

// POST /notifications/read-all : mark everything as read
router.post('/notifications/read-all', requireLogin, async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [
    req.session.user.id,
  ]);
  res.redirect('/notifications');
});

// POST /notifications/:id/toggle : read <-> unread
// "AND user_id = $2" makes sure you can only change YOUR notifications.
router.post('/notifications/:id/toggle', requireLogin, async (req, res) => {
  const result = await pool.query(
    'UPDATE notifications SET is_read = NOT is_read WHERE id = $1 AND user_id = $2',
    [toId(req.params.id), req.session.user.id]
  );
  if (result.rowCount === 0) {
    return res.status(404).render('error', { message: '指定された通知は存在しません' });
  }
  res.redirect('/notifications');
});

module.exports = router;
