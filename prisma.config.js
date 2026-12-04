// Prisma CLI settings (same as the course, #18). Used by "npx prisma ..." commands.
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
