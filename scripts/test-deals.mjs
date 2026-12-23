/**
 * Tests for /deals/ meal deals MVP.
 * Run: npm run test:deals
 */
import fs from "fs";
import path from "path";
import {
  loadMealDeals,
  assertDealFields,
  buildOffer,
  buildItemListSchema,
  formatVerifiedDate,
  liveDealPaths,
  shouldPublishTacoTuesday,
  TACO_TUESDAY_MIN,
  CITIES,
  root,
  BASE
} from "./lib/meal-deals.mjs";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const data = loadMealDeals();
assert(data.deals.length === 44, `expected 44 deals, got ${data.deals.length}`);
assert(data.summary?.verified_date === "2026-12-17", "summary verified_date");

data.deals.forEach((deal, i) => {
  assertDealFields(deal, i);
  assert(String(deal.price).trim().length > 0, `deal ${i} price`);
  assert(String(deal.whats_included).trim().length > 0, `deal ${i} inclusions`);
  assert(String(deal.time_window).trim().length > 0, `deal ${i} window`);
  assert(/^\d{4}-\d{2}-\d{2}$/.test(deal.verified_date), `deal ${i} verified_date`);
});

assert(formatVerifiedDate("2026-12-17") === "Verified Dec 17, 2026", "formatVerifiedDate");

const offer = buildOffer(data.deals[0]);
assert(offer["@type"] === "Offer", "Offer type");
assert(offer.priceCurrency === "USD", "currency");
assert(offer.offeredBy?.["@type"] === "Restaurant", "offeredBy Restaurant");
assert(!("aggregateRating" in offer), "no AggregateRating on Offer");
assert(!JSON.stringify(offer).toLowerCase().includes("aggregaterating"), "no AggregateRating string");

const list = buildItemListSchema("Test", data.deals.slice(0, 2), `${BASE}/deals/`);
assert(list["@type"] === "ItemList", "ItemList");
assert(list.itemListElement[0].item["@type"] === "Offer", "ListItem Offer");

const paths = liveDealPaths(data);
assert(paths.includes("/deals/"), "hub in live paths");
assert(paths.includes("/deals/traverse-city/"), "TC city path");
assert(paths.includes("/deals/grand-rapids/"), "GR city path");
assert(paths.includes("/deals/detroit/"), "Detroit city path");
assert(paths.includes("/deals/burger-deals-traverse-city/"), "burger theme path");
assert(
  !paths.some((p) => p.includes("taco-tuesday")),
  "no thin taco tuesday URLs in live sitemap paths"
);

for (const slug of Object.keys(CITIES)) {
  assert(
    !shouldPublishTacoTuesday(data.deals, slug),
    `${slug} should not publish taco tuesday (<${TACO_TUESDAY_MIN})`
  );
}

const requiredFiles = [
  "deals/index.html",
  "deals/traverse-city/index.html",
  "deals/grand-rapids/index.html",
  "deals/detroit/index.html",
  "deals/burger-deals-traverse-city/index.html",
  "blog/fair-price-burger-fries-drink-northern-michigan.html",
  "css/deals.css",
  "data/verified-meal-deals.json"
];

for (const rel of requiredFiles) {
  const full = path.join(root, rel);
  assert(fs.existsSync(full), `missing ${rel}`);
}

const hub = fs.readFileSync(path.join(root, "deals/index.html"), "utf8");
assert(hub.includes("application/ld+json"), "hub has JSON-LD");
assert(hub.includes('"@type":"Offer"') || hub.includes('"@type": "Offer"'), "hub Offer schema");
assert(!/aggregaterating/i.test(hub), "hub no AggregateRating");
assert(hub.includes("Verified Dec 17, 2026"), "hub verified label");
assert(hub.includes("Includes:"), "hub inclusions label");
assert(hub.includes("Today"), "hub today's filter copy");
assert(hub.includes("/submit/"), "hub submit link");
assert(hub.includes("Featured deal") || hub.includes("Feature this meal deal"), "featured monetization slot");
assert(hub.includes("Page sponsor") || hub.includes("$100"), "page sponsor slot");
assert(hub.includes("/sponsor/") || hub.includes("/for-business/"), "monetization CTAs");

const detroit = fs.readFileSync(
  path.join(root, "deals/detroit/index.html"),
  "utf8"
);
assert(/confirm the exact weekday with Niki/i.test(detroit), "Niki's weekday caveat");

const burger = fs.readFileSync(
  path.join(root, "deals/burger-deals-traverse-city/index.html"),
  "utf8"
);
assert(burger.includes("7 Monks"), "burger page has 7 Monks");
assert(burger.includes("$10"), "burger page price");
assert(burger.includes("/blog/fair-price-burger-fries-drink-northern-michigan/"), "burger -> fair price");
assert(burger.includes("/deals/traverse-city/"), "burger -> TC deals");
assert(burger.includes("Submit a Traverse City burger deal"), "burger submit CTA");

const sitemap = fs.readFileSync(path.join(root, "sitemap.xml"), "utf8");
for (const p of paths) {
  assert(sitemap.includes(`https://michiganhappyhour.com${p}`), `sitemap has ${p}`);
}
assert(
  sitemap.includes(
    "https://michiganhappyhour.com/blog/fair-price-burger-fries-drink-northern-michigan"
  ),
  "sitemap has fair-price blog"
);
assert(!sitemap.includes("taco-tuesday-"), "sitemap excludes taco tuesday thin pages");

const homepage = fs.readFileSync(path.join(root, "src/homepage.jsx"), "utf8");
assert(homepage.includes('href="/deals/"'), "homepage nav Meal deals");

console.log("test:deals OK —", data.deals.length, "deals,", paths.length, "live /deals/ URLs");
