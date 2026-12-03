import test from "node:test";
import assert from "node:assert/strict";
import { decideAttendanceVerification } from "../utils/attendanceVerification.js";

test("normal attendance is allowed only when both office checks pass", () => {
  assert.deepEqual(decideAttendanceVerification({
    officeNetwork: true,
    gpsMatched: true,
  }), { allowed: true, remote: false });
});

test("a single passing office check is rejected even when remote was confirmed", () => {
  assert.deepEqual(decideAttendanceVerification({
    officeNetwork: true,
    gpsMatched: false,
    remoteWorkConfirmed: true,
  }), { allowed: false, mismatch: "gps" });
  assert.deepEqual(decideAttendanceVerification({
    officeNetwork: false,
    gpsMatched: true,
    remoteWorkConfirmed: true,
  }), { allowed: false, mismatch: "network" });
});

test("both failing checks require confirmation before remote attendance is accepted", () => {
  assert.deepEqual(decideAttendanceVerification({
    officeNetwork: false,
    gpsMatched: false,
  }), { allowed: false, confirmationRequired: true });
  assert.deepEqual(decideAttendanceVerification({
    officeNetwork: false,
    gpsMatched: false,
    remoteWorkConfirmed: true,
  }), { allowed: true, remote: true });
});

test("GPS-only attendance ignores the office network when location is inside the radius", () => {
  assert.deepEqual(decideAttendanceVerification({
    networkVerificationEnabled: false,
    officeNetwork: false,
    gpsMatched: true,
  }), { allowed: true, remote: false });
});

test("GPS-only attendance asks for remote confirmation outside the office radius", () => {
  assert.deepEqual(decideAttendanceVerification({
    networkVerificationEnabled: false,
    officeNetwork: false,
    gpsMatched: false,
  }), { allowed: false, confirmationRequired: true });
  assert.deepEqual(decideAttendanceVerification({
    networkVerificationEnabled: false,
    officeNetwork: false,
    gpsMatched: false,
    remoteWorkConfirmed: true,
  }), { allowed: true, remote: true });
});
