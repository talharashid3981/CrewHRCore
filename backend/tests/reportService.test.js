import test from "node:test";
import assert from "node:assert/strict";
import { summarizeResolved } from "../services/reportService.js";

test("pending remote attendance does not affect finalized report totals", () => {
  const summary = summarizeResolved([{
    status: "pending",
    attendance: {
      lateMinutes: 45,
      workedMinutes: 480,
      missingCheckOut: true,
    },
  }]);

  assert.equal(summary.workingDays, 0);
  assert.equal(summary.totalLateMinutes, 0);
  assert.equal(summary.workedHours, 0);
  assert.equal(summary.missingCheckOuts, 0);
});
