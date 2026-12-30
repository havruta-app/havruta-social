// When the reels of a batch go out: one every two days, 19:30 to 20:30 in Israel, never on Shabbat, a holiday or a day that has a reel.
const ZONE = "Asia/Jerusalem", DAY = 86400000;
const parts = (d) => Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23", weekday: "short" }).formatToParts(d).map((p) => [p.type, p.value]));
/** "2027-01-07" as it is in Israel. */
export const dayIn = (d) => { const p = parts(d); return `${p.year}-${p.month}-${p.day}`; };
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY).toISOString().slice(0, 10);
const weekday = (day) => ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date(`${day}T12:00:00Z`).getUTCDay()];

export function blocked(day, time, windows) {
  const week = (s) => { const [d, t] = s.split(" "); return `${["sun", "mon", "tue", "wed", "thu", "fri", "sat"].indexOf(d)} ${t}`; };
  const now = week(`${weekday(day)} ${time}`), at = `${day}T${time}`;
  return windows.some((w) => (/^\d/.test(w.from) ? at >= w.from && at <= w.to : now >= week(w.from) && now <= week(w.to)));
}
/** taken: days that already have a reel. after: the last day of the batches before. */
export function slots(n, { now = new Date(), taken = [], after = null, windows = [] } = {}) {
  const busy = new Set(taken), out = [];
  let day = addDays(dayIn(now), 1);
  if (after && addDays(after, 2) > day) day = addDays(after, 2);
  for (let i = 0; out.length < n && i < 800; i++) {
    const min = 30 + ((Number(day.replace(/-/g, "")) * 37) % 61), time = `${19 + Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`;
    if (busy.has(day) || blocked(day, time, windows)) { day = addDays(day, 1); continue; }
    out.push({ day, time, weekday: weekday(day) });
    day = addDays(day, 2);
  }
  return out;
}
