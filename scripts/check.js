const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const requiredFiles = [
  "index.html",
  "admin.html",
  "portal.js",
  "app.js",
  "assistant.js",
  "admin.js",
  "api/releases.js",
  "api/download.js",
  "api/admin/page.js",
  "api/admin/summary.js",
  "api/admin/users.js",
  "api/assistant.js",
  "lib/db.js",
  "lib/http.js",
  "lib/releases.js",
  "lib/security.js",
  "lib/require-admin.js",
  "database/schema.sql",
  "assets/a-tech-logo.png",
];

for (const file of requiredFiles) {
  assert.ok(fs.existsSync(path.join(process.cwd(), file)), `Missing required portal file: ${file}`);
}

const html = fs.readFileSync("index.html", "utf8");
assert.match(html, /<html lang="ar" dir="rtl"/, "Arabic RTL should be the default locale");
assert.match(html, /data-en=/, "The portal should expose English translations");
assert.match(html, /data-asset="YT_A_TECH-Setup\.exe"/, "The existing Windows installer should be linked");
assert.match(html, /data-asset="app-debug\.apk"/, "The existing Android APK should be linked");
assert.doesNotMatch(html, /login\.html|تسجيل الدخول|Sign in/i, "The public portal must not expose a user sign-in flow");
for (const removed of ["login.html", "login.js", "api/auth/login.js", "api/auth/session.js", "api/auth/logout.js"]) {
  assert.equal(fs.existsSync(removed), false, `${removed} should be removed`);
}
assert.match(fs.readFileSync("app.js", "utf8"), /\/api\/download\?platform=/, "Downloads should use the existing-release proxy");

const adminAuthSource = fs.readFileSync("lib/require-admin.js", "utf8");
assert.match(adminAuthSource, /WWW-Authenticate/, "Admin access should use the browser-native HTTP authentication challenge");
const vercelConfig = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
assert.ok(
  vercelConfig.rewrites.some((rewrite) => rewrite.source === "/admin.html" && rewrite.destination === "/api/admin/page"),
  "Admin page must be protected by the serverless route",
);

const releaseSource = fs.readFileSync("lib/releases.js", "utf8");
assert.match(releaseSource, /download_count/, "Release metrics must come from GitHub asset counts");
assert.match(fs.readFileSync("api/download.js", "utf8"), /PLATFORM_ASSETS/, "Downloads should be restricted to the existing platform assets");

const assistantSource = fs.readFileSync("api/assistant.js", "utf8");
assert.match(assistantSource, /GEMINI_API_KEY/, "The AI key should only be read by the server");
assert.doesNotMatch(html, /AIza[0-9A-Za-z_-]{20,}/, "No Google API key may be embedded in the page");

for (const endpoint of [
  "api/releases.js",
  "api/download.js",
  "api/admin/page.js",
  "api/admin/summary.js",
  "api/admin/users.js",
  "api/assistant.js",
  "api/health.js",
]) {
  assert.equal(typeof require(path.join(process.cwd(), endpoint)), "function", `${endpoint} should export a Vercel handler`);
}

console.log(`Portal structure checks passed (${requiredFiles.length} required files).`);
