/**
 * Smoke test for name-intent spot SEO titles/descriptions.
 * Run: node --input-type=module scripts/test-spot-seo.mjs
 *   or: npm run test:spot-seo
 */
import {
  buildSpotSeo,
  guideLinkForRegion
} from "../functions/lib/render-spot-page.js";
import { buildHomeSeo } from "../functions/lib/home-seo.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const prost = buildSpotSeo(
  "Prost Wine Bar & Charcuterie",
  "Bay City",
  "4:00 PM",
  "6:00 PM",
  ["$3 off wine flights", "$5 featured wines", "Charcuterie board specials"],
  "Wine Bar",
  "prost-wine-bar-charcuterie-bay-city",
  ["Tuesday", "Wednesday", "Thursday", "Friday"]
);
assert(prost.title.includes("Prost"), `Prost name: ${prost.title}`);
assert(prost.title.includes("Bay City"), `Prost city: ${prost.title}`);
assert(/Tue-Fri|4-6pm|4pm/.test(prost.title), `Prost schedule: ${prost.title}`);
assert(/Specials \(2027\)/.test(prost.title), `Prost year/specials: ${prost.title}`);
assert(prost.desc.toLowerCase().includes("prost") && prost.desc.includes("Bay City"), `Prost desc: ${prost.desc}`);
assert(prost.desc.includes("$3 off wine") || prost.desc.includes("$5 featured"), `Prost deals: ${prost.desc}`);
assert(prost.title.length <= 65, `Prost title length ${prost.title.length}`);
assert(prost.desc.length <= 158, `Prost desc length ${prost.desc.length}`);

const hopcat = buildSpotSeo(
  "HopCat Detroit",
  "Detroit",
  "3:00 PM",
  "5:30 PM",
  ["50% off select apps", "$4 draft beers", "$6 specialty drinks"],
  "Restaurant",
  "hopcat-detroit-detroit",
  ["Monday", "Tuesday", "Wednesday", "Thursday"]
);
assert(hopcat.title.startsWith("HopCat Detroit Happy Hour"), `HopCat title: ${hopcat.title}`);
assert(!hopcat.title.includes("Detroit Detroit"), `HopCat no double city: ${hopcat.title}`);
assert(/Mon-Thu|3-5:30pm|3pm/.test(hopcat.title), `HopCat schedule: ${hopcat.title}`);
assert(hopcat.desc.includes("$4 draft") || hopcat.desc.includes("50% off"), `HopCat deals in meta: ${hopcat.desc}`);

const rapid = buildSpotSeo(
  "Rapid City Tavern",
  "Rapid City",
  "",
  "",
  ["Ask about today's drink & food specials"],
  "Cocktail Bar",
  "rapid-city-tavern-rapid-city",
  ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
);
assert(rapid.title.includes("Rapid City Tavern"), `Rapid title: ${rapid.title}`);
assert(/Times, Drink Specials & Menu \(2027\)/.test(rapid.title), `Rapid template: ${rapid.title}`);
assert(!rapid.desc.toLowerCase().includes("ask about today"), `Rapid no placeholder deal in meta: ${rapid.desc}`);
assert(/not listed|confirm|location/i.test(rapid.desc), `Rapid graceful fallback: ${rapid.desc}`);

const bar46 = buildSpotSeo(
  "46 Bar",
  "Muskegon",
  "3:00 PM",
  "6:00 PM",
  ["$1 off all drinks", "Discounted appetizers"],
  "Bar",
  "46-bar-muskegon",
  ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
);
assert(bar46.title.includes("46 Bar"), `46 Bar title: ${bar46.title}`);
assert(bar46.title.includes("Muskegon") || /Mon-Fri|3-6pm/.test(bar46.title), `46 Bar city/hours: ${bar46.title}`);

const unicorn = buildSpotSeo(
  "Unicorn Lounge",
  "Lansing",
  "",
  "",
  [],
  "Cocktail Bar",
  "unicorn-lounge-lansing",
  []
);
assert(unicorn.title.includes("Unicorn Bar"), `Unicorn title: ${unicorn.title}`);
assert(unicorn.desc.includes("Unicorn Bar") && unicorn.desc.includes("Lansing"), `Unicorn desc: ${unicorn.desc}`);
assert(/Times, Drink Specials & Menu \(2027\)/.test(unicorn.title), `Unicorn fallback title: ${unicorn.title}`);

