const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const requiredFiles = [
  "index.html",
  "portal.js",
  "app.js",
  "assistant.js",
  "api/releases.js",
  "api/download.js",
  "api/assistant.js",
  "lib/db.js",
  "lib/http.js",
  "lib/releases.js",
  "lib/security.js",
  "api/health.js",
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
assert.equal((html.match(/data-download-link/g) || []).length, 6, "All six platform download cards should exist");
assert.equal((html.match(/aria-disabled="true" tabindex="-1" data-download-link/g) || []).length, 6, "Downloads must stay disabled until a published asset is confirmed");
assert.doesNotMatch(html, /admin|account|login|sign.?in|مشرف|الإدارة|الحساب/i, "The public portal must not expose admin, account, or sign-in UI");
for (const removed of [
  "admin.html",
  "admin.js",
  "api/admin/page.js",
  "api/admin/summary.js",
  "api/admin/users.js",
  "lib/require-admin.js",
  "login.html",
  "login.js",
  "api/auth/login.js",
  "api/auth/session.js",
  "api/auth/logout.js",
]) {
  assert.equal(fs.existsSync(removed), false, `${removed} should be removed`);
}
const appSource = fs.readFileSync("app.js", "utf8");
assert.match(appSource, /\/api\/download\?platform=/, "Downloads should use the existing-release proxy");
assert.match(appSource, /asset\.download_url/, "Downloads should use the published GitHub asset URL when available");
assert.match(appSource, /github_token_required/, "The page should explain when private release access is missing");
assert.doesNotMatch(appSource, /Live count requires repository access|العدد الحقيقي يتطلب ربط المستودع/, "The page must not show a vague repository-linking message");

const vercelConfig = JSON.parse(fs.readFileSync("vercel.json", "utf8"));
assert.equal(vercelConfig.rewrites, undefined, "The site must not define management routes");

const schema = fs.readFileSync("database/schema.sql", "utf8");
assert.doesNotMatch(schema, /CREATE TABLE IF NOT EXISTS users|user_id|login_events|sessions/i, "Usage data must not be associated with user accounts");

const releaseSource = fs.readFileSync("lib/releases.js", "utf8");
assert.match(releaseSource, /download_count/, "Release metrics must come from GitHub asset counts");
assert.match(releaseSource, /ABDOFLAW01\/YT_A_TECH/, "The configured repository default should match the existing app releases");
assert.doesNotMatch(releaseSource, /YT_A_TECH-Downloads/, "The obsolete release repository must not be used");
assert.match(fs.readFileSync("api/download.js", "utf8"), /PLATFORM_ASSETS/, "Downloads should be restricted to the existing platform assets");

const assistantSource = fs.readFileSync("api/assistant.js", "utf8");
assert.match(assistantSource, /GEMINI_API_KEY/, "The AI key should only be read by the server");
assert.doesNotMatch(html, /AIza[0-9A-Za-z_-]{20,}/, "No Google API key may be embedded in the page");

for (const endpoint of [
  "api/releases.js",
  "api/download.js",
  "api/assistant.js",
]) {
  assert.equal(typeof require(path.join(process.cwd(), endpoint)), "function", `${endpoint} should export a Vercel handler`);
}

console.log(`Portal structure checks passed (${requiredFiles.length} required files).`);
