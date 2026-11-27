// routes/notifications.js  ---  my notifications (read / unread)
var express = require("express");
var router = express.Router();
const { pool } = require("../db");

// GET /notifications : list, newest first
router.get("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  try {
    const result = await pool.query(
      "SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC",
      [req.session.user.id]
    );
    res.render("notifications", { notifications: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /notifications/toggle : read <-> unread
router.post("/toggle", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const id = Number(req.body.id);
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された通知は存在しません" });
  }
  try {
    // "AND user_id = $2" : you can only change YOUR notifications.
    const result = await pool.query(
      "UPDATE notifications SET is_read = NOT is_read WHERE id = $1 AND user_id = $2",
      [id, req.session.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).render("error", { message: "指定された通知は存在しません" });
    }
    res.redirect("/notifications");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /notifications/read-all : mark everything as read
router.post("/read-all", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  try {
    await pool.query("UPDATE notifications SET is_read = TRUE WHERE user_id = $1", [
      req.session.user.id,
    ]);
    res.redirect("/notifications");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
