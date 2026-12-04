// routes/logout.js  ---  ログアウト
var express = require("express");
var router = express.Router();

// POST /logout : セッションを破棄する
router.post("/", function (req, res, next) {
  req.session.destroy(function () {
    res.redirect("/");
  });
});

module.exports = router;
