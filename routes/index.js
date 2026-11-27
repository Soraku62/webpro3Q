// routes/index.js  ---  READ: question list + search
// GET /?keyword=...&category=...&status=all|open|resolved&sort=new|answers&mine=1
var express = require("express");
var router = express.Router();
const { pool } = require("../db");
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
  let mineUserId = null; // only used when "自分の質問" is checked
  if (req.query.mine === "1" && req.session.user) {
    mineUserId = req.session.user.id;
  }

  // ORDER BY can't use $1, so choose one of two fixed strings.
  let orderBy = "q.created_at DESC"; // newest first
  if (sort === "answers") {
    orderBy = "answer_count DESC, q.created_at DESC"; // most answers first
  }

  try {
    // Each condition is written as "(the value is empty) OR (the real condition)".
    // When the value is empty, that line is always true = no filtering.
    const result = await pool.query(
      `SELECT q.id, q.title, q.category, q.is_resolved, q.created_at, u.username,
              (SELECT COUNT(*) FROM answers a WHERE a.question_id = q.id) AS answer_count
         FROM questions q
         JOIN users u ON u.id = q.user_id
        WHERE ($1 = '' OR q.title ILIKE '%' || $1 || '%' OR q.body ILIKE '%' || $1 || '%')
          AND ($2 = '' OR q.category = $2)
          AND ($3 = 'all'
               OR ($3 = 'open' AND q.is_resolved = FALSE)
               OR ($3 = 'resolved' AND q.is_resolved = TRUE))
          AND ($4::int IS NULL OR q.user_id = $4)
        ORDER BY ` + orderBy,
      [keyword, category, status, mineUserId]
    );

    // true when the user searched / filtered with something
    const isFiltered = keyword !== "" || category !== "" || status !== "all" || mineUserId !== null;

    res.render("index", {
      questions: result.rows,
      categories: categories,
      keyword: keyword,
      category: category,
      status: status,
      sort: sort,
      mine: mineUserId !== null,
      isFiltered: isFiltered,
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
