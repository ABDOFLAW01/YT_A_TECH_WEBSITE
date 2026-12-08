const fs = require("node:fs");
const path = require("node:path");
const { method } = require("../../lib/http");
const { requireAdmin } = require("../../lib/require-admin");

module.exports = async function adminPage(req, res) {
  if (!method(req, res, ["GET"])) return;
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const page = fs.readFileSync(path.join(process.cwd(), "admin.html"), "utf8");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(200).send(page);
  } catch (error) {
    console.error("Admin page could not be loaded:", error.message);
    return res.status(500).send("تعذر تحميل لوحة الإدارة.");
  }
};
