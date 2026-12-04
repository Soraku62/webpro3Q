// routes/index.js  ---  READ: question list + search
// GET /?keyword=...&category=...&status=all|open|resolved&sort=new|answers&mine=1
var express = require("express");
var router = express.Router();
const prisma = require("../db");
const categories = require("../categories");

router.get("/", async (req, res) => {
  // Search conditions come from the URL (?keyword=...) -> req.query
  const keyword = (req.query.keyword || "").trim();
  const category = req.query.category || "";
  let status = req.query.status || "all";
  if (status !== "open" && status !== "resolved") {
    status = "all";
  }
  const sort = req.query.sort || "new";
  const mine = req.query.mine === "1" && req.session.user !== undefined;

  // Build the search conditions (where) one by one. Empty object = no conditions = all questions.
  const where = {};
  if (keyword !== "") {
    // title OR body contains the keyword (mode: "insensitive" = ignore upper/lower case)
    where.OR = [
      { title: { contains: keyword, mode: "insensitive" } },
      { body: { contains: keyword, mode: "insensitive" } },
    ];
  }
  if (category !== "") {
    where.category = category;
  }
  if (status === "open") {
    where.is_resolved = false;
  }
  if (status === "resolved") {
    where.is_resolved = true;
  }
  if (mine) {
    where.user_id = req.session.user.id;
  }

  // Order: newest first, or most answers first.
  let orderBy = [{ created_at: "desc" }];
  if (sort === "answers") {
    orderBy = [{ answers: { _count: "desc" } }, { created_at: "desc" }];
  }

  try {
    const questions = await prisma.question.findMany({
      where: where,
      orderBy: orderBy,
      include: {
        user: true, // the author (questions[i].user.username)
        _count: { select: { answers: true } }, // number of answers (questions[i]._count.answers)
      },
    });

    // true when the user searched / filtered with something
    const isFiltered = keyword !== "" || category !== "" || status !== "all" || mine;

    res.render("index", {
      questions: questions,
      categories: categories,
      keyword: keyword,
      category: category,
      status: status,
      sort: sort,
      mine: mine,
      isFiltered: isFiltered,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
