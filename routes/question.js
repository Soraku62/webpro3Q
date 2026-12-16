// routes/question.js  ---  READ：質問の詳細
// 呼ばれるURLの例: GET /question?id=3
var express = require("express");
var router = express.Router();
const prisma = require("../db");

router.get("/", async (req, res) => {
  const id = Number(req.query.id); // "3"（文字列）→ 3（数値）
  if (!Number.isInteger(id) || id > 2147483647) { // 数値でない、または Int 型の上限を超えている
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // 質問と、その投稿者
    const question = await prisma.question.findUnique({
      where: { id: id },
      include: { user: true },
    });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }

    // その質問の回答（古い順）と、それぞれの回答者・いいね
    const answers = await prisma.answer.findMany({
      where: { question_id: id },
      orderBy: { created_at: "asc" },
      include: { user: true, likes: true },
    });

    // 回答ごとに「自分がいいねしたか」を調べる（いいねの中に自分の user_id があるか）
    let myId = null;
    if (req.session.user) {
      myId = req.session.user.id;
    }
    for (let i = 0; i < answers.length; i++) {
      answers[i].liked = false;
      for (let j = 0; j < answers[i].likes.length; j++) {
        if (answers[i].likes[j].user_id === myId) {
          answers[i].liked = true;
        }
      }
    }

    res.render("question", {
      question: question,
      answers: answers,
      isOwner: myId === question.user_id, // 自分がこの質問の投稿者か？
      answerError: req.query.answerError === "1", // 回答が空だったとき、routes/answer.js が URL に付けてくる
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
