const { database } = require("../lib/db");
const { json, method } = require("../lib/http");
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
  const platform = typeof req.query?.platform === "string" ? req.query.platform : "";
  const assetName = PLATFORM_ASSETS[platform];
  if (!assetName) return json(res, 400, { message: "منصة التنزيل غير صالحة." });

  try {
    const repository = releaseRepository();
    if (!repository) {
      return json(res, 503, {
        code: "github_repository_invalid",
        message: "إعداد GITHUB_RELEASES_REPO غير صالح. استخدم الصيغة owner/repository.",
      });
    }
    if (!process.env.GITHUB_TOKEN) {
      return json(res, 503, {
        code: "github_token_required",
        message: "التنزيل غير مهيأ: أضف GITHUB_TOKEN بصلاحية Contents للقراءة على مستودع الإصدارات الخاص.",
      });
    }

    const releaseData = await fetchReleases();
    if (!releaseData.available) {
      const status = releaseData.code === "github_request_failed" ? 502 : 503;
      return json(res, status, { code: releaseData.code, message: releaseData.warning });
    }
    const asset = releaseData.assets.find((item) => item.name === assetName);
    if (!asset || !asset.id) {
      return json(res, 404, {
        code: "release_asset_not_found",
        message: `الملف ${assetName} غير موجود في أحدث إصدار منشور.`,
      });
    }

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
      const code = response.status === 401 || response.status === 403
        ? "github_asset_access_denied"
        : "github_asset_redirect_failed";
      const message = code === "github_asset_access_denied"
        ? "رفض GitHub تنزيل الملف. تحقق من صلاحية Contents للقراءة في GITHUB_TOKEN."
        : "تعذر إنشاء رابط تنزيل آمن من GitHub.";
      return json(res, 502, { code, message });
    }

    const destination = new URL(location);
    if (destination.protocol !== "https:" || !ALLOWED_REDIRECT_HOSTS.has(destination.hostname)) {
      console.error("GitHub returned an unexpected asset host:", destination.hostname);
      return json(res, 502, {
        code: "github_asset_redirect_rejected",
        message: "رفض الخادم وجهة تنزيل غير متوقعة.",
      });
    }

    if (process.env.DATABASE_URL && process.env.IP_HASH_SECRET) {
      try {
        const sql = database();
        const ipHash = clientIpHash(req);
        const recent = await sql`
          SELECT COUNT(*)::int AS events
          FROM download_events
          WHERE ip_hash = ${ipHash}
            AND created_at > NOW() - INTERVAL '1 minute'
        `;
        if (recent[0].events >= 20) {
          return json(res, 429, { message: "وصلت للحد المؤقت للتنزيلات. حاول بعد دقيقة." });
        }
        await sql`INSERT INTO download_events (platform, ip_hash) VALUES (${platform}, ${ipHash})`;
      } catch (error) {
        console.error("App download metrics unavailable:", error.message);
      }
    }

    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Location", destination.href);
    return res.status(302).end();
  } catch (error) {
    console.error("App download request failed:", error.message);
    return json(res, 502, {
      code: "download_request_failed",
      message: "تعذر تجهيز رابط التنزيل من GitHub. تحقق من إعدادات المستودع والرمز وحاول مجددًا.",
    });
  }
};
