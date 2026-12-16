// routes/update.js  ---  UPDATE：質問の編集 / 解決状態の切り替え
var express = require("express");
var router = express.Router();
const prisma = require("../db");
const categories = require("../categories");

// GET /update?id=3 : 今の値を入れた状態でフォームを表示する
router.get("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const id = Number(req.query.id);
  if (!Number.isInteger(id) || id > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    const question = await prisma.question.findUnique({ where: { id: id } });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ編集できます" });
    }
    res.render("update", { error: null, question: question, categories: categories });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /update : フォームが送信されたあとの処理
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  // (1) どの質問か？ フォームの <input type="hidden" name="id"> で送られてくる
  const id = Number(req.body.id);
  // (2) 新しい値を受け取る
  const title = (req.body.title || "").trim();
  const body = (req.body.body || "").trim();
  const category = req.body.category || "";
  if (!Number.isInteger(id) || id > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // (3) 質問が存在するか、自分が投稿者かを確認する。
    //     （編集ボタンを隠すだけでは不十分。POST は誰でも直接送れてしまうため）
    const question = await prisma.question.findUnique({ where: { id: id } });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ編集できます" });
    }

    // (4) 新しい値をサーバー側でチェックする
    if (title === "" || title.length > 100 || body === "" || !categories.includes(category)) {
      question.title = title;
      question.body = body;
      question.category = category;
      return res.status(400).render("update", {
        error: "タイトル（100文字以内）・カテゴリ・本文をすべて入力してください",
        question: question,
        categories: categories,
      });
    }

    // (5) この id の質問（where）だけを、新しい値（data）で更新する
    await prisma.question.update({
      where: { id: id },
      data: {
        title: title,
        body: body,
        category: category,
        updated_at: new Date(), // 今の時刻
      },
    });

    // (6) 詳細ページに戻る（新しい値が表示される）
    res.redirect("/question?id=" + id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

// POST /update/status : 未解決 ⇔ 解決済み（投稿者だけ）
router.post("/status", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }
  const id = Number(req.body.id);
  if (!Number.isInteger(id) || id > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    const question = await prisma.question.findUnique({ where: { id: id } });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ変更できます" });
    }

    // !question.is_resolved : true → false、false → true（反対にする）
    await prisma.question.update({
      where: { id: id },
      data: { is_resolved: !question.is_resolved },
    });
    res.redirect("/question?id=" + id);
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
