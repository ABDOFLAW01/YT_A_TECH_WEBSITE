const adminStatus = document.querySelector("#admin-status");

function numberText(value) {
  return new Intl.NumberFormat(document.documentElement.lang === "ar" ? "ar" : "en").format(value || 0);
}

function dateText(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(document.documentElement.lang === "ar" ? "ar" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

function cell(row, text) {
  const td = document.createElement("td");
  td.textContent = text;
  row.append(td);
  return td;
}

async function request(url, options) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.message || `HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return data;
}

function renderDownloads(events) {
  const body = document.querySelector("#download-events");
  body.replaceChildren();
  if (!events.length) {
    const row = body.insertRow();
    const empty = cell(row, document.documentElement.lang === "ar" ? "لا توجد نقرات تنزيل مسجلة بعد." : "No download clicks recorded yet.");
    empty.colSpan = 2;
    return;
  }
  const names = {
    windows: ["Windows", "Windows"],
    android: ["Android", "Android"],
    "macos-arm64": ["macOS · Apple Silicon", "macOS · Apple Silicon"],
    "macos-x64": ["macOS · Intel", "macOS · Intel"],
    "linux-deb": ["Linux · DEB", "Linux · DEB"],
    "linux-rpm": ["Linux · RPM", "Linux · RPM"],
  };
  events.forEach((event) => {
    const row = body.insertRow();
    const platform = names[event.platform];
    cell(row, platform ? platform[document.documentElement.lang === "ar" ? 0 : 1] : event.platform);
    cell(row, dateText(event.created_at));
  });
}

function renderUsers(users) {
  const body = document.querySelector("#user-list");
  body.replaceChildren();
  if (!users.length) {
    const row = body.insertRow();
    const empty = cell(row, document.documentElement.lang === "ar" ? "لا توجد سجلات حسابات." : "No account records.");
    empty.colSpan = 5;
    return;
  }
  users.forEach((user) => {
    const row = body.insertRow();
    cell(row, user.display_name || "—");
    cell(row, user.email);
    cell(row, dateText(user.created_at));
    cell(row, user.active ? (document.documentElement.lang === "ar" ? "نشط" : "Active") : (document.documentElement.lang === "ar" ? "موقوف" : "Disabled"));
    const action = cell(row, "");
    if (user.role !== "admin") {
      const button = document.createElement("button");
      button.className = "text-button";
      button.type = "button";
      button.textContent = user.active
        ? (document.documentElement.lang === "ar" ? "إيقاف" : "Disable")
        : (document.documentElement.lang === "ar" ? "تفعيل" : "Enable");
      button.addEventListener("click", async () => {
        try {
          await request("/api/admin/users", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ userId: user.id, active: !user.active }),
          });
          await loadDashboard();
        } catch (error) {
          adminStatus.textContent = error.message;
        }
      });
      action.append(button);
    }
  });
}

async function loadDashboard() {
  const [summary, userData, health] = await Promise.all([
    request("/api/admin/summary"),
    request("/api/admin/users"),
    request("/api/health"),
  ]);
  document.querySelector("#active-users").textContent = numberText(summary.active_users);
  document.querySelector("#click-count").textContent = numberText(summary.download_clicks_30d);
  document.querySelector("#github-downloads").textContent = summary.github_downloads == null ? "—" : numberText(summary.github_downloads);
  renderDownloads(summary.recent_downloads || []);
  renderUsers(userData.users || []);
  document.querySelector("#admin-welcome").textContent = summary.admin_email;
  const ar = document.documentElement.lang === "ar";
  const states = [
    `Neon: ${health.database ? (ar ? "متصل" : "ready") : (ar ? "غير مهيأ" : "not configured")}`,
    `AI Studio: ${health.ai_ready ? (ar ? "متصل" : "ready") : (ar ? "غير مهيأ" : "not configured")}`,
    `GitHub token: ${health.releaseToken ? (ar ? "مضاف" : "set") : (ar ? "غير مضاف" : "missing")}`,
    `Admin protection: ${health.admin_access_ready ? (ar ? "مهيأة" : "ready") : (ar ? "غير مهيأة" : "not configured")}`,
  ];
  document.querySelector("#system-status").textContent = `${states.join(" · ")}${summary.release_warning ? ` — ${summary.release_warning}` : ""}`;
}

async function startAdmin() {
  try {
    await loadDashboard();
  } catch (error) {
    adminStatus.textContent = error.message;
  }
}

document.querySelector("#user-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = document.querySelector("#user-status");
  const payload = Object.fromEntries(new FormData(form));
  try {
    await request("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    form.reset();
    status.className = "form-status success";
    status.textContent = document.documentElement.lang === "ar" ? "تمت إضافة السجل." : "Account record added.";
    await loadDashboard();
  } catch (error) {
    status.className = "form-status";
    status.textContent = error.message;
  }
});

document.querySelector("#year").textContent = new Date().getFullYear();
startAdmin();
document.addEventListener("yta-language-changed", loadDashboard);
