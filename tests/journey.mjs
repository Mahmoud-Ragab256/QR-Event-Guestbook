import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.env.TEST_URL || "http://localhost:3000";
function client() {
  let cookie = "";
  return async (path, method = "GET", data) => {
    const r = await fetch(base + "/api/" + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-GatherNote": "1",
        Origin: base,
        Cookie: cookie,
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    if (r.headers.get("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return { status: r.status, data: await r.json() };
  };
}
test("host isolation, idempotency, public visibility and closed guestbook", async () => {
  const owner = client(),
    other = client(),
    guest = client();
  for (const c of [owner, other])
    assert.equal(
      (
        await c("auth/register", "POST", {
          name: "Journey check",
          email: randomUUID() + "@example.test",
          password: "Test-only-123",
        })
      ).status,
      201,
    );
  const { data: e, status } = await owner("events", "POST", {
    title: "Journey check",
    type: "Birthday",
    eventDate: "2026-08-12",
    welcomeMessage: "Hello",
    theme: "Mint",
  });
  assert.equal(status, 201);
  const host = "events/" + e._id,
    pub = "public/" + e.slug,
    msg = pub + "/messages";
  const payload = {
    guestName: "ليلى",
    body: "ذكرى جميلة",
    emoji: "✨",
    submissionId: randomUUID(),
  };
  await Promise.all(
    [1, 2].map(async () =>
      assert.equal((await guest(msg, "POST", payload)).status, 201),
    ),
  );
  assert.equal((await guest(msg)).data.items.length, 0);
  const pending = (await owner(host + "/messages?status=pending")).data.items;
  assert.equal(pending.length, 1);
  const item = host + "/messages/" + pending[0]._id;
  for (const [url, method, body] of [
    [host, "GET"],
    [host, "PATCH", { submissionsOpen: false }],
    [host + "/messages?status=pending", "GET"],
    [item, "PATCH", { status: "approved" }],
    [item, "DELETE"],
  ])
    assert.equal((await other(url, method, body)).status, 404);
  assert.equal(
    (await owner(item, "PATCH", { status: "approved" })).status,
    200,
  );
  assert.equal((await guest(msg)).data.items[0].body, payload.body);
  await owner(item, "PATCH", { status: "pending" });
  assert.equal((await guest(msg)).data.items.length, 0);
  await owner(host, "PATCH", { submissionsOpen: false });
  assert.equal(
    (await guest(msg, "POST", { ...payload, submissionId: randomUUID() }))
      .status,
    403,
  );
  assert.equal((await guest(msg)).status, 200);
  assert.equal((await owner(item, "DELETE")).status, 200);
});
