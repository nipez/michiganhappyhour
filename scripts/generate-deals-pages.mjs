#!/usr/bin/env node
/**
 * Generate /deals/ static HTML from data/verified-meal-deals.json.
 *
 * Taco Tuesday pages are only written when a city has >= TACO_TUESDAY_MIN
 * verified taco-tuesday deals.
 *
 * Usage: node scripts/generate-deals-pages.mjs
 */
import fs from "fs";
import path from "path";
import {
  loadMealDeals,
  CITIES,
  DAY_ORDER,
  DAY_FULL,
  CATEGORY_LABELS,
  formatVerifiedDate,
  formatDays,
  categoryLabel,
  isNikisPizza,
  dealsForCity,
  shouldPublishTacoTuesday,
  buildItemListSchema,
  buildBreadcrumbSchema,
  assertDealFields,
  liveDealPaths,
  TACO_TUESDAY_MIN,
  BASE,
  root
} from "./lib/meal-deals.mjs";

function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function venueLink(deal) {
  if (deal.venue_slug) {
    return `<a href="/spots/${esc(deal.venue_slug)}/">${esc(deal.restaurant_name)}</a>`;
  }
  return esc(deal.restaurant_name);
}

function dealCardHtml(deal, { featured = false } = {}) {
  const area = deal.area_label ? ` · <span>${esc(deal.area_label)}</span>` : "";
  const restrictions = deal.restrictions
    ? `<div><strong>Restrictions:</strong> ${esc(deal.restrictions)}</div>`
    : "";
  const nikiNote = isNikisPizza(deal)
    ? `<div class="deal-note">Weekday assignment inferred from the venue site layout — confirm the exact weekday with Niki&rsquo;s before you go.</div>`
    : "";
  const daysLabel =
    deal.days && deal.days.length
      ? formatDays(deal.days)
      : "Days not listed — confirm with venue";

  return `<article class="deal-card${featured ? " featured-slot" : ""}" data-city="${esc(deal.city)}" data-category="${esc(deal.category)}" data-days="${esc((deal.days || []).join(","))}">
  <div>
    <span class="deal-badge">${esc(categoryLabel(deal.category))}</span>
  </div>
  <div class="deal-top">
    <div class="deal-title">${esc(deal.deal_title)}</div>
    <div class="deal-price">${esc(deal.price)}</div>
  </div>
  <div class="deal-venue">${venueLink(deal)}${area}</div>
  <div class="deal-meta">
    <div><strong>Includes:</strong> ${esc(deal.whats_included)}</div>
    <div><strong>When:</strong> ${esc(daysLabel)} · ${esc(deal.time_window)}</div>
    ${restrictions}
  </div>
  ${nikiNote}
  <div class="verified">${esc(formatVerifiedDate(deal.verified_date))}</div>
</article>`;
}

function sponsorSlotsHtml(contextLabel) {
  return `<aside class="sponsor-slot" aria-label="Advertising">
  <div class="label">Advertising · Featured deal</div>
  <h3 class="sf">Feature this meal deal ($79–$129/mo)</h3>
  <p>Paid Featured placements are labeled and kept separate from organic listings. They do not change value ranking.</p>
  <a class="bt ba" href="/for-business/?interest=featured#claim">Feature a deal</a>
  <a class="bt bo" href="/sponsor/" style="margin-left:8px">Sponsor options</a>
</aside>
<aside class="sponsor-slot" aria-label="Page sponsorship">
  <div class="label">Advertising · Page sponsor · $100/mo</div>
  <h3 class="sf">Sponsor ${esc(contextLabel)}</h3>
  <p>One exclusive &ldquo;Sponsored by&rdquo; slot on this page. Clearly marked — never mixed into the value list as an editorial pick.</p>
  <a class="bt bp" href="/sponsor/">Become a page sponsor</a>
</aside>`;
}

function headHtml({ title, description, canonical, schemas = [], extra = "" }) {
  const schemaTags = schemas
    .map((s) => `<script type="application/ld+json">${JSON.stringify(s)}</script>`)
    .join("\n");
  return `<!DOCTYPE html>
<html lang="en">
<head>
<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-4NCRX2Y71B"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-4NCRX2Y71B');
</script>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="https://michiganhappyhour.com/img/hero.jpg">
<meta property="og:site_name" content="Michigan Happy Hour Guide">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canonical)}">
<link rel="canonical" href="${esc(canonical)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="https://michiganhappyhour.com/img/hero.jpg">
<link rel="stylesheet" href="/css/fonts.css">
<link rel="stylesheet" href="/css/deals.css">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
${schemaTags}
${extra}
</head>`;
}

