const { database } = require("../../lib/db");
const { json, method } = require("../../lib/http");
const { requireAdmin } = require("../../lib/require-admin");
const { fetchReleases } = require("../../lib/releases");

module.exports = async function summary(req, res) {
  if (!method(req, res, ["GET"])) return;
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const sql = database();
    const [users, downloads, recent] = await Promise.all([
      sql`SELECT COUNT(*)::int AS active_users FROM users WHERE active = TRUE AND role = 'user'`,
      sql`
        SELECT COUNT(*)::int AS download_clicks
        FROM download_events
        WHERE created_at > NOW() - INTERVAL '30 days'
      `,
      sql`
        SELECT platform, created_at
        FROM download_events
        ORDER BY created_at DESC
        LIMIT 25
      `,
    ]);
    let releaseData;
    try {
      releaseData = await fetchReleases();
    } catch (error) {
      console.error("Admin release lookup failed:", error.message);
      releaseData = { available: false, warning: "تعذر جلب بيانات GitHub." };
    }
    return json(res, 200, {
      admin_email: admin.email,
      active_users: users[0].active_users,
      download_clicks_30d: downloads[0].download_clicks,
      github_downloads: releaseData.available ? releaseData.total_downloads : null,
      release_warning: releaseData.available ? null : releaseData.warning,
      recent_downloads: recent,
    });
  } catch (error) {
    console.error("Admin summary request failed:", error.message);
    const status = error.code === "DATABASE_NOT_CONFIGURED" ? 503 : 500;
    return json(res, status, { message: "تعذر تحميل بيانات لوحة الإدارة." });
  }
};
