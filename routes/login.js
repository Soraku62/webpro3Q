// routes/login.js  ---  log in
var express = require("express");
var router = express.Router();
const bcrypt = require("bcryptjs");
const { pool } = require("../db");

// GET /login : show the form
router.get("/", function (req, res, next) {
  res.render("login", { error: null, username: "" });
});

// POST /login : check username + password
router.post("/", async (req, res) => {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";

  try {
    const result = await pool.query("SELECT * FROM users WHERE username = $1", [username]);

    // bcrypt.compare hashes the typed password the same way and compares it with the saved hash.
    let ok = false;
    if (result.rows.length > 0) {
      ok = await bcrypt.compare(password, result.rows[0].password_hash);
    }
    if (!ok) {
      return res.status(401).render("login", { error: "ユーザー名またはパスワードが違います", username: username });
    }

    // Remember who logged in (the course's req.session.xxx).
    req.session.user = { id: result.rows[0].id, username: result.rows[0].username };
    res.redirect("/");
  } catch (err) {
    console.error(err);
    res.status(500).send("サーバーエラー");
  }
});

module.exports = router;
