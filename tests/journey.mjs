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
          username: "host_" + randomUUID().slice(0, 12).replace("-", ""),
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

test("personal folders, unique handles and private sharing", async () => {
  const [a, b, c] = [client(), client(), client()];
  const names = Array.from(
    { length: 3 },
    () => "user_" + randomUUID().slice(0, 8),
  );
  const register = (agent, username) =>
    agent("auth/register", "POST", {
      username,
      name: "Test",
      email: randomUUID() + "@example.test",
      password: "Test-only-123",
    });
  for (const [i, agent] of [a, b, c].entries())
    assert.equal((await register(agent, names[i])).status, 201);
  assert.equal((await register(client(), names[0].toUpperCase())).status, 409);
  const { data: note, status } = await a("memories", "POST", {
    body: "ذكرى خاصة",
    emoji: "🌙",
    submissionId: randomUUID(),
  });
  assert.equal(status, 201);
  const list = async (agent, folder) =>
    (await agent("memories?folder=" + folder)).data.items;
  assert.equal((await list(b, "received")).length, 0);
  assert.equal((await list(a, "mine")).length, 1);
  const share = (agent, username) =>
    agent("memories/" + note._id + "/share", "POST", { username });
  assert.equal((await share(b, names[2])).status, 404);
  assert.equal((await share(a, names[1].toUpperCase())).status, 201);
  await share(a, names[1]);
  assert.equal((await list(a, "sent")).length, 1);
  const invite = (await list(b, "invitations"))[0];
  assert.equal(invite.sender, names[0]);
  assert.equal(invite.body, undefined);
  assert.equal((await list(b, "shared")).length, 0);
  assert.equal(
    (await c("invitations/" + invite._id, "PATCH", { status: "accepted" }))
      .status,
    404,
  );
  assert.equal(
    (await b("invitations/" + invite._id, "PATCH", { status: "accepted" }))
      .status,
    200,
  );
  assert.equal((await list(b, "shared"))[0].sender, names[0]);
  const qr = await a("memories/" + note._id + "/qr", "POST");
  const token = qr.data.path.split("/").pop();
  const group = await c("invitations/" + token + "/open", "POST");
  assert.equal(group.data.status, "pending");
  await c("invitations/" + group.data._id, "PATCH", { status: "accepted" });
  assert.equal((await list(c, "shared")).length, 1);
  await b("notes", "POST", {
    username: names[0],
    body: "A letter",
    emoji: "💜",
    submissionId: randomUUID(),
  });
  const letter = (await list(a, "invitations"))[0];
  await a("invitations/" + letter._id, "PATCH", { status: "accepted" });
  assert.equal((await list(a, "received"))[0].body, "A letter");
  assert.equal((await list(b, "mine")).length, 0);
  assert.equal((await list(c, "received")).length, 0);
});
