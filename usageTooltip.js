const { remainingPercent } = require("./statusBarUsage");

function resetCountdown(remainingMs) {
  const minutesRemaining = Math.max(0, Math.ceil(remainingMs / 60_000));
  if (minutesRemaining === 0) return "now";
  if (minutesRemaining < 24 * 60) {
    const hours = Math.floor(minutesRemaining / 60);
    const minutes = minutesRemaining % 60;
    return `${hours}h ${minutes}m`;
  }

  const days = Math.floor(minutesRemaining / (24 * 60));
  const hours = Math.floor((minutesRemaining % (24 * 60)) / 60);
  return `${days}d ${hours}h`;
}

function resetOccurrence(resetDate, now) {
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).format(resetDate);
  const sameDay = resetDate.getFullYear() === now.getFullYear() &&
    resetDate.getMonth() === now.getMonth() &&
    resetDate.getDate() === now.getDate();

  return sameDay ? time : `${resetDate.getDate()}.${resetDate.getMonth() + 1} at ${time}`;
}

function usageBar(window, color, label) {
  const remaining = remainingPercent(window);
  const percent = Number.parseInt(remaining, 10);
  const fillWidth = Number.isFinite(percent) ? percent * 1.2 : 0;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="8" viewBox="0 0 120 8"><rect width="120" height="8" rx="4" fill="${color}" fill-opacity="0.25"/><rect width="${fillWidth}" height="8" rx="4" fill="${color}"/></svg>`;
  const image = `data:image/svg+xml,${encodeURIComponent(svg)}`;

  return `<img src="${image}" alt="${label}: ${remaining} remaining" width="120" height="8">`;
}

function timeBar(count, remainingMs, countdown) {
  const color = count === 5 ? "#e4b372" : "#80c6d6";
  const unitMs = count === 5 ? 3_600_000 : 86_400_000;
  const elapsed = Math.max(0, Math.min(count, count - remainingMs / unitMs));
  const gap = 3;
  const width = (120 - gap * (count - 1)) / count;
  const full = Math.floor(elapsed);
  const fillWidth = Math.min(120, elapsed * width + full * gap);
  const pills = Array.from({ length: count }, (_, i) =>
    `<rect x="${i * (width + gap)}" width="${width}" height="6" rx="3"/>`
  ).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="6" fill="${color}"><g opacity="0.25">${pills}</g><svg width="${fillWidth}" height="6" overflow="hidden">${pills}</svg></svg>`;
  return `<img src="data:image/svg+xml,${encodeURIComponent(svg)}" alt="Reset: ${countdown}" width="120" height="6">`;
}

function windowTooltip(window, label, color, count, now) {
  if (!window) return "";

  const resetsAt = window.resetsAt ?? window.resets_at;
  const reset = new Date(resetsAt * 1000);
  let bar = "";
  let resetText = "time unavailable";
  if (Number.isFinite(resetsAt) && resetsAt > 0 && Number.isFinite(reset.getTime())) {
    const remainingMs = reset - now;
    const countdown = resetCountdown(remainingMs);
    bar = timeBar(count, remainingMs, countdown);
    resetText = remainingMs <= 0 ? "resets now" : `in ${countdown} (resets ${resetOccurrence(reset, now)})`;
  }

  return `\n\n&nbsp;&nbsp;${label}&nbsp;&nbsp;  \n<table width="100%">` +
    `<tr><td>&nbsp;&nbsp;${usageBar(window, color, label)}</td><td align="right"><strong>${remainingPercent(window)} remaining</strong>&nbsp;&nbsp;</td></tr>` +
    `<tr><td>&nbsp;&nbsp;${bar}</td><td align="right">${resetText}&nbsp;&nbsp;</td></tr></table>`;
}

function usageTooltip({ visibleFiveHourWindow, visibleWeeklyWindow }, now = new Date()) {
  const fiveHour = windowTooltip(visibleFiveHourWindow, "5-hour window", "#f59e0b", 5, now);
  const weekly = windowTooltip(visibleWeeklyWindow, "Weekly window", "#40e0d0", 7, now);
  const spacer = '<table width="1"><tr><td width="1" height="4"></td></tr></table>';
  return `${spacer}\n\n&nbsp;&nbsp;**Codex remaining usage**&nbsp;&nbsp;${fiveHour}${weekly}\n\n${spacer}`;
}

module.exports = { usageTooltip };
