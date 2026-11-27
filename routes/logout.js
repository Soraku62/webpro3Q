// routes/logout.js  ---  log out
var express = require("express");
var router = express.Router();

// POST /logout : throw away the session
router.post("/", function (req, res, next) {
  req.session.destroy(function () {
    res.redirect("/");
  });
});

module.exports = router;
