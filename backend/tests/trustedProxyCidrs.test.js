import test from "node:test";
import assert from "node:assert/strict";
import proxyaddr from "proxy-addr";
import { trustedProxyCidrs } from "../config/trustedProxyCidrs.js";

test("resolves the client IP through trusted Render and Cloudflare proxies", () => {
  const trust = proxyaddr.compile(trustedProxyCidrs);
  const request = {
    socket: { remoteAddress: "::1" },
    headers: {
      "x-forwarded-for": "119.73.117.6, 172.69.111.144, 10.25.87.221",
    },
  };

  assert.equal(proxyaddr(request, trust), "119.73.117.6");
});

test("ignores a client-supplied forwarded IP before the real client hop", () => {
  const trust = proxyaddr.compile(trustedProxyCidrs);
  const request = {
    socket: { remoteAddress: "::1" },
    headers: {
      "x-forwarded-for": "198.51.100.45, 119.73.117.6, 172.69.111.144, 10.25.87.221",
    },
  };

  assert.equal(proxyaddr(request, trust), "119.73.117.6");
});

test("does not trust an unrecognized proxy address", () => {
  const trust = proxyaddr.compile(trustedProxyCidrs);
  const request = {
    socket: { remoteAddress: "::1" },
    headers: {
      "x-forwarded-for": "198.51.100.45, 203.0.113.8",
    },
  };

  assert.equal(proxyaddr(request, trust), "203.0.113.8");
});
