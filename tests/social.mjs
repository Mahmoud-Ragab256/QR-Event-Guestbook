import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import "dotenv/config";
import { Social } from "../dist/server/social.js";
import { connect } from "../dist/server/models.js";
test("both providers validate state and reuse the provider identity with simulated token and profile responses", async (t) => {
  await connect();
  t.after(() => mongoose.disconnect());
  const social = new Social();
  for (const provider of ["google", "facebook"]) {
    const key = provider.toUpperCase();
    process.env[key + "_CLIENT_ID"] = "test-client";
    process.env[key + "_CLIENT_SECRET"] = "test-secret";
    const email = randomUUID() + "@example.test",
      subject = randomUUID();
    let location;
    const res = {
      redirect: (url) => {
        location = url;
      },
    };
    const req = {
      query: { mode: "login" },
      session: {
        regenerate(cb) {
          delete this.oauth;
          cb();
        },
      },
    };
    social.begin(provider, "/dashboard/memories", req, res);
    assert.equal(
      new URL(location).searchParams.get("state"),
      req.session.oauth.state,
    );
    await social.finish(provider, "invalid", "code", req, res);
    assert.equal(location, "/login?social=retry");
    const mock = t.mock.method(globalThis, "fetch", async (url) =>
      Response.json(
        String(url).includes("token")
          ? { access_token: "test-token" }
          : {
              id: subject,
              sub: subject,
              name: "Test user",
              email,
              email_verified: true,
            },
      ),
    );
    try {
      social.begin(provider, "/dashboard/memories", req, res);
      await social.finish(provider, req.session.oauth.state, "code", req, res);
      assert.match(location, /social=missing/);
      assert.equal(req.session.uid, undefined);
      let uid;
      for (let i = 0; i < 2; i++) {
        req.query.mode = i === 0 ? "register" : "login";
        social.begin(provider, "/dashboard/memories", req, res);
        await social.finish(
          provider,
          req.session.oauth.state,
          "code",
          req,
          res,
        );
        assert.equal(location, "/dashboard/memories");
        assert.ok(req.session.uid);
        if (uid) assert.equal(uid, req.session.uid);
        uid = req.session.uid;
      }
    } finally {
      mock.mock.restore();
    }
  }
});
