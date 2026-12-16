require("dotenv").config({ quiet: true }); // .env を読み込む
var createError = require("http-errors");
var express = require("express");
var path = require("path");
var cookieParser = require("cookie-parser");
var logger = require("morgan");
var session = require("express-session");
var pgSession = require("connect-pg-simple")(session);
var prisma = require("./db");

var indexRouter = require("./routes/index"); //          Read（一覧・検索）
var questionRouter = require("./routes/question"); //    Read（詳細）
var createRouter = require("./routes/create"); //        Create（投稿）
var updateRouter = require("./routes/update"); //        Update（編集・解決状態の切り替え）
var deleteRouter = require("./routes/delete"); //        Delete（削除）
var answerRouter = require("./routes/answer"); //        回答・いいね・ベストアンサー
var registerRouter = require("./routes/register");
var loginRouter = require("./routes/login");
var logoutRouter = require("./routes/logout");
var notificationsRouter = require("./routes/notifications");

var app = express();

// テンプレートエンジン（EJS）の設定
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");
app.set("trust proxy", 1); // Vercel で必要（Vercel はプロキシ＝中継サーバーの後ろで動くため）

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

// セッション（講座と同じ。加えて "store" でセッションを PostgreSQL に保存している）
// 保存先は prisma/schema.prisma の session テーブル。
// これにより、サーバーを再起動してもログイン状態が消えない
var session_opt = {
  store: new pgSession({ conString: process.env.DATABASE_URL }),
  secret: process.env.SESSION_SECRET || "your-secret-key",
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7日間
    httpOnly: true, // ブラウザの JavaScript から Cookie を読めないようにする
    sameSite: "lax", // 他のサイトから勝手にフォームを送らせる攻撃をほぼ防ぐ
    secure: process.env.NODE_ENV === "production", // Vercel（本番）では HTTPS のときだけ Cookie を送る
  },
};
app.use(session(session_opt));

// すべてのページ（ヘッダー）で使う値を用意する。
// res.locals.xxx に入れた値は、どの EJS ファイルでも <%= xxx %> として使える。
app.use(async function (req, res, next) {
  res.locals.currentUser = req.session.user; // ログインしていなければ undefined（空）
  res.locals.unreadCount = 0;
  res.locals.formatDate = function (d) {
    return new Date(d).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });
  };
  try {
    if (req.session.user) {
      // count = 条件に合う行の数を数える
      res.locals.unreadCount = await prisma.notification.count({
        where: { user_id: req.session.user.id, is_read: false },
      });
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

// どのルーターも担当しなかったURLは 404 にして、下のエラー処理に回す
app.use(function (req, res, next) {
  next(createError(404, "ページが見つかりません"));
});

// エラー処理
app.use(function (err, req, res, next) {
  if (!err.status) {
    console.error(err); // 本当のサーバーエラー（500）のときだけ詳細をターミナルに出す
  }
  res.status(err.status || 500);
  res.render("error", { message: err.status ? err.message : "サーバーエラーが発生しました" });
});

module.exports = app;
