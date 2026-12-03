import test from "node:test";
import assert from "node:assert/strict";
import { isOfficeNetworkAddress, isValidOfficeNetworkRange } from "../utils/attendanceNetwork.js";

test("validates IPv4 and IPv6 addresses with restricted CIDR prefixes", () => {
  assert.equal(isValidOfficeNetworkRange("119.73.117.6"), true);
  assert.equal(isValidOfficeNetworkRange("119.73.117.0/24"), true);
  assert.equal(isValidOfficeNetworkRange("256.73.117.6"), false);
  assert.equal(isValidOfficeNetworkRange("119.73.117.6/33"), false);
  assert.equal(isValidOfficeNetworkRange("0.0.0.0/0"), false);
  assert.equal(isValidOfficeNetworkRange("2407:aa80:116:b114:8245:d57c:9c79:b5ac"), true);
  assert.equal(isValidOfficeNetworkRange("2407:aa80:116:b114::/64"), true);
  assert.equal(isValidOfficeNetworkRange("2407:aa80:116:b114::/32"), false);
  assert.equal(isValidOfficeNetworkRange("::ffff:119.73.117.6/128"), true);
});

test("matches configured exact IPv4 addresses and CIDR ranges", () => {
  assert.equal(isOfficeNetworkAddress("119.73.117.6", ["119.73.117.6/32"]), true);
  assert.equal(isOfficeNetworkAddress("119.73.117.9", ["119.73.117.0/24"]), true);
  assert.equal(isOfficeNetworkAddress("119.73.118.9", ["119.73.117.0/24"]), false);
  assert.equal(isOfficeNetworkAddress("::ffff:119.73.117.6", ["119.73.117.6"]), true);
  assert.equal(isOfficeNetworkAddress("2407:aa80:116:b114:8245:d57c:9c79:b5ac", ["2407:aa80:116:b114::/64"]), true);
  assert.equal(isOfficeNetworkAddress("2407:aa80:116:b115:8245:d57c:9c79:b5ac", ["2407:aa80:116:b114::/64"]), false);
  assert.equal(isOfficeNetworkAddress("2407:aa80:116:b114:8245:d57c:9c79:b5ac", ["119.73.117.6"]), false);
  assert.equal(isOfficeNetworkAddress("::ffff:119.73.117.6", ["119.73.117.0/24"]), true);
  assert.equal(isOfficeNetworkAddress("::ffff:119.73.117.6", ["::ffff:119.73.117.0/120"]), true);
  assert.equal(isOfficeNetworkAddress(undefined, ["0.0.0.0/0"]), false);
});
