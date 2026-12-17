const assert = require("node:assert/strict");
const test = require("node:test");
const { CodexUsageClient } = require("../usageClient");

function createClient(request) {
  const calls = { exits: 0, kills: 0 };
  const client = new CodexUsageClient("codex", {
    onUsage() {},
    onUnavailable() {},
    onExit() { calls.exits++; }
  });
  client.child = { kill() { calls.kills++; } };
  client.request = request;
  return { client, calls };
}

for (const [name, request] of [
  ["rejected reads", async () => { throw new Error("unavailable"); }],
  ["responses without windows", async () => ({ rateLimits: { primary: null, secondary: null } })],
  ["responses without percentages", async () => ({ rateLimits: { primary: { windowDurationMins: 300 } } })]
]) {
  test(`restarts after three consecutive ${name}`, async () => {
    const { client, calls } = createClient(request);
    await client.refresh();
    await client.refresh();
    assert.deepEqual(calls, { exits: 0, kills: 0 });
    await client.refresh();
    await client.refresh();
    assert.deepEqual(calls, { exits: 1, kills: 1 });
  });
}

test("a weekly-only response resets consecutive failures", async () => {
  const weekly = { rateLimits: { primary: { usedPercent: 0, windowDurationMins: 10080 }, secondary: null } };
  const responses = [null, null, weekly, null, null, null];
  const { client, calls } = createClient(async () => {
    const response = responses.shift();
    if (!response) throw new Error("unavailable");
    return response;
  });
  for (let i = 0; i < 5; i++) await client.refresh();
  assert.deepEqual(calls, { exits: 0, kills: 0 });
  await client.refresh();
  assert.deepEqual(calls, { exits: 1, kills: 1 });
});

test("disposing during a pending read does not trigger a retry", async () => {
  let reject;
  const { client, calls } = createClient(() => new Promise((resolve, rejectRequest) => { reject = rejectRequest; }));
  const refresh = client.refresh();
  client.dispose();
  reject(new Error("stopped"));
  await refresh;
  assert.deepEqual(calls, { exits: 0, kills: 1 });
});
