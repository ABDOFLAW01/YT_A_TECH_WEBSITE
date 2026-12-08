const assert = require("node:assert/strict");
const test = require("node:test");
const { clientIpHash, safeEqual } = require("../lib/security");

test("constant-time secret comparison rejects unequal values", () => {
  assert.equal(safeEqual("same", "same"), true);
  assert.equal(safeEqual("same", "diff"), false);
  assert.equal(safeEqual("short", "longer"), false);
});

test("client IPs are recorded only as keyed hashes", () => {
  const previous = process.env.SESSION_SECRET;
  process.env.SESSION_SECRET = "unit-test-hmac-key";
  try {
    const hash = clientIpHash({ headers: { "x-forwarded-for": "192.0.2.1, 10.0.0.1" } });
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.notEqual(hash, "192.0.2.1");
  } finally {
    if (previous === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = previous;
  }
});
