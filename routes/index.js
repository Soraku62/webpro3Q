// routes/index.js  ---  READ：質問一覧と検索
// 呼ばれるURLの例: GET /?keyword=...&category=...&status=all|open|resolved&sort=new|answers&mine=1
var express = require("express");
var router = express.Router();
const prisma = require("../db");
const categories = require("../categories");

router.get("/", async (req, res) => {
  // 検索条件は URL（?keyword=...）から受け取る → req.query
  const keyword = (req.query.keyword || "").trim();
  const category = req.query.category || "";
  let status = req.query.status || "all";
  if (status !== "open" && status !== "resolved") {
    status = "all";
  }
  const sort = req.query.sort || "new";
  const mine = req.query.mine === "1" && req.session.user !== undefined;

  // 検索条件（where）を1つずつ組み立てる。空のオブジェクトなら条件なし = 全件
  const where = {};
  if (keyword !== "") {
    // タイトル または 本文 にキーワードを含む（mode: "insensitive" = 大文字・小文字を区別しない）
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

  // 並び順：新しい順、または回答が多い順
  let orderBy = [{ created_at: "desc" }];
  if (sort === "answers") {
    orderBy = [{ answers: { _count: "desc" } }, { created_at: "desc" }];
  }

  try {
    const questions = await prisma.question.findMany({
      where: where,
      orderBy: orderBy,
      include: {
        user: true, // 投稿者（questions[i].user.username で使える）
        _count: { select: { answers: true } }, // 回答の数（questions[i]._count.answers で使える）
      },
    });

    // 何かの条件で検索・絞り込みしたときは true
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
