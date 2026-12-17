#!/usr/bin/env node
/**
 * One-shot / idempotent cleanup: replace Google Playfair/Inter, tone down
 * gradient chrome & bubbly cards, swap Fraunces/IBM Plex to self-hosted Inter.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");

const FONT_LINK = `<link rel="stylesheet" href="/css/fonts.css">`;

const GOOGLE_FONT_PATTERNS = [
  /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet">/g,
  /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*\n?<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet">/g,
  /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com"><link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin><link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet">/g,
  /<link href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+" rel="stylesheet">/g,
  /<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">\s*/g,
  /<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>\s*/g
];

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === "node_modules" || ent.name === ".git" || ent.name === "fonts") continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(html|js|jsx|mjs)$/.test(ent.name)) out.push(p);
  }
  return out;
}

function transform(src, file) {
  let s = src;
  const before = s;

  // Skip if already using fonts.css and no Playfair (still run other cleanups)
  for (const re of GOOGLE_FONT_PATTERNS) {
    s = s.replace(re, (m) => {
      if (m.includes("fonts.googleapis.com/css2")) return FONT_LINK;
      return "";
    });
  }
  // Collapse duplicate font links
  while (s.includes(`${FONT_LINK}\n${FONT_LINK}`)) {
    s = s.replace(`${FONT_LINK}\n${FONT_LINK}`, FONT_LINK);
  }
  while (s.includes(`${FONT_LINK}${FONT_LINK}`)) {
    s = s.replace(`${FONT_LINK}${FONT_LINK}`, FONT_LINK);
  }

  // Typography: kill Playfair / Fraunces / IBM Plex
  s = s.replace(/font-family:\s*'Playfair Display',\s*Georgia,\s*serif/g, "font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif");
  s = s.replace(/font-family:\s*"Playfair Display",\s*Georgia,\s*serif/g, "font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif");
  s = s.replace(/font-family:\s*Fraunces,\s*Georgia,\s*serif/g, "font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif");
  s = s.replace(/font-family:\s*'IBM Plex Sans',\s*sans-serif/g, "font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif");
  s = s.replace(/font-family:\s*"IBM Plex Sans",\s*sans-serif/g, "font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif");
  s = s.replace(/\.sf\{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif\}/g, ".sf{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:-0.025em}");
  s = s.replace(/\.serif\{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif\}/g, ".serif{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:-0.025em}");
  // Catch remaining Playfair in .sf blocks that weren't fully replaced
  s = s.replace(/\.sf\{font-family:'Playfair Display',Georgia,serif\}/g, ".sf{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:-0.025em}");
  s = s.replace(/\.serif\{font-family:'Playfair Display',Georgia,serif\}/g, ".serif{font-family:'Inter',-apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:-0.025em}");

  // Gradient buttons → solid
  s = s.replace(/background:\s*linear-gradient\(135deg,\s*#E8614D,\s*#F0806E\)/gi, "background:#E8614D");
  s = s.replace(/background:\s*linear-gradient\(135deg,\s*#2D6A8F,\s*#E8614D\)/gi, "background:#2D6A8F");
  s = s.replace(/background:\s*linear-gradient\(135deg,\s*#1B2838,\s*#2D4A5E\)/gi, "background:#1B2838");
  s = s.replace(/background:\s*linear-gradient\(135deg,\s*#FFF8F3,\s*#EFF6FF\)/gi, "background:#F7F8FA");
  s = s.replace(/background:\s*linear-gradient\(135deg,\s*#EFF6FF,\s*#F5F7FA\)/gi, "background:#F0F4F8");
  s = s.replace(/background:\s*linear-gradient\(180deg,\s*#e8eef3 0%,\s*#f5f7fa 40%,\s*#eef2f5 100%\)/gi, "background:#F5F7FA");

  // JSX object form gradients
  s = s.replace(/background:"linear-gradient\(135deg,#E8614D,#F0806E\)"/g, 'background:"#E8614D"');
  s = s.replace(/background:"linear-gradient\(135deg,#2D6A8F,#E8614D\)"/g, 'background:"#2D6A8F"');
  s = s.replace(/background:"linear-gradient\(135deg,#FFF8F3,#EFF6FF\)"/g, 'background:"#F7F8FA"');
  s = s.replace(/background:isA\?"linear-gradient\(135deg,#2D6A8F,#E8614D\)":"#fff"/g, 'background:isA?"#2D6A8F":"#fff"');

  // Soften cards: radius + shadows in common chrome classes
  s = s.replace(/\.cd\{background:#fff;border-radius:16px;border:1\.5px solid #D8E2EA;padding:28px;margin-bottom:20px;box-shadow:0 2px 12px rgba\(45,106,143,0\.06\)\}/g,
    ".cd{background:#fff;border-radius:8px;border:1px solid #D8E2EA;padding:28px;margin-bottom:20px}");
  s = s.replace(/\.nc\{display:block;background:#fff;border-radius:12px;border:1\.5px solid #D8E2EA;padding:16px 18px;transition:all 0\.2s;text-decoration:none;color:inherit\}/g,
    ".nc{display:block;background:#fff;border-radius:8px;border:1px solid #D8E2EA;padding:16px 18px;transition:border-color .15s;text-decoration:none;color:inherit}");
  s = s.replace(/\.nc:hover\{border-color:#E8614D;box-shadow:0 4px 16px rgba\(232,97,77,0\.1\)\}/g,
    ".nc:hover{border-color:#E8614D}");
  s = s.replace(/\.bg\{display:inline-block;padding:5px 14px;border-radius:20px;font-size:15px;font-weight:600\}/g,
    ".bg{display:inline-block;padding:4px 10px;border-radius:6px;font-size:14px;font-weight:600}");
  s = s.replace(/\.bp\{background:linear-gradient\(135deg,#2D6A8F,#E8614D\);color:#fff\}/g, ".bp{background:#2D6A8F;color:#fff}");
  s = s.replace(/\.bp\{background:#2D6A8F;color:#fff\}/g, ".bp{background:#2D6A8F;color:#fff}");
  s = s.replace(/border-radius:12px;font-weight:700;font-size:16px;text-decoration:none/g,
    "border-radius:8px;font-weight:700;font-size:16px;text-decoration:none");
  s = s.replace(/\.card\{display:block;background:#fff;border:1\.5px solid #D8E2EA;border-radius:14px;padding:16px 18px;transition:border-color \.15s,box-shadow \.15s;color:inherit\}/g,
    ".card{display:block;background:#fff;border:1px solid #D8E2EA;border-radius:8px;padding:16px 18px;transition:border-color .15s;color:inherit}");
  s = s.replace(/\.card:hover\{border-color:#E8614D;box-shadow:0 4px 16px rgba\(232,97,77,0\.1\)\}/g,
    ".card:hover{border-color:#E8614D}");
  s = s.replace(/\.chip\{display:inline-block;padding:10px 16px;border-radius:24px;border:1\.5px solid #D8E2EA;background:#fff;font-size:15px;font-weight:500;color:#4A6274\}/g,
    ".chip{display:inline-block;padding:8px 14px;border-radius:6px;border:1px solid #D8E2EA;background:#fff;font-size:14px;font-weight:500;color:#4A6274}");
  s = s.replace(/border-radius:24px;border:1\.5px solid #D8E2EA/g, "border-radius:6px;border:1px solid #D8E2EA");
  s = s.replace(/border:1\.5px solid #D8E2EA/g, "border:1px solid #D8E2EA");
  s = s.replace(/border:2px solid #D8E2EA/g, "border:1px solid #D8E2EA");
  s = s.replace(/\.ft\{border-top:2px solid #D8E2EA/g, ".ft{border-top:1px solid #D8E2EA");
  s = s.replace(/\.mhh-sponsor\{display:flex;align-items:center;gap:14px;margin:0 0 22px;padding:12px 14px;border:1px solid #D8E2EA;border-radius:12px;background:#fff/g,
    ".mhh-sponsor{display:flex;align-items:center;gap:14px;margin:0 0 22px;padding:12px 14px;border:1px solid #D8E2EA;border-radius:8px;background:#fff");

  // Common footer em-dash cleanup in templates
  s = s.replace(/Hours and deals may change &mdash; /g, "Hours and deals may change. ");
  s = s.replace(/Hours and deals may change — /g, "Hours and deals may change. ");

  // Homepage CSS: kill Playfair in map popup, solid details button, softer cards
  if (file.endsWith("index.html") || file.endsWith("homepage.jsx") || file.endsWith("map/index.html")) {
    s = s.replace(/\.card-actions \.btn-details\{background:linear-gradient\(135deg,#2D6A8F,#E8614D\);color:#fff\}/g,
      ".card-actions .btn-details{background:#2D6A8F;color:#fff}");
    s = s.replace(/\.card-actions \.btn-details\{background:#2D6A8F;color:#fff\}/g,
      ".card-actions .btn-details{background:#2D6A8F;color:#fff}");
    s = s.replace(/\.card-hover:hover\{transform:translateY\(-3px\);box-shadow:0 12px 40px rgba\(45,106,143,0\.15\)!important\}/g,
      ".card-hover:hover{border-color:#E8614D!important}");
    s = s.replace(/\.btn-glow::after\{content:'';position:absolute;top:0;left:-100%;width:100%;height:100%;background:linear-gradient\(90deg,transparent,rgba\(255,255,255,0\.15\),transparent\);animation:shimmer 3s infinite\}/g,
      "");
  }

  if (s === before) return null;
  return s;
}

const files = walk(ROOT);
let changed = 0;
for (const file of files) {
  // Don't rewrite the migration script itself or generated homepage.js yet
  if (file.includes("strip-ai-design-tells.mjs")) continue;
  if (file.endsWith("js/homepage.js")) continue; // rebuilt from jsx
  const src = fs.readFileSync(file, "utf8");
  if (!/Playfair|fonts\.googleapis|Fraunces|IBM Plex|linear-gradient\(135deg|#E8614D,#F0806E|border-radius:16px;border:1\.5px/.test(src) &&
      !/Hours and deals may change &mdash;/.test(src)) {
    // Still try transform for other patterns
  }
  const next = transform(src, file);
  if (next) {
    fs.writeFileSync(file, next);
    changed++;
    console.log("updated", path.relative(ROOT, file));
  }
}
console.log(`Done. ${changed} files updated.`);
