#!/usr/bin/env node
/**
 * Generate /blog/happy-hour-today-michigan.html from published venue data.
 *
 * Usage:
 *   node scripts/generate-happy-hour-today.mjs
 *   node scripts/generate-happy-hour-today.mjs --from-api
 *   node scripts/generate-happy-hour-today.mjs --file=scripts/generated/venues-full-2026-12-22.json
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const OUT = path.join(root, "blog", "happy-hour-today-michigan.html");
const CHECKED = "2026-12-22";
const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday"
];
const DAY_POSTS = {
  Sunday: "sunday-happy-hour-michigan",
  Monday: "monday-happy-hour-michigan",
  Tuesday: "tuesday-happy-hour-michigan",
  Wednesday: "wednesday-happy-hour-michigan",
  Thursday: "thursday-happy-hour-michigan",
  Friday: "friday-happy-hour-michigan",
  Saturday: "saturday-happy-hour-michigan"
};

function parseDays(v) {
  let d = v.hh_days;
  if (typeof d === "string") {
    try {
      d = JSON.parse(d);
    } catch {
      d = [];
    }
  }
  return Array.isArray(d) ? d : [];
}
function hasHours(v) {
  return Boolean(String(v.hh_start || "").trim() && String(v.hh_end || "").trim());
}
function toMinutes(t) {
  const m = String(t || "").match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!m) return null;
  let h = +m[1];
  const min = +m[2];
  const ap = m[3].toUpperCase();
  if (ap === "PM" && h !== 12) h += 12;
  if (ap === "AM" && h === 12) h = 0;
  return h * 60 + min;
}
function slug(v) {
  const raw = String(v.spot_path || "").trim();
  if (!raw) return null;
  return (raw.split("/").pop() || "").replace(/\.html$/, "");
}
function deals(v) {
  return (Array.isArray(v.deals) ? v.deals : []).filter(
    (d) => d && !/ask about today/i.test(d)
  );
}
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&rsquo;");
}
function venueLink(v) {
  const s = slug(v);
  const name = esc(v.name);
  return s ? `<a href="/spots/${esc(s)}">${name}</a>` : name;
}
function dealLine(v) {
  const d = deals(v);
  return d.length ? esc(d[0]) : "See spot page for current specials";
}

async function loadVenues() {
  const fromApi = process.argv.includes("--from-api");
  const fileArg = process.argv.find((a) => a.startsWith("--file="));
  const file = fileArg
    ? path.resolve(root, fileArg.slice(7))
    : path.join(root, "scripts/generated/venues-full-2026-12-22.json");

  if (fromApi || !fs.existsSync(file)) {
    const res = await fetch("https://michiganhappyhour.com/api/venues?format=full");
    if (!res.ok) throw new Error(`API ${res.status}`);
    const data = await res.json();
    return data.venues || [];
  }
  return JSON.parse(fs.readFileSync(file, "utf8")).venues || [];
}

function pickEveryDaySamples(everyDay) {
  // Prefer a readable sample per major region; keep all TC but cap total list length in prose by grouping.
  return everyDay.sort(
    (a, b) =>
      String(a.region_name || "").localeCompare(String(b.region_name || "")) ||
      String(a.name).localeCompare(String(b.name))
  );
}

function lateVenues(withHours) {
  return withHours
    .filter((v) => {
      const e = toMinutes(v.hh_end);
      const s = toMinutes(v.hh_start);
      return (e != null && e >= 19 * 60) || (s != null && s >= 17 * 60);
    })
    .sort((a, b) => (toMinutes(b.hh_end) || 0) - (toMinutes(a.hh_end) || 0));
}

function weekendDaytime(withHours) {
  return withHours.filter((v) => {
    const d = parseDays(v);
    const s = toMinutes(v.hh_start);
    return (
      (d.includes("Saturday") || d.includes("Sunday")) &&
      s != null &&
      s < 16 * 60
    );
  });
}

function buildHtml(venues) {
  const published = venues.filter((v) => (v.status || "published") === "published");
  const withHours = published.filter(hasHours);
  const dayCounts = Object.fromEntries(
    DAYS.map((day) => [
      day,
      withHours.filter((v) => parseDays(v).includes(day)).length
    ])
  );
  const everyDay = pickEveryDaySamples(
    withHours.filter((v) => DAYS.every((day) => parseDays(v).includes(day)))
  );
  const late = lateVenues(withHours);
  const weekend = weekendDaytime(withHours);

  const byRegion = {};
  for (const v of everyDay) {
    const r = v.region_name || v.region || v.town || "Other";
    (byRegion[r] ||= []).push(v);
  }

  const dayPicker = DAYS.map((day) => {
    const slugPost = DAY_POSTS[day];
    const n = dayCounts[day];
    return `<li><a href="/blog/${slugPost}"><strong>${day}</strong></a> &mdash; <strong>${n}</strong> published spot${n === 1 ? "" : "s"} with verified start/end times</li>`;
  }).join("\n");

  const everyDaySections = Object.entries(byRegion)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([region, list]) => {
      const items = list
        .map(
          (v) =>
            `<li>${venueLink(v)} (${esc(v.town)}) &mdash; ${esc(v.hh_start)}&ndash;${esc(v.hh_end)}. ${dealLine(v)}.</li>`
        )
        .join("\n");
      return `<h3>${esc(region)} (${list.length})</h3>\n<ul>\n${items}\n</ul>`;
    })
    .join("\n");

  // Late section: pick diverse standouts (not every 7pm end)
  const lateStandouts = [];
  const seenTown = new Set();
  for (const v of late) {
    const key = `${v.town}|${v.name}`;
    if (seenTown.has(v.town) && lateStandouts.length >= 12) continue;
    if (lateStandouts.find((x) => x.name === v.name)) continue;
    // Prefer true late windows / late starts
    const e = toMinutes(v.hh_end);
    const s = toMinutes(v.hh_start);
    const score = (e || 0) + (s && s >= 17 * 60 ? 30 : 0);
    lateStandouts.push({ ...v, _score: score });
  }
  lateStandouts.sort((a, b) => b._score - a._score);
  const latePicks = lateStandouts.slice(0, 14);

  const lateList = latePicks
    .map((v) => {
      const days = parseDays(v);
      const dayTxt =
        days.length === 7
          ? "every day"
          : days.length
            ? days.map((d) => d.slice(0, 3)).join("&ndash;")
            : "see spot page";
      return `<li>${venueLink(v)} (${esc(v.town)}) &mdash; ${esc(v.hh_start)}&ndash;${esc(v.hh_end)} (${dayTxt}). ${dealLine(v)}.</li>`;
    })
    .join("\n");

  // Weekend daytime sample across regions
  const weekendPicks = [];
  const used = new Set();
  for (const v of weekend.sort(
    (a, b) => (toMinutes(a.hh_start) || 99) - (toMinutes(b.hh_start) || 99)
  )) {
    const reg = v.region || v.town;
    if (used.has(reg) && weekendPicks.length >= 10) continue;
    used.add(reg);
    weekendPicks.push(v);
    if (weekendPicks.length >= 12) break;
  }
  const weekendList = weekendPicks
    .map((v) => {
      const days = parseDays(v).filter((d) => d === "Saturday" || d === "Sunday");
      return `<li>${venueLink(v)} (${esc(v.town)}) &mdash; ${esc(v.hh_start)}&ndash;${esc(v.hh_end)} on ${days.join(" &amp; ")}. ${dealLine(v)}.</li>`;
    })
    .join("\n");

  const title =
    "Happy Hours Today in Michigan (2026) | Right Now & Every Day";
  const description = `Who has happy hour today in Michigan? Day-by-day counts from ${withHours.length} verified windows, every-day spots, late finishes, and how to filter live deals on MichiganHappyHour.com. Checked Dec 22, 2026.`;

  const faq = [
    {
      q: "Which Michigan bars have happy hour every day?",
      a: `From our published listings checked ${CHECKED}, ${everyDay.length} spots list verified happy hour start and end times on all seven days of the week. Examples include several Traverse City Front Street stops (such as The Little Fleet, Mama Lu's, and Rare Bird Brewpub), Motor City Wine in Detroit, The Apartment Lounge in Grand Rapids, and Fischer's Happy Hour Tavern in Leland. Browse the full every-day list in this guide or filter by town on the homepage.`
    },
    {
      q: "What time does happy hour usually start in Michigan?",
      a: `Most verified windows start at 3:00 PM or 4:00 PM. Of ${withHours.length} published spots with start and end times, the most common start is 3:00 PM, followed by 4:00 PM. Most windows wrap at 6:00 PM, with a smaller set ending at 7:00 PM or later.`
    },
    {
      q: "Is there happy hour on Sundays in Michigan?",
      a: `Yes, but Sunday is the thinnest weekday in our data: ${dayCounts.Sunday} published spots currently list a verified Sunday window, versus ${dayCounts.Thursday} on Thursday. See our Sunday happy hour roundup and Michigan happy hour laws for legal context on drink specials.`
    },
    {
      q: "How do I find who has happy hour right now?",
      a: `On the Michigan Happy Hour homepage, the day chips default to today and a Happening today strip lists verified windows for the current weekday. Use the Live filter to show spots whose published window includes the current clock time. You can also open a town page such as /towns/detroit or /towns/grand-rapids. Hours change — confirm on the spot page or call ahead.`
    }
  ];

  const faqHtml = faq
    .map(
      (f) => `<details>
<summary>${esc(f.q)}</summary>
<p>${esc(f.a)}</p>
</details>`
    )
    .join("\n");

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a }
    }))
  };

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: title,
    description,
    url: "https://michiganhappyhour.com/blog/happy-hour-today-michigan",
    datePublished: CHECKED,
    dateModified: CHECKED,
    author: { "@type": "Organization", name: "MichiganHappyHour.com" },
    publisher: {
      "@type": "Organization",
      name: "MichiganHappyHour.com",
      url: "https://michiganhappyhour.com"
    },
    image: "https://michiganhappyhour.com/img/hero.jpg"
  };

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
<meta property="og:type" content="article">
<link rel="canonical" href="https://michiganhappyhour.com/blog/happy-hour-today-michigan">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="https://michiganhappyhour.com/img/hero.jpg">
<link rel="stylesheet" href="/css/fonts.css">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<style>*{margin:0;padding:0;box-sizing:border-box}body{font-family:'Inter',-apple-system,sans-serif;background:#F5F7FA;color:#1B2838;-webkit-font-smoothing:antialiased}.sf{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:-0.025em}a{color:#2D6A8F;text-decoration:none}a:hover{color:#E8614D}.w{max-width:800px;margin:0 auto;padding:0 20px}.bc{padding:16px 0;font-size:15px;color:#8AA3B5}.bc a{color:#6B8A9E}.hb{background:#1B2838;padding:20px 0}.hb .w{display:flex;align-items:center;justify-content:space-between}.hb a{color:#E8614D;font-weight:700;font-size:18px}.hb .sn{color:#fff;font-size:20px;font-weight:700}.cd{background:#fff;border-radius:8px;border:1px solid #D8E2EA;padding:28px;margin-bottom:20px}.bt{display:inline-flex;align-items:center;gap:6px;padding:14px 24px;border-radius:8px;font-weight:700;font-size:16px;text-decoration:none}.bp{background:#2D6A8F;color:#fff}.ft{border-top:1px solid #D8E2EA;padding:32px 0;text-align:center;margin-top:40px;color:#8AA3B5;font-size:15px;line-height:2}@media(max-width:600px){.w{padding:0 16px}.cd{padding:20px 18px}}
.prose{font-size:18px;color:#4A6274;line-height:1.8}.prose h2{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;font-size:28px;font-weight:700;color:#1B2838;margin:36px 0 14px;letter-spacing:-0.025em}.prose h3{font-size:20px;font-weight:700;color:#1B2838;margin:24px 0 10px}.prose p{margin-bottom:16px}.prose ul{padding-left:24px;margin-bottom:16px}.prose li{margin-bottom:8px}.prose a{color:#E8614D;font-weight:600}.prose strong{color:#1B2838}
.faq details{border:1px solid #D8E2EA;border-radius:8px;padding:14px 16px;margin-bottom:10px;background:#F8FAFC}.faq summary{font-weight:700;color:#1B2838;cursor:pointer}.faq details p{margin:10px 0 0;font-size:16px;color:#4A6274;line-height:1.6}
</style>
<script type="application/ld+json">${JSON.stringify(articleLd)}</script>
<script type="application/ld+json">${JSON.stringify(faqLd)}</script>
</head>
<body>
<div class="hb"><div class="w"><a href="/" class="sn">Michigan Happy Hour</a><a href="/">&larr; All Spots</a></div></div>
<div class="w">
<div class="bc"><a href="/">Home</a> &rarr; <a href="/blog/">Blog</a> &rarr; Happy Hours Today</div>

<article class="cd" style="max-width:700px;margin:0 auto 40px">
<div style="margin-bottom:24px">
<span style="display:inline-block;font-size:13px;font-weight:700;color:#2D6A8F;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:10px">Today / right now</span>
<h1 class="sf" style="font-size:clamp(26px,5vw,36px);font-weight:800;line-height:1.2;margin-bottom:10px">Happy Hours Today in Michigan</h1>
<div style="font-size:15px;color:#8AA3B5">Updated December 2026 &middot; Checked ${CHECKED} &middot; MichiganHappyHour.com</div>
</div>

<div class="prose">
<p>Searching for <strong>happy hour near me today</strong> or <strong>who has happy hour right now</strong>? This hub points you to real published windows &mdash; not invented specials. We currently list <strong>${published.length}</strong> published Michigan spots; <strong>${withHours.length}</strong> of them have verified happy hour start and end times in our directory.</p>
<p>Day-of-week coverage is uneven: Thursday has the most verified windows (<strong>${dayCounts.Thursday}</strong>), while Sunday has the fewest (<strong>${dayCounts.Sunday}</strong>). Use the day guides below, then jump to a town or city guide for the crawl plan.</p>

<h2>Pick your day</h2>
<p>Each count is the number of published spots with a verified start and end time that include that weekday (data checked ${CHECKED}):</p>
<ul>
${dayPicker}
</ul>

<h2>How to check who has happy hour right now</h2>
<p>On the <a href="/">homepage</a>:</p>
<ul>
<li>Day chips default to <strong>today</strong>. The <strong>Happening today</strong> strip near the top lists verified windows for the current weekday.</li>
<li>Tap the <strong>Live</strong> filter to show only spots whose published window includes the current clock time (and today&rsquo;s weekday).</li>
<li>Filter by region, or open a town page with verified hours &mdash; for example <a href="/towns/detroit">/towns/detroit</a>, <a href="/towns/grand-rapids">/towns/grand-rapids</a>, <a href="/towns/traverse-city">/towns/traverse-city</a>, <a href="/towns/ann-arbor">/towns/ann-arbor</a>, <a href="/towns/lansing">/towns/lansing</a>, or <a href="/towns/kalamazoo">/towns/kalamazoo</a>.</li>
</ul>
<p>City guides for planning: <a href="/blog/detroit-happy-hour-guide">Detroit</a>, <a href="/blog/grand-rapids-happy-hour-guide">Grand Rapids</a>, <a href="/blog/traverse-city-happy-hour-guide">Traverse City</a>, <a href="/blog/ann-arbor-happy-hour-guide">Ann Arbor</a>, <a href="/blog/royal-oak-ferndale-happy-hour-guide">Royal Oak &amp; Ferndale</a>, <a href="/blog/lansing-happy-hour-guide">Lansing</a>, and <a href="/blog/kalamazoo-happy-hour-guide">Kalamazoo</a>.</p>
<p><em>Deals and hours change.</em> Confirm on the spot page or call ahead. Legal background: <a href="/blog/michigan-happy-hour-laws">Michigan happy hour laws</a>.</p>

<h2>Every day of the week</h2>
<p><strong>${everyDay.length}</strong> published spots currently list verified happy hour hours on all seven days. Grouped by region:</p>
${everyDaySections}
<p>More Traverse City daily windows: <a href="/towns/traverse-city">/towns/traverse-city</a> and the <a href="/blog/traverse-city-happy-hour-guide">TC guide</a>. Detroit daily wine window: <a href="/spots/motor-city-wine-detroit">Motor City Wine</a> on the <a href="/regions/detroit">Detroit region</a> list.</p>

<h2>Still going late</h2>
<p>Most Michigan windows end at 6:00 PM. These published listings start at 5:00 PM or later, or run until 7:00 PM or later &mdash; useful when you cannot leave work at 4. Full late-night editorial: <a href="/blog/late-night-happy-hour-michigan">late-night happy hours</a> and the <a href="/collections/best-late-night">late-night collection</a>.</p>
<ul>
${lateList}
</ul>
<p>Also note: some spots publish a separate late-night deal in their description (for example <a href="/spots/bubba-s-traverse-city">Bubba&rsquo;s</a> late wells) even when the main happy hour block ends earlier &mdash; check the spot page.</p>

<h2>Weekend daytime</h2>
<p>Saturday and Sunday are thinner than weekdays (${dayCounts.Saturday} Saturday / ${dayCounts.Sunday} Sunday verified windows). These start before 4:00 PM on a weekend day &mdash; handy for a daytime pour:</p>
<ul>
${weekendList}
</ul>
<p>For the full weekend picture, use the <a href="/blog/saturday-happy-hour-michigan">Saturday</a> and <a href="/blog/sunday-happy-hour-michigan">Sunday</a> guides.</p>

<h2>FAQ</h2>
<div class="faq">
${faqHtml}
</div>

<p style="margin-top:28px">Data pulled from published Michigan Happy Hour listings on ${CHECKED}. Suggest a correction anytime via <a href="/submit/">/submit/</a>.</p>
</div>
</article>

<div style="max-width:700px;margin:0 auto 40px">
<div class="sf" style="font-size:22px;font-weight:700;color:#1B2838;margin-bottom:16px">More from the Blog</div>
<div style="display:grid;gap:12px">
<a href="/blog/friday-happy-hour-michigan" style="display:block;background:#fff;border-radius:8px;border:1px solid #D8E2EA;padding:18px 20px;text-decoration:none"><div style="font-size:18px;font-weight:700;color:#1B2838;margin-bottom:4px">Best Friday Happy Hours</div><div style="font-size:15px;color:#6B8A9E">After-work Friday windows statewide.</div></a>
<a href="/blog/late-night-happy-hour-michigan" style="display:block;background:#fff;border-radius:8px;border:1px solid #D8E2EA;padding:18px 20px;text-decoration:none"><div style="font-size:18px;font-weight:700;color:#1B2838;margin-bottom:4px">Late-Night Happy Hours</div><div style="font-size:15px;color:#6B8A9E">Windows that keep going after dinner.</div></a>
<a href="/blog/flint-happy-hour-guide" style="display:block;background:#fff;border-radius:8px;border:1px solid #D8E2EA;padding:18px 20px;text-decoration:none"><div style="font-size:18px;font-weight:700;color:#1B2838;margin-bottom:4px">Flint Happy Hour Guide</div><div style="font-size:15px;color:#6B8A9E">Vehicle City verified windows, refreshed December 2026.</div></a>
</div>
</div>

<div style="text-align:center;margin:32px 0"><a href="/" class="bt bp" style="font-size:18px;padding:16px 32px">Browse live happy hours</a></div>
<footer class="ft"><div class="sf" style="font-size:18px;font-weight:700;color:#2D6A8F;margin-bottom:6px">Michigan Happy Hour Guide</div>Built by <a href="https://solutionstud.io/">Solution Studio</a><br>Visit our sister site, <a href="https://traversecitywinetour.com">Traverse City Wine Tour</a><br>Listings are community-sourced · Hours and deals may change. <a href="/submit/" style="color:#E8614D">suggest an update</a><br><span style="color:#A8BFCC">&copy; 2026 MichiganHappyHour.com</span></footer>
</div>
<script src="/js/cta-track.js" defer></script>
</body>
</html>
`;
}

async function main() {
  const venues = await loadVenues();
  const html = buildHtml(venues);
  fs.writeFileSync(OUT, html);
  const withHours = venues.filter(
    (v) =>
      (v.status || "published") === "published" &&
      v.hh_start &&
      v.hh_end
  );
  console.log(
    `Wrote ${OUT} from ${venues.length} venues (${withHours.length} with hours)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
