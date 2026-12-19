const DEFAULT_REPOSITORY = "ABDOFLAW01/YT_A_TECH";

function releaseRepository() {
  const repository = process.env.GITHUB_RELEASES_REPO?.trim() || DEFAULT_REPOSITORY;
  return /^[\w.-]+\/[\w.-]+$/.test(repository) ? repository : null;
}

function unavailable(code, warning) {
  return { available: false, code, warning, assets: [], total_downloads: null };
}

function publicDownloadUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname === "github.com" ? url.href : null;
  } catch {
    return null;
  }
}

async function fetchReleases() {
  const repository = releaseRepository();
  if (!repository) {
    return unavailable(
      "github_repository_invalid",
      "إعداد GITHUB_RELEASES_REPO غير صالح. استخدم الصيغة owner/repository.",
    );
  }
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "YT-A-TECH-Portal",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=100`, { headers });
  if (!response.ok) {
    if (response.status === 401) {
      return unavailable(
        "github_token_invalid",
        "رفض GitHub رمز GITHUB_TOKEN. أنشئ رمزًا صالحًا بصلاحية Contents للقراءة.",
      );
    }
    if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
      return unavailable("github_rate_limited", "وصل GitHub إلى حد الطلبات. حاول لاحقًا.");
    }
    if (response.status === 403) {
      return unavailable(
        "github_access_denied",
        "رفض GitHub الوصول. امنح GITHUB_TOKEN صلاحية Contents للقراءة على مستودع الإصدارات.",
      );
    }
    if (response.status === 404 && !process.env.GITHUB_TOKEN) {
      return unavailable(
        "github_token_required",
        "لم يتمكن الموقع من الوصول إلى مستودع الإصدارات. تأكد من GITHUB_RELEASES_REPO وأضف GITHUB_TOKEN لأن المستودع خاص.",
      );
    }
    if (response.status === 404) {
      return unavailable(
        "github_repository_unavailable",
        "لم يعثر GitHub على مستودع الإصدارات أو لا يملك GITHUB_TOKEN صلاحية قراءته. تحقق من الاسم وصلاحية Contents للقراءة.",
      );
    }
    return unavailable(
      "github_request_failed",
      `فشل طلب إصدارات GitHub (HTTP ${response.status}).`,
    );
  }

  const releases = await response.json();
  const latest = releases.find((release) => !release.draft && !release.prerelease);
  if (!latest) {
    return unavailable("release_not_found", "لم يُعثر على إصدار منشور في مستودع الإصدارات.");
  }

  const assets = (latest.assets || []).map((asset) => ({
    id: asset.id,
    name: asset.name,
    download_count: asset.download_count,
    download_url: publicDownloadUrl(asset.browser_download_url),
  }));
  const totalDownloads = releases.reduce(
    (sum, release) => sum + (release.assets || []).reduce((assetSum, asset) => assetSum + Number(asset.download_count || 0), 0),
    0,
  );
  return {
    available: true,
    tag_name: latest.tag_name,
    name: latest.name,
    published_at: latest.published_at,
    html_url: latest.html_url,
    assets,
    total_downloads: totalDownloads,
    release_count: releases.length,
  };
}

module.exports = { fetchReleases, releaseRepository };
