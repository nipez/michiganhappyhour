/**
 * Shared helpers for verified meal deals pages + tests.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../..");

export const DATA_PATH = path.join(root, "data", "verified-meal-deals.json");
export const BASE = "https://michiganhappyhour.com";
export const TACO_TUESDAY_MIN = 3;

export const CITIES = {
  "traverse-city": {
    slug: "traverse-city",
    name: "Traverse City",
    hhBlog: "/blog/traverse-city-happy-hour-guide",
    hhRegion: "/regions/traverse-city",
    hhTown: "/towns/traverse-city"
  },
  "grand-rapids": {
    slug: "grand-rapids",
    name: "Grand Rapids",
    hhBlog: "/blog/grand-rapids-happy-hour-guide",
    hhRegion: "/regions/grand-rapids",
    hhTown: "/towns/grand-rapids"
  },
  detroit: {
    slug: "detroit",
    name: "Detroit",
    hhBlog: "/blog/detroit-happy-hour-guide",
    hhRegion: "/regions/detroit",
    hhTown: "/towns/detroit"
  }
};

export const CATEGORY_LABELS = {
  "burger-deal": "Burger deal",
  "lunch-special": "Lunch special",
  "dinner-special": "Dinner special",
  combo: "Combo",
  "taco-tuesday": "Taco Tuesday",
  "kids-eat-free": "Kids eat free"
};

export const DAY_ORDER = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const DAY_FULL = {
  Sun: "Sunday",
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday"
};

export function loadMealDeals() {
  const raw = JSON.parse(fs.readFileSync(DATA_PATH, "utf8"));
  if (!Array.isArray(raw.deals) || raw.deals.length === 0) {
    throw new Error("verified-meal-deals.json has no deals");
  }
  return raw;
}

export function formatVerifiedDate(iso) {
  const d = String(iso || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "Verified date unknown";
  const [y, m, day] = d.split("-").map(Number);
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec"
  ];
  return `Verified ${months[m - 1]} ${day}, ${y}`;
}

export function formatDays(days) {
  if (!Array.isArray(days) || days.length === 0) return "Days not listed — confirm with venue";
  if (days.length === 7) return "Every day";
  return days.map((d) => DAY_FULL[d] || d).join(", ");
}

export function categoryLabel(cat) {
  return CATEGORY_LABELS[cat] || cat || "Meal deal";
}

export function parsePriceForSchema(price) {
  const s = String(price || "");
  const m = s.match(/\$?\s*(\d+(?:\.\d{1,2})?)/);
  if (!m) return null;
  return m[1];
}

export function isNikisPizza(deal) {
  return /niki'?s\s+pizza/i.test(String(deal.restaurant_name || ""));
}

export function dealsForCity(deals, citySlug) {
  return deals.filter((d) => d.city === citySlug);
}

export function tacoTuesdayCount(deals, citySlug) {
  return deals.filter(
    (d) => d.city === citySlug && d.category === "taco-tuesday"
  ).length;
}

export function shouldPublishTacoTuesday(deals, citySlug) {
  return tacoTuesdayCount(deals, citySlug) >= TACO_TUESDAY_MIN;
}

/** Live /deals/ URLs that belong in the sitemap (excludes thin taco pages). */
export function liveDealPaths(data) {
  const deals = data.deals || [];
  const paths = [
    "/deals/",
    "/deals/traverse-city/",
    "/deals/grand-rapids/",
    "/deals/detroit/",
    "/deals/burger-deals-traverse-city/"
  ];
  for (const slug of Object.keys(CITIES)) {
    if (shouldPublishTacoTuesday(deals, slug)) {
      paths.push(`/deals/taco-tuesday-${slug}/`);
    }
  }
  return paths;
}

export function buildOffer(deal) {
  const descriptionParts = [
    deal.whats_included,
    deal.time_window ? `Window: ${deal.time_window}` : null,
    deal.days && deal.days.length ? `Days: ${formatDays(deal.days)}` : null,
    deal.restrictions || null,
    deal.area_label ? `Area: ${deal.area_label}` : null,
    formatVerifiedDate(deal.verified_date)
  ]
    .filter(Boolean)
    .map((part) => String(part).replace(/[.]+$/g, "").trim())
    .filter(Boolean);

  const offer = {
    "@type": "Offer",
    name: `${deal.deal_title} at ${deal.restaurant_name}`,
    description: descriptionParts.join(". ") + ".",
    category: categoryLabel(deal.category),
    availability: "https://schema.org/InStock",
    priceCurrency: "USD"
  };

  const price = parsePriceForSchema(deal.price);
  if (price) offer.price = price;

  const seller = {
    "@type": "Restaurant",
    name: deal.restaurant_name
  };
  if (deal.area_label) seller.address = deal.area_label;
  if (deal.venue_slug) {
    seller.url = `${BASE}/spots/${deal.venue_slug}/`;
  }
  offer.offeredBy = seller;

  return offer;
}

export function buildItemListSchema(name, deals, pageUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: pageUrl,
    numberOfItems: deals.length,
    itemListElement: deals.map((deal, i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: buildOffer(deal)
    }))
  };
}

export function buildBreadcrumbSchema(items) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url.startsWith("http") ? it.url : `${BASE}${it.url}`
    }))
  };
}

export function assertDealFields(deal, index = 0) {
  const req = [
    "price",
    "whats_included",
    "time_window",
    "verified_date",
    "restaurant_name",
    "deal_title",
    "city",
    "category"
  ];
  for (const key of req) {
    if (deal[key] == null || String(deal[key]).trim() === "") {
      throw new Error(`Deal[${index}] missing ${key}`);
    }
  }
  if (!Array.isArray(deal.days)) {
    throw new Error(`Deal[${index}] days must be an array`);
  }
}

export { root };
