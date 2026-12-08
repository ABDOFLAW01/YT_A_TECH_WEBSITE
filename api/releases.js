const { fetchReleases } = require("../lib/releases");
const { json, method } = require("../lib/http");

module.exports = async function releases(req, res) {
  if (!method(req, res, ["GET"])) return;
  try {
    const data = await fetchReleases();
    if (!data.available) {
      return json(res, 503, { code: "releases_unavailable", message: data.warning, assets: [], total_downloads: null });
    }
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
    return res.status(200).json(data);
  } catch (error) {
    console.error("Release data request failed:", error.message);
    return json(res, 502, { code: "releases_unavailable", message: "تعذر الوصول إلى بيانات إصدارات GitHub.", assets: [], total_downloads: null });
  }
};
