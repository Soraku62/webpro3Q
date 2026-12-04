// Prisma Client: the object every router uses to talk to the database.
//   const prisma = require("../db");
// In the course each router did `new PrismaClient()`. Here it is created once and shared,
// so the app keeps a single connection pool instead of one per file.
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

module.exports = prisma;
