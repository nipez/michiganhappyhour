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

  // ~55–62 chars: near-me + Michigan + verified hours intent.
  let title = "Happy Hour Near Me Today: Michigan Hours & Drink Specials";
  if (title.length > 62) {
    title = title.slice(0, 62);
  }

  // ~145–158 chars: lead with count + verified hours/specials + major cities.
  let desc = `Find happy hour near you in Michigan — ${countLabel} bars with verified hours, drink & food specials, plus maps for Detroit, Grand Rapids, Ann Arbor & Traverse City.`;
  if (desc.length > 158) {
    desc = `Happy hour near me in Michigan: ${countLabel} spots with verified times, drink specials & maps across Detroit, Grand Rapids, Ann Arbor & Traverse City.`;
  }
  if (desc.length > 158) {
    desc = desc.slice(0, 157).replace(/\s+\S*$/, "") + "…";
  }

  return { title, desc, ogTitle: title, countLabel };
}
