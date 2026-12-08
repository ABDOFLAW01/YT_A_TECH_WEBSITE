const RELEASES_API = "/api/releases";

function formatNumber(value) {
  return new Intl.NumberFormat(document.documentElement.lang === "ar" ? "ar" : "en").format(value);
}

async function loadReleases() {
  const status = document.querySelector("#release-status");
  try {
    const response = await fetch(RELEASES_API, { headers: { Accept: "application/json" } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.message || "release unavailable");
    if (!Array.isArray(data.assets)) throw new Error("release unavailable");

    const counts = new Map(data.assets.map((asset) => [asset.name, asset.download_count]));
    let total = 0;
    document.querySelectorAll(".download-card").forEach((card) => {
      const count = counts.get(card.dataset.asset);
      const counter = card.querySelector(".asset-count");
      if (typeof count === "number") {
        total += count;
        counter.textContent = document.documentElement.lang === "ar"
          ? `${formatNumber(count)} تنزيل`
          : `${formatNumber(count)} downloads`;
      } else {
        counter.textContent = document.documentElement.lang === "ar" ? "غير موجود في الإصدار الحالي" : "Not in the current release";
      }
    });

    document.querySelector("#total-downloads").textContent = formatNumber(
      typeof data.total_downloads === "number" ? data.total_downloads : total,
    );
    document.querySelector("#release-version").textContent = data.tag_name || data.name || (document.documentElement.lang === "ar" ? "آخر إصدار منشور" : "Latest published release");
    status.textContent = "";
    document.querySelectorAll("[data-download-link]").forEach((link) => {
      const card = link.closest(".download-card");
      const asset = data.assets.find((item) => item.name === card.dataset.asset);
      if (asset && asset.id) {
        link.href = `/api/download?platform=${encodeURIComponent(card.dataset.platform)}`;
        link.removeAttribute("aria-disabled");
      }
    });
  } catch {
    status.textContent = document.documentElement.lang === "ar"
      ? "تعذر جلب أرقام GitHub الحقيقية. تأكد من إعداد صلاحية مستودع الإصدارات على Vercel."
      : "Live GitHub counts are unavailable. Check release repository access in Vercel.";
    document.querySelector("#release-version").textContent = document.documentElement.lang === "ar" ? "الإصدار غير متاح" : "Release unavailable";
    document.querySelectorAll(".asset-count").forEach((counter) => {
      counter.textContent = document.documentElement.lang === "ar" ? "العدد الحقيقي يتطلب ربط المستودع" : "Live count requires repository access";
    });
  }
}

document.querySelector("#year").textContent = new Date().getFullYear();
loadReleases();
document.addEventListener("yta-language-changed", loadReleases);