function headerHtml(active = "") {
  const link = (href, label, key) =>
    `<a href="${href}"${active === key ? ' style="color:#fff"' : ""}>${label}</a>`;
  return `<div class="hb"><div class="w">
  <a href="/" class="sn">Michigan Happy Hour</a>
  <div class="nav">
    ${link("/deals/", "Meal deals", "deals")}
    ${link("/blog/", "Blog", "blog")}
    ${link("/map/", "Map", "map")}
    ${link("/for-business/", "For business", "biz")}
  </div>
</div></div>`;
}

function footerHtml() {
  return `<footer class="ft">
  <div class="sf" style="font-size:18px;font-weight:700;color:#2D6A8F;margin-bottom:6px">Michigan Happy Hour Guide</div>
  <a href="/deals/">Meal deals</a> · <a href="/blog/">Blog</a> · <a href="/map/">Map</a> · <a href="/submit/">Submit</a> · <a href="/for-business/">For business</a><br>
  Built by <a href="https://solutionstud.io/">Solution Studio</a><br>
  Visit our sister site, <a href="https://traversecitywinetour.com">Traverse City Wine Tour</a><br>
  Meal deals are staff-verified · Prices change — <a href="/submit/" style="color:#E8614D">submit a meal deal</a><br>
  <span style="color:#A8BFCC">&copy; 2026 MichiganHappyHour.com</span>
</footer>`;
}

function filterControlsHtml({ includeCity = true, categories }) {
  const dayBtns = [
    `<button type="button" class="filter-btn is-active" data-filter="day" data-value="all">All</button>`,
    ...DAY_ORDER.map(
      (d) =>
        `<button type="button" class="filter-btn" data-filter="day" data-value="${d}">${DAY_FULL[d].slice(0, 3)}</button>`
    )
  ].join("\n");

  const cityBtns = includeCity
    ? `<div class="filter-label">City</div>
<div class="filters" id="city-filters">
  <button type="button" class="filter-btn is-active" data-filter="city" data-value="all">All</button>
  ${Object.values(CITIES)
    .map(
      (c) =>
        `<button type="button" class="filter-btn" data-filter="city" data-value="${c.slug}">${esc(c.name)}</button>`
    )
    .join("\n")}
</div>`
    : "";

  const catBtns = `<div class="filter-label">Category</div>
<div class="filters" id="category-filters">
  <button type="button" class="filter-btn is-active" data-filter="category" data-value="all">All</button>
  ${categories
    .map(
      (c) =>
        `<button type="button" class="filter-btn" data-filter="category" data-value="${esc(c)}">${esc(categoryLabel(c))}</button>`
    )
    .join("\n")}
</div>`;

  return `<div class="filter-label">Day</div>
<div class="filters" id="day-filters">${dayBtns}</div>
${cityBtns}
${catBtns}`;
}

function filterScript() {
  return `<script>
(function(){
  var state={day:'all',city:'all',category:'all'};
  function apply(){
    var cards=document.querySelectorAll('.deal-card[data-city]');
    var shown=0;
    cards.forEach(function(card){
      var days=(card.getAttribute('data-days')||'').split(',').filter(Boolean);
      var city=card.getAttribute('data-city');
      var cat=card.getAttribute('data-category');
      var dayOk=state.day==='all'||days.indexOf(state.day)>=0||(days.length===0&&state.day==='all');
      if(state.day!=='all'&&days.length===0) dayOk=false;
      var cityOk=state.city==='all'||city===state.city;
      var catOk=state.category==='all'||cat===state.category;
      var ok=dayOk&&cityOk&&catOk;
      card.style.display=ok?'':'none';
      if(ok) shown++;
    });
    var empty=document.getElementById('deals-empty');
    var count=document.getElementById('deals-count');
    if(empty) empty.style.display=shown?'none':'block';
    if(count) count.textContent=shown+(shown===1?' deal':' deals');
  }
  document.querySelectorAll('.filter-btn').forEach(function(btn){
    btn.addEventListener('click',function(){
      var key=btn.getAttribute('data-filter');
      var val=btn.getAttribute('data-value');
      state[key]=val;
      var group=btn.parentElement;
      group.querySelectorAll('.filter-btn').forEach(function(b){b.classList.remove('is-active');});
      btn.classList.add('is-active');
      apply();
    });
  });
  // Default day filter to today on hub when available
  var root=document.getElementById('deals-root');
  if(root&&root.getAttribute('data-default-today')==='1'){
    var map=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    var today=map[new Date().getDay()];
    var btn=document.querySelector('#day-filters .filter-btn[data-value="'+today+'"]');
    if(btn){btn.click();}
  }
  apply();
})();
</script>`;
}

