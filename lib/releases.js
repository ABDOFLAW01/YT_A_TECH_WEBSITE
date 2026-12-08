const DEFAULT_REPOSITORY = "ABDOFLAW01/YT_A_TECH";

function releaseRepository() {
  const repository = process.env.GITHUB_RELEASES_REPO || DEFAULT_REPOSITORY;
  return /^[\w.-]+\/[\w.-]+$/.test(repository) ? repository : null;
}

async function fetchReleases() {
  const repository = releaseRepository();
  if (!repository) {
    return { available: false, warning: "Invalid release repository configuration.", assets: [], total_downloads: null };
  }
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "YT-A-TECH-Portal",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const response = await fetch(`https://api.github.com/repos/${repository}/releases?per_page=100`, { headers });
  if (!response.ok) {
    const reason = response.status === 404 || response.status === 403
      ? "Release repository access is unavailable. Check the repository name and GitHub token."
      : `GitHub releases request failed (${response.status}).`;
    return { available: false, warning: reason, assets: [], total_downloads: null };
  }

  const releases = await response.json();
  const latest = releases.find((release) => !release.draft && !release.prerelease);
  if (!latest) return { available: false, warning: "No published app release was found.", assets: [], total_downloads: null };

  const assets = (latest.assets || []).map((asset) => ({
    id: asset.id,
    name: asset.name,
    download_count: asset.download_count,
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
