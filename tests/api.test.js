const assert = require("node:assert/strict");
const test = require("node:test");
const download = require("../api/download");
const health = require("../api/health");
const adminPage = require("../api/admin/page");
const { requireAdmin } = require("../lib/require-admin");

function responseStub() {
  return {
    code: 200,
    headers: {},
    payload: null,
    status(code) {
      this.code = code;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
    },
    json(payload) {
      this.payload = payload;
      return this;
    },
    send(payload) {
      this.payload = payload;
      return this;
    },
    end() {
      return this;
    },
  };
}

test("download endpoint rejects unsupported methods", async () => {
  const res = responseStub();
  await download({ method: "POST", headers: {} }, res);
  assert.equal(res.code, 405);
  assert.equal(res.headers.Allow, "GET");
});

test("download endpoint rejects non-existent platform identifiers", async () => {
  const names = ["DATABASE_URL", "SESSION_SECRET", "GITHUB_TOKEN"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => { process.env[name] = "test-only"; });
  try {
    const res = responseStub();
    await download({ method: "GET", query: { platform: "../../secret" }, headers: {} }, res);
    assert.equal(res.code, 400);
    assert.equal(res.payload.message, "منصة التنزيل غير صالحة.");
  } finally {
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("download endpoint reports missing private-release access configuration", async () => {
  const names = ["DATABASE_URL", "SESSION_SECRET", "GITHUB_TOKEN"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => delete process.env[name]);
  try {
    const res = responseStub();
    await download({ method: "GET", query: { platform: "windows" }, headers: {} }, res);
    assert.equal(res.code, 503);
    assert.equal(res.payload.code, "service_not_configured");
  } finally {
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("admin access fails closed when credentials are not configured", async () => {
  const names = ["ADMIN_EMAIL", "ADMIN_PASSWORD"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => delete process.env[name]);
  try {
    const res = responseStub();
    const admin = await requireAdmin({ headers: {} }, res);
    assert.equal(admin, null);
    assert.equal(res.code, 503);
    assert.equal(res.payload.code, "admin_access_not_configured");
  } finally {
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("admin access challenges without credentials", async () => {
  const previous = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD = "a-strong-test-password";
  try {
    const res = responseStub();
    const admin = await requireAdmin({ headers: {} }, res);
    assert.equal(admin, null);
    assert.equal(res.code, 401);
    assert.match(res.headers["WWW-Authenticate"], /^Basic realm=/);
  } finally {
    if (previous.email === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous.email;
    if (previous.password === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous.password;
  }
});

test("admin access accepts only configured HTTP Basic credentials", async () => {
  const previous = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD = "a-strong-test-password";
  try {
    const authorization = `Basic ${Buffer.from("ADMIN@example.com:a-strong-test-password").toString("base64")}`;
    const res = responseStub();
    const admin = await requireAdmin({ headers: { authorization } }, res);
    assert.deepEqual(admin, { email: "admin@example.com" });
    assert.equal(res.code, 200);
  } finally {
    if (previous.email === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous.email;
    if (previous.password === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous.password;
  }
});

test("admin page challenges before returning the dashboard", async () => {
  const previous = { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD };
  process.env.ADMIN_EMAIL = "admin@example.com";
  process.env.ADMIN_PASSWORD = "a-strong-test-password";
  try {
    const denied = responseStub();
    await adminPage({ method: "GET", headers: {} }, denied);
    assert.equal(denied.code, 401);
    assert.match(denied.headers["WWW-Authenticate"], /^Basic realm=/);

    const authorization = `Basic ${Buffer.from("admin@example.com:a-strong-test-password").toString("base64")}`;
    const allowed = responseStub();
    await adminPage({ method: "GET", headers: { authorization } }, allowed);
    assert.equal(allowed.code, 200);
    assert.match(allowed.headers["Content-Type"], /^text\/html/);
    assert.match(allowed.payload, /admin-shell/);
  } finally {
    if (previous.email === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = previous.email;
    if (previous.password === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = previous.password;
  }
});

test("health endpoint reports readiness flags, never secret values", async () => {
  const res = responseStub();
  await health({ method: "GET", headers: {} }, res);
  assert.equal(res.code, 200);
  assert.equal(typeof res.payload.database, "boolean");
  assert.equal(typeof res.payload.ai_ready, "boolean");
  assert.equal(typeof res.payload.admin_access_ready, "boolean");
  assert.equal(JSON.stringify(res.payload).includes(process.env.DATABASE_URL || "secret-value"), false);
});
