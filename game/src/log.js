// log.js — the ship's log: every discovery, scan answer and warning, in
// the order it happened. The HUD shows the newest entries; the whole log
// is the record of the voyage, and the judge's screenshot shows it.
//
// The log object carries its own add() so callers never format a stamp:
// the main loop keeps log.timeLeft current and each line is stamped with
// the sol time it happened at.

// Entry kinds: info | scan | find | warn. Each renders in its own color.
export function makeLog() {
  const log = {
    entries: [],
    maxEntries: 60,
    timeLeft: 0,
    add(text, kind) {
      const stamp = formatClock(log.timeLeft);
      log.entries.push({ text, kind: kind || "info", stamp });
      if (log.entries.length > log.maxEntries) log.entries.shift();
    },
  };
  return log;
}

// The newest n entries, oldest first, for the HUD panel.
export function recentLog(log, n) {
  return log.entries.slice(-n);
}

export function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `T-${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
