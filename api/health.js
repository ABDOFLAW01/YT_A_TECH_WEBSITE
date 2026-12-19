const { json, method } = require("../lib/http");
const { releaseRepository } = require("../lib/releases");

module.exports = async function health(req, res) {
  if (!method(req, res, ["GET"])) return;
  const repository = releaseRepository();
  const releaseToken = Boolean(process.env.GITHUB_TOKEN);
  json(res, 200, {
    database: Boolean(process.env.DATABASE_URL),
    ai: Boolean(process.env.GEMINI_API_KEY),
    ai_ready: Boolean(process.env.DATABASE_URL && process.env.SESSION_SECRET && process.env.GEMINI_API_KEY),
    releaseRepository: repository,
    releaseToken,
    releaseConfigured: Boolean(repository && releaseToken),
  });
};
