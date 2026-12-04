// Prisma の設定（講座 #18 と同じ）。"npx prisma ..." のコマンドを実行するときに使われる。
require("dotenv").config({ quiet: true });
const { defineConfig, env } = require("prisma/config");

module.exports = defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  engine: "classic",
  datasource: {
    url: env("DATABASE_URL"),
  },
});
