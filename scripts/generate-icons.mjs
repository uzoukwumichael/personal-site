// Generates the PWA / touch icons from a single vector mark so every size
// stays in sync. Run with: npm run icons
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const outDir = path.resolve('public/icons');
fs.mkdirSync(outDir, { recursive: true });

/**
 * Full-bleed ink tile with the "UM." mark. The mark sits inside the central
 * ~80% safe zone so the same artwork works for "any" and "maskable" purposes.
 */
function svg(scale = 1) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#181510"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M108 166 V262 C108 310 136 334 166 334 C196 334 224 310 224 262 V166" fill="none" stroke="#f6f1e6" stroke-width="34" stroke-linecap="square" stroke-linejoin="round"/>
    <path d="M252 334 V166 L312 282 L372 166 V334" fill="none" stroke="#f6f1e6" stroke-width="34" stroke-linecap="square" stroke-linejoin="miter" stroke-miterlimit="6"/>
    <circle cx="414" cy="334" r="17" fill="#df4b26"/>
  </g>
</svg>`;
}

const targets = [
  { file: 'icon-192.png', size: 192, scale: 1 },
  { file: 'icon-512.png', size: 512, scale: 1 },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.86 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
];

for (const { file, size, scale } of targets) {
  const buffer = Buffer.from(svg(scale));
  const out = path.join(outDir, file);
  await sharp(buffer, { density: 384 }).resize(size, size).png({ compressionLevel: 9 }).toFile(out);
  const meta = await sharp(out).metadata();
  console.log(`${file}: ${meta.width}x${meta.height}, ${fs.statSync(out).size} bytes`);
}

// A small 32px favicon PNG for browsers that ignore SVG icons.
const fav32 = path.join(outDir, 'favicon-32.png');
await sharp(Buffer.from(svg(1)), { density: 384 }).resize(32, 32).png({ compressionLevel: 9 }).toFile(fav32);
console.log(`favicon-32.png: ${fs.statSync(fav32).size} bytes`);
