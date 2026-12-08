const assert = require("node:assert/strict");
const test = require("node:test");
const download = require("../api/download");
const health = require("../api/health");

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
  const names = ["DATABASE_URL", "IP_HASH_SECRET", "GITHUB_TOKEN"];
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
  const names = ["DATABASE_URL", "IP_HASH_SECRET", "GITHUB_TOKEN"];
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

test("health endpoint reports readiness flags, never secret values", async () => {
  const res = responseStub();
  await health({ method: "GET", headers: {} }, res);
  assert.equal(res.code, 200);
  assert.equal(typeof res.payload.database, "boolean");
  assert.equal(typeof res.payload.ai_ready, "boolean");
  assert.equal(Object.hasOwn(res.payload, "admin_access_ready"), false);
  assert.equal(JSON.stringify(res.payload).includes(process.env.DATABASE_URL || "secret-value"), false);
});
