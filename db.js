// Prisma Client：すべてのルーターがDBを操作するときに使うオブジェクト。
//   使い方: const prisma = require("../db");
// 講座では各ルーターで `new PrismaClient()` していたが、ここでは1回だけ作って共有している。
// ファイルごとに作ると、DBへの接続がファイルの数だけできてしまうため。
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

module.exports = prisma;
