const { json, method } = require("../lib/http");

module.exports = async function health(req, res) {
  if (!method(req, res, ["GET"])) return;
  json(res, 200, {
    database: Boolean(process.env.DATABASE_URL),
    admin_access_ready: Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 16),
    ai: Boolean(process.env.GEMINI_API_KEY),
    ai_ready: Boolean(process.env.DATABASE_URL && process.env.SESSION_SECRET && process.env.GEMINI_API_KEY),
    releaseRepository: process.env.GITHUB_RELEASES_REPO || "ABDOFLAW01/YT_A_TECH-Downloads",
    releaseToken: Boolean(process.env.GITHUB_TOKEN),
  });
};
