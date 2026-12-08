const { database } = require("../../lib/db");
const { body, json, method } = require("../../lib/http");
const { requireAdmin } = require("../../lib/require-admin");

function validEmail(value) {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

module.exports = async function users(req, res) {
  if (!method(req, res, ["GET", "POST", "PATCH"])) return;
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const sql = database();
    if (req.method === "GET") {
      const rows = await sql`
        SELECT u.id, u.email, u.display_name, u.role, u.active, u.created_at
        FROM users u
        ORDER BY CASE WHEN u.role = 'admin' THEN 0 ELSE 1 END, u.created_at DESC
        LIMIT 200
      `;
      return json(res, 200, { users: rows });
    }

    if (req.method === "POST") {
      const { name, email: rawEmail } = body(req);
      const cleanName = typeof name === "string" ? name.trim() : "";
      const email = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
      if (!cleanName || cleanName.length > 80 || !validEmail(email)) {
        return json(res, 400, { message: "أدخل اسماً وبريداً إلكترونياً صالحين." });
      }
      if (email === String(process.env.ADMIN_EMAIL || "").trim().toLowerCase()) {
        return json(res, 409, { message: "هذا البريد مخصص لحساب المشرف." });
      }
      const created = await sql`
        INSERT INTO users (email, display_name, role)
        VALUES (${email}, ${cleanName}, 'user')
        RETURNING id, email, display_name, role, active, created_at
      `;
      return json(res, 201, { user: created[0] });
    }

    const { userId, active } = body(req);
    if (typeof userId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(userId) || typeof active !== "boolean") {
      return json(res, 400, { message: "طلب تحديث الحساب غير صالح." });
    }
    const updated = await sql`
      UPDATE users
      SET active = ${active}, updated_at = NOW()
      WHERE id = ${userId} AND role = 'user'
      RETURNING id
    `;
    if (!updated.length) return json(res, 404, { message: "لم يتم العثور على حساب مستخدم." });
    return json(res, 200, { success: true });
  } catch (error) {
    if (error.code === "23505") return json(res, 409, { message: "هذا البريد مسجل بالفعل." });
    console.error("Admin user management failed:", error.message);
    const status = error.code === "DATABASE_NOT_CONFIGURED" ? 503 : 500;
    return json(res, status, { message: "تعذر تحديث الحسابات." });
  }
};
