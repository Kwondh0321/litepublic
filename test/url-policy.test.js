import test from "node:test";
import assert from "node:assert/strict";
import { isPrivateIp, parseTargetUrl, resolvePublicTarget } from "../src/url-policy.js";

test("blocks private, loopback, metadata, and documentation IPv4 ranges", () => {
  for (const address of ["0.0.0.0", "10.1.2.3", "127.0.0.1", "169.254.169.254", "172.31.1.1", "192.168.1.2", "203.0.113.4"]) {
    assert.equal(isPrivateIp(address), true, address);
  }
  assert.equal(isPrivateIp("8.8.8.8"), false);
});

test("blocks private and special IPv6 ranges", () => {
  for (const address of ["::", "::1", "fc00::1", "fd12::1", "fe80::1", "ff02::1", "2001:db8::1", "::ffff:127.0.0.1", "::ffff:7f00:1"]) {
    assert.equal(isPrivateIp(address), true, address);
  }
  assert.equal(isPrivateIp("2606:4700:4700::1111"), false);
});

test("accepts only credential-free HTTP URLs", () => {
  assert.equal(parseTargetUrl("https://example.com/a#b").href, "https://example.com/a");
  assert.throws(() => parseTargetUrl("file:///etc/passwd"), { code: "unsupported_protocol" });
  assert.throws(() => parseTargetUrl("https://user:pass@example.com"), { code: "credentials_not_allowed" });
  assert.throws(() => parseTargetUrl("https://example.com:8443"), { code: "unsupported_port" });
});

test("rejects local hostnames before connecting", async () => {
  await assert.rejects(() => resolvePublicTarget("http://localhost"), { code: "private_target" });
  await assert.rejects(() => resolvePublicTarget("http://service.local"), { code: "private_target" });
  await assert.rejects(() => resolvePublicTarget("http://[::1]"), { code: "private_target" });
});
