require("dotenv").config({ quiet: true }); // read .env
var createError = require("http-errors");
var express = require("express");
var path = require("path");
var cookieParser = require("cookie-parser");
var logger = require("morgan");
var session = require("express-session");
var pgSession = require("connect-pg-simple")(session);
var { pool } = require("./db");

var indexRouter = require("./routes/index"); //          Read (list + search)
var questionRouter = require("./routes/question"); //    Read (detail)
var createRouter = require("./routes/create"); //        Create
var updateRouter = require("./routes/update"); //        Update (+ resolved status)
var deleteRouter = require("./routes/delete"); //        Delete
var answerRouter = require("./routes/answer"); //        answers, likes, best answer
var registerRouter = require("./routes/register");
var loginRouter = require("./routes/login");
var logoutRouter = require("./routes/logout");
var notificationsRouter = require("./routes/notifications");

var app = express();

// view engine setup
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.set("trust proxy", 1); // needed on Render (it sits behind a proxy)

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// Session (same as the course, plus "store": sessions are saved in PostgreSQL
// so logged-in users stay logged in even after the server restarts)
var session_opt = {
  store: new pgSession({ pool: pool, createTableIfMissing: true }),
  secret: process.env.SESSION_SECRET || "your-secret-key",
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    httpOnly: true, // JavaScript in the browser cannot read the cookie
    sameSite: "lax", // blocks most form submissions from other sites
    secure: process.env.NODE_ENV === "production", // HTTPS only on Render
  },
};
app.use(session(session_opt));

// Values that every page (the header) needs.
// res.locals.xxx can be used as <%= xxx %> in any EJS file.
app.use(async function (req, res, next) {
  res.locals.currentUser = req.session.user; // undefined if not logged in
  res.locals.unreadCount = 0;
  res.locals.formatDate = function (d) {
    return new Date(d).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
  };
  try {
    if (req.session.user) {
      const result = await pool.query(
        "SELECT COUNT(*) AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE",
        [req.session.user.id]
      );
      res.locals.unreadCount = Number(result.rows[0].count);
    }
    next();
  } catch (err) {
    next(err);
  }
});

app.use("/", indexRouter);
app.use("/question", questionRouter);
app.use("/create", createRouter);
app.use("/update", updateRouter);
app.use("/delete", deleteRouter);
app.use("/answer", answerRouter);
app.use("/register", registerRouter);
app.use("/login", loginRouter);
app.use("/logout", logoutRouter);
app.use("/notifications", notificationsRouter);

// catch 404 and forward to error handler
app.use(function (req, res, next) {
  next(createError(404, "ページが見つかりません"));
});

// error handler
app.use(function (err, req, res, next) {
  if (!err.status) {
    console.error(err); // print details only for real server errors (500)
  }
  res.status(err.status || 500);
  res.render("error", { message: err.status ? err.message : "サーバーエラーが発生しました" });
});

module.exports = app;
