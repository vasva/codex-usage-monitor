const assert = require("node:assert/strict");
const test = require("node:test");
const { usageTooltip } = require("../usageTooltip");

const now = new Date("2026-12-18T12:00:00Z");
const reset = (offsetMs) => (now.getTime() + offsetMs) / 1000;
const windowAt = (offsetMs, usedPercent = 50) => ({ resetsAt: reset(offsetMs), usedPercent });

function timeSvgs(html) {
  return [...html.matchAll(/src="data:image\/svg\+xml,([^"]+)" alt="Reset:/g)]
    .map((match) => decodeURIComponent(match[1]));
}

test("renders half elapsed windows with five and seven colored pills", () => {
  const html = usageTooltip({
    visibleFiveHourWindow: windowAt(2.5 * 3_600_000),
    visibleWeeklyWindow: windowAt(3.5 * 86_400_000)
  }, now);
  const [five, weekly] = timeSvgs(html);
  assert.match(five, /fill="#e4b372"/);
  assert.match(weekly, /fill="#80c6d6"/);
  assert.equal((five.match(/<rect /g) || []).length, 10);
  assert.equal((weekly.match(/<rect /g) || []).length, 14);
  assert.match(five, /<svg width="60" height="6" overflow="hidden">/);
  assert.match(weekly, /<svg width="60" height="6" overflow="hidden">/);
});

test("clamps elapsed time at both boundaries and reports reset", () => {
  const early = timeSvgs(usageTooltip({ visibleFiveHourWindow: windowAt(6 * 3_600_000) }, now))[0];
  const atReset = usageTooltip({ visibleFiveHourWindow: windowAt(0) }, now);
  const late = timeSvgs(usageTooltip({ visibleFiveHourWindow: windowAt(-3_600_000) }, now))[0];
  assert.match(early, /<svg width="0" height="6" overflow="hidden">/);
  assert.match(timeSvgs(atReset)[0], /<svg width="120" height="6" overflow="hidden">/);
  assert.match(late, /<svg width="120" height="6" overflow="hidden">/);
  assert.match(atReset, /resets now/);
});

test("missing and invalid reset times show no time bar", () => {
  for (const resetsAt of [undefined, null, 0, NaN, "invalid"]) {
    const html = usageTooltip({ visibleFiveHourWindow: { resetsAt, usedPercent: 50 } }, now);
    assert.match(html, /time unavailable/);
    assert.equal(timeSvgs(html).length, 0);
  }
});

test("shows only the visible window and time progress is independent of usage", () => {
  const low = usageTooltip({ visibleWeeklyWindow: windowAt(86_400_000, 10) }, now);
  const high = usageTooltip({ visibleWeeklyWindow: windowAt(86_400_000, 90) }, now);
  assert.match(low, /Weekly window/);
  assert.doesNotMatch(low, /5-hour window/);
  assert.equal(timeSvgs(low).length, 1);
  assert.equal(timeSvgs(low)[0], timeSvgs(high)[0]);
});
