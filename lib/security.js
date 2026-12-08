const crypto = require("node:crypto");

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ""));
  const b = Buffer.from(String(right || ""));
  return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
}

function clientIpHash(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = String(forwarded || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
  return crypto.createHmac("sha256", process.env.SESSION_SECRET).update(ip).digest("hex");
}

module.exports = {
  clientIpHash,
  safeEqual,
};
