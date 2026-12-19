const RELEASES_API = "/api/releases";

const RELEASE_ERRORS = {
  github_repository_invalid: {
    ar: "إعداد GITHUB_RELEASES_REPO غير صالح. استخدم الصيغة owner/repository.",
    en: "GITHUB_RELEASES_REPO is invalid. Use the owner/repository format.",
  },
  github_token_required: {
    ar: "مستودع الإصدارات خاص ولا يمكن الوصول إليه: أضف GITHUB_TOKEN في إعدادات Vercel بصلاحية Contents للقراءة.",
    en: "The release repository is private or inaccessible. Add GITHUB_TOKEN in Vercel with Contents read access.",
  },
  github_token_invalid: {
    ar: "رفض GitHub رمز GITHUB_TOKEN. تحقق من صلاحية الرمز.",
    en: "GitHub rejected GITHUB_TOKEN. Check that the token is valid.",
  },
  github_access_denied: {
    ar: "رفض GitHub الوصول. امنح GITHUB_TOKEN صلاحية Contents للقراءة على مستودع الإصدارات.",
    en: "GitHub denied access. Give GITHUB_TOKEN Contents read access to the release repository.",
  },
  github_repository_unavailable: {
    ar: "لم يعثر GitHub على المستودع أو لا يملك الرمز صلاحية قراءته. تحقق من GITHUB_RELEASES_REPO وصلاحية Contents.",
    en: "GitHub could not find the repository or the token cannot read it. Check GITHUB_RELEASES_REPO and Contents access.",
  },
  github_rate_limited: {
    ar: "وصل GitHub إلى حد الطلبات. حاول مجددًا بعد قليل.",
    en: "GitHub's request limit was reached. Try again shortly.",
  },
  release_not_found: {
    ar: "لا يوجد إصدار منشور يحتوي ملفات التنزيل.",
    en: "No published release with downloadable assets was found.",
  },
  github_network_error: {
    ar: "تعذر الاتصال بخدمة الإصدارات. تحقق من /api/health وحاول لاحقًا.",
    en: "Could not reach the releases service. Check /api/health and try again.",
  },
};

function formatNumber(value) {
  return new Intl.NumberFormat(document.documentElement.lang === "ar" ? "ar" : "en").format(value);
}

function setDownloadsUnavailable(message) {
  document.querySelectorAll("[data-download-link]").forEach((link) => {
    link.href = "#downloads";
    link.setAttribute("aria-disabled", "true");
    link.setAttribute("tabindex", "-1");
  });
  document.querySelectorAll(".asset-count").forEach((counter) => {
    counter.textContent = document.documentElement.lang === "ar" ? "غير متاح حاليًا" : "Unavailable";
  });
  document.querySelector("#total-downloads").textContent = "—";
  document.querySelector("#release-version").textContent = document.documentElement.lang === "ar"
    ? "الإصدار غير متاح"
    : "Release unavailable";
  document.querySelector("#release-status").textContent = message;
}

async function loadReleases() {
  try {
    const response = await fetch(RELEASES_API, { headers: { Accept: "application/json" } });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const lang = document.documentElement.lang === "ar" ? "ar" : "en";
      const message = RELEASE_ERRORS[data.code]?.[lang] || data.message || (
        lang === "ar" ? "تعذر تحميل بيانات الإصدارات." : "Could not load release information."
      );
      setDownloadsUnavailable(message);
      return;
    }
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
    document.querySelector("#release-status").textContent = "";
    document.querySelectorAll("[data-download-link]").forEach((link) => {
      const card = link.closest(".download-card");
      const asset = data.assets.find((item) => item.name === card.dataset.asset);
      if (asset && asset.download_url) {
        link.href = asset.download_url;
        link.removeAttribute("aria-disabled");
        link.removeAttribute("tabindex");
      } else if (asset && asset.id) {
        link.href = `/api/download?platform=${encodeURIComponent(card.dataset.platform)}`;
        link.removeAttribute("aria-disabled");
        link.removeAttribute("tabindex");
      } else {
        link.href = "#downloads";
        link.setAttribute("aria-disabled", "true");
        link.setAttribute("tabindex", "-1");
      }
    });
  } catch {
    const lang = document.documentElement.lang === "ar" ? "ar" : "en";
    setDownloadsUnavailable(lang === "ar"
      ? "تعذر الاتصال بخدمة الإصدارات. تحقق من /api/health وحاول لاحقًا."
      : "Could not reach the releases service. Check /api/health and try again.");
  }
}

document.querySelector("#year").textContent = new Date().getFullYear();
loadReleases();
document.addEventListener("yta-language-changed", loadReleases);
