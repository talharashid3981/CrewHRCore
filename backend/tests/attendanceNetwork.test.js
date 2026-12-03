import test from "node:test";
import assert from "node:assert/strict";
import { isOfficeNetworkAddress, isValidIPv4Range } from "../utils/attendanceNetwork.js";

test("validates IPv4 addresses and CIDR prefixes", () => {
  assert.equal(isValidIPv4Range("119.73.117.6"), true);
  assert.equal(isValidIPv4Range("119.73.117.0/24"), true);
  assert.equal(isValidIPv4Range("256.73.117.6"), false);
  assert.equal(isValidIPv4Range("119.73.117.6/33"), false);
  assert.equal(isValidIPv4Range("0.0.0.0/0"), false);
});

test("matches configured exact IPv4 addresses and CIDR ranges", () => {
  assert.equal(isOfficeNetworkAddress("119.73.117.6", ["119.73.117.6/32"]), true);
  assert.equal(isOfficeNetworkAddress("119.73.117.9", ["119.73.117.0/24"]), true);
  assert.equal(isOfficeNetworkAddress("119.73.118.9", ["119.73.117.0/24"]), false);
  assert.equal(isOfficeNetworkAddress("::ffff:119.73.117.6", ["119.73.117.6"]), true);
  assert.equal(isOfficeNetworkAddress(undefined, ["0.0.0.0/0"]), false);
});
