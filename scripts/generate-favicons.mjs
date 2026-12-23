/**
 * Generate Michigan Happy Hour brand favicons (PNG + multi-size ICO).
 * Palette: navy #1B2838, coral #E8614D, cream foam, blue accent #2D6A8F.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import pngToIco from "to-ico";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

/** Geometric pint mark — readable at 16px and crisp at 192px. */
function brandSvg(size) {
  // Coordinate system is always 0–100; sharp scales to `size`.
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  <rect width="100" height="100" rx="18" fill="#1B2838"/>
  <!-- Pint body -->
  <path d="M32 28 h36 l-4 48 a10 10 0 0 1 -10 8 h-8 a10 10 0 0 1 -10 -8 z" fill="#E8614D"/>
  <!-- Foam head -->
  <path d="M30 28 h40 v8 a8 6 0 0 1 -8 6 h-24 a8 6 0 0 1 -8 -6 z" fill="#F5F7FA"/>
  <circle cx="38" cy="30" r="4.5" fill="#F5F7FA"/>
  <circle cx="50" cy="28" r="5" fill="#F5F7FA"/>
  <circle cx="62" cy="30" r="4.5" fill="#F5F7FA"/>
  <!-- Handle -->
  <path d="M68 38 h6 a10 12 0 0 1 0 24 h-5" fill="none" stroke="#2D6A8F" stroke-width="5" stroke-linecap="round"/>
  <!-- Highlight -->
  <path d="M40 42 v28" fill="none" stroke="#FFFFFF" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round"/>
</svg>`;
}

async function pngAt(size, outPath) {
  const buf = await sharp(Buffer.from(brandSvg(size)))
    .resize(size, size, { fit: "fill" })
    .png({ compressionLevel: 9 })
    .toBuffer();
  fs.writeFileSync(outPath, buf);
  return buf;
}

async function main() {
  const out48 = path.join(root, "favicon-48x48.png");
  const out192 = path.join(root, "favicon-192x192.png");
  const outApple = path.join(root, "apple-touch-icon.png");
  const outIco = path.join(root, "favicon.ico");

  const png16 = await sharp(Buffer.from(brandSvg(16))).resize(16, 16).png().toBuffer();
  const png32 = await sharp(Buffer.from(brandSvg(32))).resize(32, 32).png().toBuffer();
  const png48 = await pngAt(48, out48);
  await pngAt(192, out192);
  await pngAt(180, outApple);

  const ico = await pngToIco([png16, png32, png48]);
  fs.writeFileSync(outIco, ico);

  console.log("Wrote:");
  for (const f of [
    "favicon.ico",
    "favicon-48x48.png",
    "favicon-192x192.png",
    "apple-touch-icon.png"
  ]) {
    const st = fs.statSync(path.join(root, f));
    console.log(`  ${f}  ${st.size} bytes`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