function writePage(relPath, html) {
  const full = path.join(root, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html);
  console.log("Wrote", relPath);
}

function uniqueCategories(deals) {
  const set = new Set(deals.map((d) => d.category).filter(Boolean));
  return [...set].sort();
}

function generateHub(data) {
  const deals = data.deals;
  deals.forEach(assertDealFields);
  const schemas = [
    buildBreadcrumbSchema([
      { name: "Home", url: "/" },
      { name: "Meal deals", url: "/deals/" }
    ]),
    buildItemListSchema("Michigan meal deals", deals, `${BASE}/deals/`)
  ];
  const cats = uniqueCategories(deals);
  const cards = deals.map((d) => dealCardHtml(d)).join("\n");
  const cityCards = Object.values(CITIES)
    .map((c) => {
      const n = dealsForCity(deals, c.slug).length;
      return `<a class="city-card" href="/deals/${c.slug}/"><div class="name">${esc(c.name)}</div><div class="count">${n} verified meal deals</div></a>`;
    })
    .join("\n");

  const html = `${headHtml({
    title: "Michigan Meal Deals (2026) | Lunch Specials, Combos & Theme Nights",
    description:
      "Verified Michigan meal deals in Traverse City, Grand Rapids, and Detroit — priced lunch specials, burger nights, and combos with inclusions, days, and last-checked dates.",
    canonical: `${BASE}/deals/`,
    schemas
  })}
<body>
${headerHtml("deals")}
<div class="w" id="deals-root" data-default-today="1">
  <div class="bc"><a href="/">Home</a> &rarr; Meal deals</div>
  <h1 class="sf" style="font-size:clamp(28px,5vw,40px);margin:8px 0 12px">Michigan meal deals</h1>
  <p class="lead">Priced, recurring food specials — lunch windows, burger nights, combos, and theme nights — verified on restaurant sites. Not a full menu dump.</p>

  <div class="value-box">
    <h2 class="sf">How we define value</h2>
    <p>A listing here is a <strong>specific deal</strong>: a stated price (or clear free rule), what you get, the day and time window, and any restrictions. We show the date we last checked it. Line-item happy hour snacks and unpriced &ldquo;ask about specials&rdquo; copy stay off this list. Prefer deals that look like a real meal — protein plus a side or drink — over the cheapest single item on a menu.</p>
    <p style="margin-top:10px"><a href="/blog/fair-price-burger-fries-drink-northern-michigan/">What locals called a fair burger-fries-drink price in northern Michigan</a> · <a href="/submit/">Submit a meal deal</a></p>
  </div>

  <h2 class="sf" style="font-size:22px;margin-bottom:4px">Cities</h2>
  <div class="city-grid">${cityCards}</div>
  <p style="margin-bottom:20px;font-size:15px;color:#4A6274">Theme page: <a href="/deals/burger-deals-traverse-city/">Burger deals in Traverse City</a>. Taco Tuesday city pages publish automatically once a city has at least ${TACO_TUESDAY_MIN} verified priced Taco Tuesday deals.</p>

  ${sponsorSlotsHtml("Michigan meal deals")}

  <h2 class="sf" style="font-size:24px;margin:28px 0 4px">Today&rsquo;s meal deals</h2>
  <p style="font-size:15px;color:#6B8A9E;margin-bottom:8px">Filter by day, city, or category. <span id="deals-count">${deals.length} deals</span> shown.</p>
  ${filterControlsHtml({ includeCity: true, categories: cats })}
  <div id="deals-list" style="margin-top:20px">${cards}</div>
  <div id="deals-empty" class="empty" style="display:none">No verified deals match these filters. Try another day or city, or <a href="/submit/">submit a meal deal</a>.</div>

  ${footerHtml()}
</div>
${filterScript()}
<script src="/js/cta-track.js" defer></script>
</body>
</html>`;
  writePage("deals/index.html", html);
}

