/**
 * Homepage title + meta for "happy hour near me" CTR.
 * Count comes from getPublishedVenues() (cached) — never a separate D1 read.
 */

/**
 * @param {number} count published venue count
 * @returns {{ title: string, desc: string, ogTitle: string, countLabel: string }}
 */
export function buildHomeSeo(count) {
  const n = Number.isFinite(count) && count > 0 ? Math.floor(count) : 1270;
  const countLabel = n.toLocaleString("en-US");

  // CTR test: day-intent + city/day framing (keep ≤60).
  let title = "Happy Hour Near Me Today: Michigan Deals by City & Day";
  if (title.length > 60) {
    title = title.slice(0, 60);
  }

  // Lead with today's deals in major metros; keep under ~155 chars.
  let desc =
    `Today's happy hour deals in Detroit, Grand Rapids, Ann Arbor & Traverse City — ${countLabel} MI spots with verified hours, specials & maps by city and day.`;
  if (desc.length > 155) {
    desc = `Today's happy hour deals in Detroit, Grand Rapids, Ann Arbor & Traverse City — ${countLabel} MI spots with verified hours & maps.`;
  }
  if (desc.length > 155) {
    desc = desc.slice(0, 152).replace(/\s+\S*$/, "") + "…";
  }

  return { title, desc, ogTitle: title, countLabel };
}