// High-impression GSC spots
const shelby = buildSpotSeo(
  "The Shelby",
  "Detroit",
  "5:00 PM",
  "6:00 PM",
  ["$8 old fashioned", "$8 daiquiri", "$8 espresso martini", "$10 beef tartare"],
  "Cocktail Bar",
  "the-shelby-detroit",
  ["Tuesday", "Wednesday", "Thursday"]
);
assert(/The Shelby Detroit Happy Hour:/.test(shelby.title), `Shelby title shape: ${shelby.title}`);
assert(shelby.desc.includes("$8 old fashioned") || shelby.desc.includes("$8 daiquiri"), `Shelby deals: ${shelby.desc}`);

const wineLoft = buildSpotSeo(
  "The Wine Loft, Wine Bar",
  "Kalamazoo",
  "",
  "",
  ["Ask about today's drink & food specials"],
  "Cocktail Bar",
  "the-wine-loft-wine-bar-kalamazoo",
  ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
);
assert(/Times, Drink Specials & Menu \(2027\)/.test(wineLoft.title), `Wine Loft fallback: ${wineLoft.title}`);
assert(!wineLoft.desc.toLowerCase().includes("ask about today"), `Wine Loft no placeholder: ${wineLoft.desc}`);

const timbers = buildSpotSeo(
  "Timbers Bar & Grill",
  "Saginaw",
  "3:00 PM",
  "7:00 PM",
  ["$4 wells", "$3 domestic drafts", "Half-off appetizers"],
  "Restaurant",
  "timbers-bar-grill-saginaw",
  ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
);
assert(timbers.title.includes("Saginaw") || /Mon-Fri/.test(timbers.title), `Timbers city/hours: ${timbers.title}`);
assert(timbers.desc.includes("$4 wells") || timbers.desc.includes("$3 domestic"), `Timbers deals: ${timbers.desc}`);

const dryDock = buildSpotSeo(
  "Dry Dock Bar",
  "Marquette",
  "",
  "",
  ["Ask about today's drink & food specials"],
  "Cocktail Bar",
  "dry-dock-bar-marquette",
  ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
);
assert(/Times, Drink Specials & Menu \(2027\)/.test(dryDock.title), `Dry Dock fallback: ${dryDock.title}`);
assert(!dryDock.desc.toLowerCase().includes("ask about today"), `Dry Dock no placeholder: ${dryDock.desc}`);

// Contextual internal links
const detroitGuide = guideLinkForRegion("detroit");
assert(detroitGuide?.href === "/blog/detroit-happy-hour-guide", `Detroit guide href: ${detroitGuide?.href}`);
const tcGuide = guideLinkForRegion("traverse-city");
assert(tcGuide?.href === "/regions/traverse-city", `TC region href: ${tcGuide?.href}`);
const leelanauGuide = guideLinkForRegion("leelanau");
assert(leelanauGuide?.href === "/regions/traverse-city", `Leelanau → TC region: ${leelanauGuide?.href}`);

const home = buildHomeSeo(1270);
assert(home.title.length >= 55 && home.title.length <= 62, `Home title length ${home.title.length}`);
assert(home.desc.length >= 145 && home.desc.length <= 158, `Home desc length ${home.desc.length}`);
assert(/near me/i.test(home.title), `Home near-me: ${home.title}`);
assert(/Today/i.test(home.title), `Home today: ${home.title}`);
assert(home.desc.includes("1,270"), `Home count: ${home.desc}`);
assert(
  /Detroit/i.test(home.desc) &&
    /Grand Rapids/i.test(home.desc) &&
    /Ann Arbor/i.test(home.desc) &&
    /Traverse City/i.test(home.desc),
  `Home cities: ${home.desc}`
);

console.log("OK spot + home SEO");
console.log("  Prost :", prost.title);
console.log("  HopCat:", hopcat.title);
console.log("  Rapid :", rapid.title);
console.log("  46 Bar:", bar46.title);
console.log("  Unicorn:", unicorn.title);
console.log("  Shelby:", shelby.title);
console.log("  WineLoft:", wineLoft.title);
console.log("  Timbers:", timbers.title);
console.log("  DryDock:", dryDock.title);
console.log("  Home  :", home.title);
console.log("  Home meta:", home.desc);
console.log("  BEFORE→AFTER samples:");
const befores = {
  prost: "Prost Happy Hour | Tue-Fri 4pm-6pm | Bay City",
  wineLoft: "The Wine Loft, Wine Bar Happy Hour Times & Deals | Kalamazoo",
  shelby: "The Shelby Happy Hour | Tue-Thu 5pm-6pm | Detroit",
  timbers: "Timbers Bar & Grill Happy Hour | Mon-Fri 3pm-7pm | Saginaw",
  dryDock: "Dry Dock Bar Happy Hour Times & Deals | Marquette"
};
for (const [k, before] of Object.entries(befores)) {
  const after = { prost, wineLoft, shelby, timbers, dryDock }[k].title;
  console.log(`  ${k}: "${before}" → "${after}"`);
}
