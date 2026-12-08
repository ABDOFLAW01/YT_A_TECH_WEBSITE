const { database } = require("../lib/db");
const { configured, json, method } = require("../lib/http");
const { clientIpHash } = require("../lib/security");
const { fetchReleases, releaseRepository } = require("../lib/releases");

const PLATFORM_ASSETS = Object.freeze({
  windows: "YT_A_TECH-Setup.exe",
  android: "app-debug.apk",
  "macos-arm64": "YT_A_TECH-macOS-arm64.dmg",
  "macos-x64": "YT_A_TECH-macOS-x64.dmg",
  "linux-deb": "YT_A_TECH-linux-amd64.deb",
  "linux-rpm": "YT_A_TECH-linux-x86_64.rpm",
});
const ALLOWED_REDIRECT_HOSTS = new Set([
  "release-assets.githubusercontent.com",
  "objects.githubusercontent.com",
  "github.com",
]);

module.exports = async function download(req, res) {
  if (!method(req, res, ["GET"])) return;
  if (!configured(res, ["DATABASE_URL", "SESSION_SECRET", "GITHUB_TOKEN"])) return;
  const platform = typeof req.query?.platform === "string" ? req.query.platform : "";
  const assetName = PLATFORM_ASSETS[platform];
  if (!assetName) return json(res, 400, { message: "منصة التنزيل غير صالحة." });

  try {
    const repository = releaseRepository();
    if (!repository) return json(res, 500, { message: "مستودع الإصدارات غير مضبوط." });
    const releaseData = await fetchReleases();
    if (!releaseData.available) return json(res, 503, { message: releaseData.warning });
    const asset = releaseData.assets.find((item) => item.name === assetName);
    if (!asset || !asset.id) return json(res, 404, { message: "هذا الملف غير موجود في أحدث إصدار." });

    const sql = database();
    const ipHash = clientIpHash(req);
    const recent = await sql`
      SELECT COUNT(*)::int AS events
      FROM download_events
      WHERE ip_hash = ${ipHash}
        AND created_at > NOW() - INTERVAL '1 minute'
    `;
    if (recent[0].events >= 20) return json(res, 429, { message: "وصلت للحد المؤقت للتنزيلات. حاول بعد دقيقة." });

    const response = await fetch(`https://api.github.com/repos/${repository}/releases/assets/${asset.id}`, {
      headers: {
        Accept: "application/octet-stream",
        Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "YT-A-TECH-Portal",
      },
      redirect: "manual",
    });
    const location = response.headers.get("location");
    if (![301, 302, 303, 307, 308].includes(response.status) || !location) {
      console.error("GitHub asset redirect failed:", response.status);
      return json(res, 502, { message: "تعذر إنشاء رابط تنزيل آمن من GitHub." });
    }

    const destination = new URL(location);
    if (destination.protocol !== "https:" || !ALLOWED_REDIRECT_HOSTS.has(destination.hostname)) {
      console.error("GitHub returned an unexpected asset host:", destination.hostname);
      return json(res, 502, { message: "رفض الخادم وجهة تنزيل غير متوقعة." });
    }

    await sql`INSERT INTO download_events (platform, ip_hash) VALUES (${platform}, ${ipHash})`;
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Location", destination.href);
    return res.status(302).end();
  } catch (error) {
    console.error("App download request failed:", error.message);
    const status = error.code === "DATABASE_NOT_CONFIGURED" ? 503 : 500;
    return json(res, status, { message: "تعذر تجهيز التنزيل. تحقق من إعدادات Neon وGitHub." });
  }
};
