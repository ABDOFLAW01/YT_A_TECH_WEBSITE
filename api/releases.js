const { fetchReleases } = require("../lib/releases");
const { json, method } = require("../lib/http");

function statusFor(code) {
  return code === "github_request_failed" ? 502 : 503;
}

module.exports = async function releases(req, res) {
  if (!method(req, res, ["GET"])) return;
  try {
    const data = await fetchReleases();
    if (!data.available) {
      return json(res, statusFor(data.code), {
        code: data.code,
        message: data.warning,
        assets: [],
        total_downloads: null,
      });
    }
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).json(data);
  } catch (error) {
    console.error("Release data request failed:", error.message);
    return json(res, 502, {
      code: "github_network_error",
      message: "تعذر الاتصال بـ GitHub لجلب الإصدار والعداد. تحقق من اتصال الخدمة وحاول لاحقًا.",
      assets: [],
      total_downloads: null,
    });
  }
};
