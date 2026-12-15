// Prisma の設定（講座 #18 と同じ）。"npx prisma ..." のコマンドを実行するときに使われる。
require("dotenv").config({ quiet: true });
const { defineConfig, env } = require("prisma/config");

module.exports = defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  engine: "classic",
  // ここに書いた接続先は schema.prisma の url を「上書き」する（npx prisma のコマンドはこちらを使う）。
  // テーブル作成（migrate）は中継役を通さず直接つなぐ必要があるので、NON_POOLING を指定している。
  datasource: {
    url: env("POSTGRES_URL_NON_POOLING"),
  },
});
