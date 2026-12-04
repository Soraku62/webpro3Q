// routes/question.js  ---  READ: question detail
// GET /question?id=3
var express = require("express");
var router = express.Router();
const prisma = require("../db");

router.get("/", async (req, res) => {
  const id = Number(req.query.id); // "3" (string) -> 3 (number)
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // The question + its author
    const question = await prisma.question.findUnique({
      where: { id: id },
      include: { user: true },
    });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }

    // Its answers (oldest first) + each answerer + each answer's likes
    const answers = await prisma.answer.findMany({
      where: { question_id: id },
      orderBy: { created_at: "asc" },
      include: { user: true, likes: true },
    });

    // For each answer: did *I* like it? (is my user_id in its likes?)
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
      isOwner: myId === question.user_id, // am I the author of this question?
      answerError: req.query.answerError === "1", // set by routes/answer.js when the answer was empty
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
