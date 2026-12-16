// routes/notifications.js  ---  自分への通知（既読 / 未読）
var express = require("express");
var router = express.Router();
const prisma = require("../db");

// GET /notifications : 一覧を新しい順に表示する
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

// POST /notifications/toggle : 既読 ⇔ 未読
router.post("/toggle", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const id = Number(req.body.id);
  if (!Number.isInteger(id) || id > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された通知は存在しません" });
  }
  try {
    // "user_id: 自分" の条件で探すので、自分の通知しか見つからない（＝変更できない）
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

// POST /notifications/read-all : すべて既読にする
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
