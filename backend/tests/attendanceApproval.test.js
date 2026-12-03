import test from "node:test";
import assert from "node:assert/strict";
import { effectiveAttendanceStatus } from "../utils/attendanceApproval.js";

test("pending remote attendance does not count until administrator approval", () => {
  assert.equal(effectiveAttendanceStatus({
    status: "present",
    attendanceApprovalStatus: "pending",
  }), "pending");
});

test("rejected remote attendance resolves as absent and approved attendance keeps its result", () => {
  assert.equal(effectiveAttendanceStatus({
    status: "late",
    attendanceApprovalStatus: "rejected",
  }), "absent");
  assert.equal(effectiveAttendanceStatus({
    status: "late",
    attendanceApprovalStatus: "approved",
  }), "late");
});
