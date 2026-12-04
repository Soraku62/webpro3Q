// routes/delete.js  ---  DELETE: delete a question (and its answers)
var express = require("express");
var router = express.Router();
const prisma = require("../db");

// POST /delete : the delete button on the question page sends here
router.post("/", async (req, res) => {
  if (!req.session.user) {
    return res.redirect("/login");
  }

  // (1) WHICH question? The form sends it in <input type="hidden" name="id">.
  const id = Number(req.body.id);
  if (!Number.isInteger(id)) {
    return res.status(404).render("error", { message: "指定された質問は存在しません" });
  }

  try {
    // (2) Check that the question exists and that I am its author.
    const question = await prisma.question.findUnique({ where: { id: id } });
    if (question === null) {
      return res.status(404).render("error", { message: "指定された質問は存在しません" });
    }
    if (question.user_id !== req.session.user.id) {
      return res.status(403).render("error", { message: "自分の質問だけ削除できます" });
    }

    // (3) Delete the question with this id.
    //     Its answers are deleted automatically by the DB, because in prisma/schema.prisma
    //     Answer.question has "onDelete: Cascade".
    //     (Likes on those answers and notifications about this question go the same way.)
    await prisma.question.delete({ where: { id: id } });

    // (4) Back to the list.
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
