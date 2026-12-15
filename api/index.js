// Vercel の入口（講座 #22 と同じ）。
// Vercel はリクエストのたびにこのファイルを呼び出す。中身は app.js の Express アプリをそのまま渡すだけ。
// （ローカルでは今までどおり bin/www が app.listen() でサーバーを起動する）
const app = require("../app");
module.exports = app;