function generateCityPage(data, citySlug) {
  const city = CITIES[citySlug];
  const deals = dealsForCity(data.deals, citySlug);
  deals.forEach(assertDealFields);
  const cats = uniqueCategories(deals);
  const schemas = [
    buildBreadcrumbSchema([
      { name: "Home", url: "/" },
      { name: "Meal deals", url: "/deals/" },
      { name: city.name, url: `/deals/${citySlug}/` }
    ]),
    buildItemListSchema(
      `${city.name} meal deals`,
      deals,
      `${BASE}/deals/${citySlug}/`
    )
  ];
  const cards = deals.map((d) => dealCardHtml(d)).join("\n");
  const themeLinks =
    citySlug === "traverse-city"
      ? `<p style="margin:12px 0 0;font-size:15px"><a href="/deals/burger-deals-traverse-city/">Burger deals in Traverse City</a> · <a href="/blog/fair-price-burger-fries-drink-northern-michigan/">Fair-price burger article</a></p>`
      : "";

  const html = `${headHtml({
    title: `${city.name} Meal Deals (2026) | Verified Lunch & Dinner Specials`,
    description: `Verified meal deals in ${city.name} — priced lunch specials, combos, and theme nights with inclusions, days, and last-checked dates. ${deals.length} deals as of Dec 2026.`,
    canonical: `${BASE}/deals/${citySlug}/`,
    schemas
  })}
<body>
${headerHtml("deals")}
<div class="w">
  <div class="bc"><a href="/">Home</a> &rarr; <a href="/deals/">Meal deals</a> &rarr; ${esc(city.name)}</div>
  <h1 class="sf" style="font-size:clamp(28px,5vw,40px);margin:8px 0 12px">${esc(city.name)} meal deals</h1>
  <p class="lead">${deals.length} verified priced meal deals. Cross-check happy hour drink specials on the <a href="${city.hhBlog}">${esc(city.name)} happy hour guide</a> or <a href="${city.hhRegion}">region listings</a>.</p>
  ${themeLinks}

  ${sponsorSlotsHtml(`${city.name} meal deals`)}

  <h2 class="sf" style="font-size:22px;margin:24px 0 8px">Filter deals</h2>
  <p style="font-size:15px;color:#6B8A9E;margin-bottom:8px"><span id="deals-count">${deals.length} deals</span> shown.</p>
  ${filterControlsHtml({ includeCity: false, categories: cats })}
  <div id="deals-list" style="margin-top:20px">${cards}</div>
  <div id="deals-empty" class="empty" style="display:none">No verified deals match these filters. <a href="/submit/">Submit a meal deal</a>.</div>

  <div class="value-box" style="margin-top:28px">
    <h2 class="sf">Know a deal we missed?</h2>
    <p>Owners and locals can <a href="/submit/">submit a meal deal</a> with price, inclusions, days, and a source. We verify before publishing.</p>
  </div>

  ${footerHtml()}
</div>
${filterScript()}
<script src="/js/cta-track.js" defer></script>
</body>
</html>`;
  writePage(`deals/${citySlug}/index.html`, html);
}

function generateBurgerDealsTc(data) {
  const deals = data.deals.filter(
    (d) => d.city === "traverse-city" && d.category === "burger-deal"
  );
  deals.forEach(assertDealFields);
  const schemas = [
    buildBreadcrumbSchema([
      { name: "Home", url: "/" },
      { name: "Meal deals", url: "/deals/" },
      { name: "Traverse City", url: "/deals/traverse-city/" },
      {
        name: "Burger deals",
        url: "/deals/burger-deals-traverse-city/"
      }
    ]),
    buildItemListSchema(
      "Traverse City burger deals under $15",
      deals,
      `${BASE}/deals/burger-deals-traverse-city/`
    )
  ];
  const cards = deals.map((d) => dealCardHtml(d)).join("\n");

  const html = `${headHtml({
    title: "Traverse City Burger Deals Under $15 (2026) | Verified",
    description:
      "Verified Traverse City burger deals under $15. Right now: 7 Monks Burger Mondays — Greasy Spoon Double Smash with fries for $10. Submit more local combos.",
    canonical: `${BASE}/deals/burger-deals-traverse-city/`,
    schemas
  })}
<body>
${headerHtml("deals")}
<div class="w">
  <div class="bc"><a href="/">Home</a> &rarr; <a href="/deals/">Meal deals</a> &rarr; <a href="/deals/traverse-city/">Traverse City</a> &rarr; Burger deals</div>
  <h1 class="sf" style="font-size:clamp(28px,5vw,40px);margin:8px 0 12px">Traverse City burger deals under $15</h1>
  <p class="lead">We only list burger meal deals we could re-verify on a restaurant site. As of Dec 17, 2026, that is <strong>one</strong> under-$15 deal. We are not padding this page with unverified tips.</p>

  <div class="value-box">
    <p>For context on what locals called a fair burger, fries, and drink price, read <a href="/blog/fair-price-burger-fries-drink-northern-michigan/">the fair-price article</a>. Full meal-deal list: <a href="/deals/traverse-city/">Traverse City meal deals</a>.</p>
  </div>

  ${sponsorSlotsHtml("Traverse City burger deals")}

  <h2 class="sf" style="font-size:22px;margin:8px 0 12px">Verified burger deals</h2>
  ${cards || `<div class="empty">No verified burger deals yet.</div>`}

  <div class="cd" style="margin-top:24px">
    <h2 class="sf" style="font-size:20px;margin-bottom:8px">Submit a Traverse City burger deal</h2>
    <p style="font-size:16px;color:#4A6274;line-height:1.55;margin-bottom:14px">If you run (or just paid for) a burger + fries combo with a posted price, send the day, window, inclusions, and a menu or specials link. We check it before it goes live.</p>
    <a class="bt ba" href="/submit/">Submit a Traverse City burger deal</a>
  </div>

  ${footerHtml()}
</div>
<script src="/js/cta-track.js" defer></script>
</body>
</html>`;
  writePage("deals/burger-deals-traverse-city/index.html", html);
}

