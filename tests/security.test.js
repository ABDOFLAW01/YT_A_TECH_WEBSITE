const assert = require("node:assert/strict");
const test = require("node:test");
const { clientIpHash } = require("../lib/security");

test("client IPs are recorded only as keyed hashes", () => {
  const previous = process.env.IP_HASH_SECRET;
  process.env.IP_HASH_SECRET = "unit-test-hmac-key";
  try {
    const hash = clientIpHash({ headers: { "x-forwarded-for": "192.0.2.1, 10.0.0.1" } });
    assert.match(hash, /^[a-f0-9]{64}$/);
    assert.notEqual(hash, "192.0.2.1");
  } finally {
    if (previous === undefined) delete process.env.IP_HASH_SECRET;
    else process.env.IP_HASH_SECRET = previous;
  }
});
