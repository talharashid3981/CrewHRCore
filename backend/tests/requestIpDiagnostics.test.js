import test from "node:test";
import assert from "node:assert/strict";
import { getRequestIpDiagnostics } from "../utils/requestIpDiagnostics.js";

test("reports Express IP and proxy headers as bounded diagnostic data", () => {
  const diagnostics = getRequestIpDiagnostics({
    ip: "10.0.0.8",
    ips: ["10.0.0.8", "119.73.117.6"],
    socket: { remoteAddress: "::ffff:10.0.0.3" },
    app: { get: () => 1 },
    headers: {
      "x-forwarded-for": "119.73.117.6, 10.0.0.8, not-an-ip",
      "x-real-ip": "119.73.117.6",
    },
  });

  assert.deepEqual(diagnostics, {
    serverObservedIp: "10.0.0.8",
    socketPeerIp: "::ffff:10.0.0.3",
    expressTrustedIps: ["10.0.0.8", "119.73.117.6"],
    forwardedForChain: ["119.73.117.6", "10.0.0.8"],
    realIpHeader: "119.73.117.6",
    trustProxySetting: "1",
  });
});

test("ignores malformed and oversized proxy header values", () => {
  const diagnostics = getRequestIpDiagnostics({
    ip: "forged",
    ips: ["127.0.0.1", "invalid"],
    socket: { remoteAddress: undefined },
    app: { get: () => false },
    headers: {
      "x-forwarded-for": "bad, 203.0.113.8",
      "x-real-ip": "not-an-ip",
    },
  });

  assert.deepEqual(diagnostics, {
    serverObservedIp: null,
    socketPeerIp: null,
    expressTrustedIps: ["127.0.0.1"],
    forwardedForChain: ["203.0.113.8"],
    realIpHeader: null,
    trustProxySetting: "disabled",
  });
});
