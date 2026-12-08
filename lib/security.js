const crypto = require("node:crypto");

function clientIpHash(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = String(forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return crypto.createHmac("sha256", process.env.IP_HASH_SECRET).update(ip).digest("hex");
}

module.exports = {
  clientIpHash,
};
