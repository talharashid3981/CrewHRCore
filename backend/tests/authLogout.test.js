import test from "node:test";
import assert from "node:assert/strict";
import { logOutController } from "../controllers/authController.js";
import { authCookieName } from "../utils/sessionSecurity.js";

test("logout revokes the user's existing sessions before clearing cookies", async () => {
  const clearedCookies = [];
  let saved = false;
  const req = {
    user: {
      tokenVersion: 2,
      async save() {
        saved = true;
      },
    },
  };
  const res = {
    clearCookie(name) {
      assert.equal(saved, true);
      clearedCookies.push(name);
    },
    status(statusCode) {
      assert.equal(statusCode, 200);
      return this;
    },
    json(body) {
      return body;
    },
  };

  const result = await logOutController(req, res);

  assert.equal(req.user.tokenVersion, 3);
  assert.deepEqual(clearedCookies, [authCookieName, "token"]);
  assert.deepEqual(result, { success: true, message: "Logout successful" });
});
