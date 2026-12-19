const assert = require("node:assert/strict");
const test = require("node:test");
const download = require("../api/download");
const health = require("../api/health");
const releases = require("../api/releases");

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

test("download endpoint explains when a private repository requires a GitHub token", async () => {
  const names = ["DATABASE_URL", "IP_HASH_SECRET", "GITHUB_TOKEN", "GITHUB_RELEASES_REPO"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => { delete process.env[name]; });
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false,
    status: 404,
    headers: new Headers(),
  });
  try {
    const res = responseStub();
    await download({ method: "GET", query: { platform: "windows" }, headers: {} }, res);
    assert.equal(res.code, 503);
    assert.equal(res.payload.code, "github_token_required");
    assert.match(res.payload.message, /GITHUB_TOKEN/);
  } finally {
    global.fetch = originalFetch;
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("release endpoint explains missing access to the private repository", async () => {
  const names = ["GITHUB_TOKEN", "GITHUB_RELEASES_REPO"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => { delete process.env[name]; });
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false,
    status: 404,
    headers: new Headers(),
  });

  try {
    const res = responseStub();
    await releases({ method: "GET", headers: {} }, res);
    assert.equal(res.code, 503);
    assert.equal(res.payload.code, "github_token_required");
    assert.match(res.payload.message, /GITHUB_RELEASES_REPO/);
    assert.match(res.payload.message, /GITHUB_TOKEN/);
  } finally {
    global.fetch = originalFetch;
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("release endpoint returns real release assets and download counts", async () => {
  const names = ["GITHUB_TOKEN", "GITHUB_RELEASES_REPO"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  process.env.GITHUB_TOKEN = "test-only";
  delete process.env.GITHUB_RELEASES_REPO;
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: true,
    json: async () => [{
      tag_name: "v1.2.3",
      draft: false,
      prerelease: false,
      assets: [
        {
          id: 123,
          name: "YT_A_TECH-Setup.exe",
          download_count: 7,
          browser_download_url: "https://github.com/ABDOFLAW01/YT_A_TECH/releases/download/v1.2.3/YT_A_TECH-Setup.exe",
        },
        {
          id: 124,
          name: "unexpected.bin",
          download_count: 0,
          browser_download_url: "https://example.com/unexpected.bin",
        },
      ],
    }],
  });

  try {
    const res = responseStub();
    await releases({ method: "GET", headers: {} }, res);
    assert.equal(res.code, 200);
    assert.equal(res.payload.tag_name, "v1.2.3");
    assert.equal(res.payload.assets[0].download_count, 7);
    assert.equal(res.payload.assets[0].download_url, "https://github.com/ABDOFLAW01/YT_A_TECH/releases/download/v1.2.3/YT_A_TECH-Setup.exe");
    assert.equal(res.payload.assets[1].download_url, null);
    assert.equal(res.payload.total_downloads, 7);
  } finally {
    global.fetch = originalFetch;
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("release endpoint reports an invalid repository setting", async () => {
  const names = ["GITHUB_TOKEN", "GITHUB_RELEASES_REPO"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  process.env.GITHUB_TOKEN = "test-only";
  process.env.GITHUB_RELEASES_REPO = "https://github.com/owner/repository";
  const originalFetch = global.fetch;
  global.fetch = async () => {
    throw new Error("The invalid repository should not make a request.");
  };

  try {
    const res = responseStub();
    await releases({ method: "GET", headers: {} }, res);
    assert.equal(res.code, 503);
    assert.equal(res.payload.code, "github_repository_invalid");
    assert.match(res.payload.message, /GITHUB_RELEASES_REPO/);
  } finally {
    global.fetch = originalFetch;
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("download endpoint redirects every public platform without token or analytics configuration", async () => {
  const names = ["DATABASE_URL", "IP_HASH_SECRET", "GITHUB_TOKEN", "GITHUB_RELEASES_REPO"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => { delete process.env[name]; });
  const platforms = [
    ["windows", "YT_A_TECH-Setup.exe"],
    ["android", "app-debug.apk"],
    ["macos-arm64", "YT_A_TECH-macOS-arm64.dmg"],
    ["macos-x64", "YT_A_TECH-macOS-x64.dmg"],
    ["linux-deb", "YT_A_TECH-linux-amd64.deb"],
    ["linux-rpm", "YT_A_TECH-linux-x86_64.rpm"],
  ];
  const requestedAssetIds = [];
  const originalFetch = global.fetch;
  global.fetch = async (url) => {
    if (url.endsWith("/releases?per_page=100")) {
      return {
        ok: true,
        json: async () => [{
          draft: false,
          prerelease: false,
          assets: platforms.map(([, name], index) => ({
            id: 123 + index,
            name,
            download_count: index,
            browser_download_url: `https://github.com/ABDOFLAW01/YT_A_TECH/releases/download/v1.0.4/${encodeURIComponent(name)}`,
          })),
        }],
      };
    }
    requestedAssetIds.push(url.split("/").pop());
    return {
      status: 302,
      headers: new Headers({ location: "https://release-assets.githubusercontent.com/download/test" }),
    };
  };

  try {
    for (const [index, [platform]] of platforms.entries()) {
      const res = responseStub();
      await download({ method: "GET", query: { platform }, headers: {} }, res);
      assert.equal(res.code, 302, `${platform} should redirect`);
      assert.match(res.headers.Location, /^https:\/\/release-assets\.githubusercontent\.com\//);
      assert.equal(requestedAssetIds[index], String(123 + index), `${platform} should use its published asset`);
    }
  } finally {
    global.fetch = originalFetch;
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});

test("health endpoint reports readiness flags, never secret values", async () => {
  const names = ["GITHUB_TOKEN", "GITHUB_RELEASES_REPO"];
  const previous = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  names.forEach((name) => { delete process.env[name]; });
  const res = responseStub();
  try {
    await health({ method: "GET", headers: {} }, res);
    assert.equal(res.code, 200);
    assert.equal(typeof res.payload.database, "boolean");
    assert.equal(typeof res.payload.ai_ready, "boolean");
    assert.equal(res.payload.releaseRepository, "ABDOFLAW01/YT_A_TECH");
    assert.equal(res.payload.releaseToken, false);
    assert.equal(res.payload.releaseRepositoryConfigured, true);
    assert.equal(Object.hasOwn(res.payload, "admin_access_ready"), false);
    assert.equal(JSON.stringify(res.payload).includes(process.env.DATABASE_URL || "secret-value"), false);
  } finally {
    names.forEach((name) => {
      if (previous[name] === undefined) delete process.env[name];
      else process.env[name] = previous[name];
    });
  }
});
