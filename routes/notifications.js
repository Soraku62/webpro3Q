// routes/notifications.js  ---  my notifications (read / unread)
var express = require("express");
var router = express.Router();
const prisma = require("../db");

// GET /notifications : list, newest first
router.get("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  try {
    const notifications = await prisma.notification.findMany({
      where: { user_id: req.session.user.id },
      orderBy: { created_at: "desc" },
    });
    res.render("notifications", { notifications: notifications });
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
    // "user_id: me" : you can only find (and change) YOUR notifications.
    const notification = await prisma.notification.findFirst({
      where: { id: id, user_id: req.session.user.id },
    });
    if (notification === null) {
      return res.status(404).render("error", { message: "指定された通知は存在しません" });
    }
    await prisma.notification.update({
      where: { id: id },
      data: { is_read: !notification.is_read },
    });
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
    await prisma.notification.updateMany({
      where: { user_id: req.session.user.id },
      data: { is_read: true },
    });
    res.redirect("/notifications");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