/**
 * Template for /deals/taco-tuesday-{city}/ — only written when threshold met.
 */
function generateTacoTuesdayPage(data, citySlug) {
  if (!shouldPublishTacoTuesday(data.deals, citySlug)) {
    const count = data.deals.filter(
      (d) => d.city === citySlug && d.category === "taco-tuesday"
    ).length;
    console.log(
      `Skip /deals/taco-tuesday-${citySlug}/ (${count} < ${TACO_TUESDAY_MIN} verified)`
    );
    // Remove stale page if present from a prior run
    const dir = path.join(root, "deals", `taco-tuesday-${citySlug}`);
    if (fs.existsSync(dir)) {
      fs.rmSync(dir, { recursive: true, force: true });
      console.log(`Removed stale ${dir}`);
    }
    return false;
  }

  const city = CITIES[citySlug];
  const deals = data.deals.filter(
    (d) => d.city === citySlug && d.category === "taco-tuesday"
  );
  const schemas = [
    buildBreadcrumbSchema([
      { name: "Home", url: "/" },
      { name: "Meal deals", url: "/deals/" },
      { name: city.name, url: `/deals/${citySlug}/` },
      {
        name: "Taco Tuesday",
        url: `/deals/taco-tuesday-${citySlug}/`
      }
    ]),
    buildItemListSchema(
      `Taco Tuesday in ${city.name}`,
      deals,
      `${BASE}/deals/taco-tuesday-${citySlug}/`
    )
  ];
  const cards = deals.map((d) => dealCardHtml(d)).join("\n");
  const html = `${headHtml({
    title: `Taco Tuesday in ${city.name} (2026) | Verified Meal Deals`,
    description: `Verified Taco Tuesday meal deals in ${city.name} with prices, inclusions, and last-checked dates.`,
    canonical: `${BASE}/deals/taco-tuesday-${citySlug}/`,
    schemas
  })}
<body>
${headerHtml("deals")}
<div class="w">
  <div class="bc"><a href="/">Home</a> &rarr; <a href="/deals/">Meal deals</a> &rarr; <a href="/deals/${citySlug}/">${esc(city.name)}</a> &rarr; Taco Tuesday</div>
  <h1 class="sf" style="font-size:clamp(28px,5vw,40px);margin:8px 0 12px">Taco Tuesday in ${esc(city.name)}</h1>
  <p class="lead">${deals.length} verified priced Taco Tuesday deals. <a href="/deals/${citySlug}/">All ${esc(city.name)} meal deals</a>.</p>
  ${sponsorSlotsHtml(`${city.name} Taco Tuesday`)}
  ${cards}
  ${footerHtml()}
</div>
<script src="/js/cta-track.js" defer></script>
</body>
</html>`;
  writePage(`deals/taco-tuesday-${citySlug}/index.html`, html);
  return true;
}

function main() {
  const data = loadMealDeals();
  data.deals.forEach(assertDealFields);
  generateHub(data);
  for (const slug of Object.keys(CITIES)) {
    generateCityPage(data, slug);
    generateTacoTuesdayPage(data, slug);
  }
  generateBurgerDealsTc(data);
  console.log("Live sitemap paths:", liveDealPaths(data).join(", "));
}

main();
