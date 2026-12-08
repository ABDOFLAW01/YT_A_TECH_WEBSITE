const root = document.documentElement;
const langButton = document.querySelector(".language-toggle");
const themeButton = document.querySelector(".theme-toggle");
const menuButton = document.querySelector(".menu-toggle");
const mainNav = document.querySelector(".main-nav");

function setLanguage(language) {
  const lang = language === "en" ? "en" : "ar";
  root.lang = lang;
  root.dir = lang === "ar" ? "rtl" : "ltr";
  localStorage.setItem("yta-language", lang);
  document.querySelectorAll("[data-ar][data-en]").forEach((element) => {
    element.innerHTML = element.dataset[lang];
  });
  document.querySelectorAll("[data-placeholder-ar][data-placeholder-en]").forEach((element) => {
    element.placeholder = element.dataset[`placeholder${lang === "ar" ? "Ar" : "En"}`];
  });
  if (langButton) langButton.textContent = lang === "ar" ? "EN" : "ع";
  if (document.querySelector("#release-status")?.textContent) {
    document.querySelector("#release-status").textContent = lang === "ar"
      ? "تعذر جلب أرقام GitHub الحقيقية. تأكد من إعداد صلاحية مستودع الإصدارات على Vercel."
      : "Live GitHub counts are unavailable. Check release repository access in Vercel.";
  }
  document.dispatchEvent(new CustomEvent("yta-language-changed", { detail: { lang } }));
}

function setTheme(theme) {
  const next = theme === "light" ? "light" : "dark";
  root.dataset.theme = next;
  localStorage.setItem("yta-theme", next);
  if (themeButton) {
    themeButton.innerHTML = next === "dark" ? '<span aria-hidden="true">☼</span>' : '<span aria-hidden="true">☾</span>';
    themeButton.setAttribute("aria-label", next === "dark" ? "Switch to light theme" : "Switch to dark theme");
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#10111d" : "#f5f5f8");
}

setLanguage(localStorage.getItem("yta-language") || "ar");
setTheme(localStorage.getItem("yta-theme") || "dark");

langButton?.addEventListener("click", () => setLanguage(root.lang === "ar" ? "en" : "ar"));
themeButton?.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));
menuButton?.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(open));
  mainNav.classList.toggle("is-open", open);
});
mainNav?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuButton?.setAttribute("aria-expanded", "false");
    mainNav.classList.remove("is-open");
  });
});
