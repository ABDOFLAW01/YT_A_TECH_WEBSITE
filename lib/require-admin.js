const { safeEqual } = require("./security");
const { json } = require("./http");

function challenge(res) {
  res.setHeader("WWW-Authenticate", 'Basic realm="YT_A_TECH Admin", charset="UTF-8"');
  json(res, 401, { message: "Administrator access is required." });
}

function decodeCredentials(header) {
  const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(String(header || ""));
  if (!match) return null;
  const decoded = Buffer.from(match[1], "base64").toString("utf8");
  if (Buffer.from(decoded, "utf8").toString("base64") !== match[1]) return null;
  const separator = decoded.indexOf(":");
  if (separator < 1) return null;
  return { email: decoded.slice(0, separator), password: decoded.slice(separator + 1) };
}

async function requireAdmin(req, res) {
  const expectedEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const expectedPassword = process.env.ADMIN_PASSWORD || "";
  if (!expectedEmail || expectedPassword.length < 16) {
    json(res, 503, { code: "admin_access_not_configured", message: "حماية لوحة الإدارة غير مهيأة على الخادم." });
    return null;
  }

  const supplied = decodeCredentials(req.headers?.authorization);
  const emailMatches = safeEqual(supplied?.email?.trim().toLowerCase(), expectedEmail);
  const passwordMatches = safeEqual(supplied?.password, expectedPassword);
  if (!emailMatches || !passwordMatches) {
    challenge(res);
    return null;
  }
  return { email: expectedEmail };
}

module.exports = { requireAdmin };
