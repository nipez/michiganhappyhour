/**
 * Smoke tests: GET /api/submit requires admin; unauthenticated reads leak no PII.
 * POST path shape is unchanged (not exercised against D1 here).
 * Run: node scripts/test-submit-auth.mjs
 */
import { onRequestGet as submitGet } from "../functions/api/submit.js";
import { onRequestGet as statsGet } from "../functions/api/stats.js";

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function mockDb(rows = []) {
  return {
    prepare(sql) {
      const isCount = /COUNT\s*\(/i.test(sql);
      const stmt = {
        bind() {
          return stmt;
        },
        async first() {
          return isCount ? { total: rows.length } : rows[0] || null;
        },
        async all() {
          return { results: rows };
        }
      };
      return stmt;
    }
  };
}

const SAMPLE_SUB = {
  id: 1,
  created_at: "2026-01-01 00:00:00",
  status: "new",
  submission_type: "new_listing",
  name: "Secret Pub",
  town: "Traverse City",
  category: "Bar",
  happy_hour_schedule: "3-6",
  deals: "$5 wells",
  contact_name: "Pat",
  email: "pat@example.com",
  phone: "231-555-0199",
  source: "submit_page"
};

const SAMPLE_EVENT = {
  id: 9,
  created_at: "2026-01-01 00:00:00",
  event_name: "page_view",
  spot_name: null,
  town: null,
  page_type: "home",
  source: null,
  path: "/",
  country: "US",
  city: "Detroit"
};

async function readJson(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return { _raw: text };
  }
}

function leakCheck(body, label) {
  const blob = JSON.stringify(body);
  assert(!blob.includes("pat@example.com"), `${label}: must not leak email`);
  assert(!blob.includes("231-555-0199"), `${label}: must not leak phone`);
  assert(!blob.includes("Secret Pub"), `${label}: must not leak submission name`);
  assert(!/contact_name|\"email\"|\"phone\"/i.test(blob) || !blob.includes("pat@"), `${label}: PII keys`);
}

// --- GET /api/submit: no auth → 401, no data ---
{
  const res = await submitGet({
    request: new Request("https://michiganhappyhour.com/api/submit"),
    env: { ADMIN_PASSWORD: "secret", DB: mockDb([SAMPLE_SUB]) }
  });
  assert(res.status === 401, `unauthenticated GET → 401, got ${res.status}`);
  const body = await readJson(res);
  assert(body.ok === false, "unauthenticated body.ok false");
  leakCheck(body, "unauthenticated GET /api/submit");
  assert(!Array.isArray(body.recent), "unauthenticated must not include recent[]");
}

// --- GET /api/submit: wrong token → 401 ---
{
  const res = await submitGet({
    request: new Request("https://michiganhappyhour.com/api/submit", {
      headers: { Authorization: "Bearer wrong" }
    }),
    env: { ADMIN_PASSWORD: "secret", DB: mockDb([SAMPLE_SUB]) }
  });
  assert(res.status === 401, `bad token → 401, got ${res.status}`);
  leakCheck(await readJson(res), "bad-token GET /api/submit");
}

// --- GET /api/submit: missing ADMIN_PASSWORD → 503 ---
{
  const res = await submitGet({
    request: new Request("https://michiganhappyhour.com/api/submit", {
      headers: { Authorization: "Bearer anything" }
    }),
    env: { DB: mockDb([SAMPLE_SUB]) }
  });
  assert(res.status === 503, `no ADMIN_PASSWORD → 503, got ${res.status}`);
  leakCheck(await readJson(res), "unconfigured GET /api/submit");
}

// --- GET /api/submit: valid admin → 200 with rows ---
{
  const res = await submitGet({
    request: new Request("https://michiganhappyhour.com/api/submit?limit=10", {
      headers: { Authorization: "Bearer secret" }
    }),
    env: { ADMIN_PASSWORD: "secret", DB: mockDb([SAMPLE_SUB]) }
  });
  assert(res.status === 200, `admin GET → 200, got ${res.status}`);
  const body = await readJson(res);
  assert(body.ok === true, "admin body.ok");
  assert(body.total_submissions === 1, "admin total_submissions");
  assert(Array.isArray(body.recent) && body.recent.length === 1, "admin recent rows");
  assert(body.recent[0].email === "pat@example.com", "admin may see email");
}

// --- GET /api/stats: public, no submission PII ---
{
  const res = await statsGet({
    request: new Request("https://michiganhappyhour.com/api/stats"),
    env: {
      DB: {
        prepare(sql) {
          const isSubCount =
            /FROM\s+submissions/i.test(sql) && /COUNT\s*\(/i.test(sql);
          const isEventCount =
            /FROM\s+events/i.test(sql) && /COUNT\s*\(/i.test(sql) && !/GROUP BY/i.test(sql);
          const isGrouped = /GROUP BY/i.test(sql);
          const isRecentEvents = /FROM\s+events/i.test(sql) && /ORDER BY/i.test(sql);
          const stmt = {
            bind() {
              return stmt;
            },
            async first() {
              if (isSubCount) return { total: 3 };
              if (isEventCount) return { total: 1 };
              return { total: 0 };
            },
            async all() {
              if (isGrouped) return { results: [{ event_name: "page_view", count: 1 }] };
              if (isRecentEvents) return { results: [SAMPLE_EVENT] };
              // Must never be queried for submission row PII anymore
              if (/FROM\s+submissions/i.test(sql) && !/COUNT/i.test(sql)) {
                throw new Error("stats must not SELECT submission rows");
              }
              return { results: [] };
            }
          };
          return stmt;
        }
      }
    }
  });
  assert(res.status === 200, `stats GET → 200, got ${res.status}`);
  const body = await readJson(res);
  assert(body.ok === true, "stats ok");
  assert(body.total_submissions === 3, "stats keeps aggregate submission count");
  assert(body.recent_submissions === undefined, "stats must omit recent_submissions");
  leakCheck(body, "public GET /api/stats");
}

console.log("submit-auth ok");
