#!/usr/bin/env node
/*
  Generates all icon formats from the source logo.
  Requires: sharp (install with: npm i -D sharp)
*/
const fs = require('fs');
const path = require('path');

async function ensureDir(p) {
  await fs.promises.mkdir(p, { recursive: true });
}

async function main() {
  const sharp = require('sharp');
  const root = process.cwd();
  const srcLogo = path.join(root, 'new-logo.png');
  const outDir = path.join(root, 'src', 'assets');

  try {
    await fs.promises.access(srcLogo, fs.constants.R_OK);
  } catch (e) {
    console.error('[icons] Source logo not found:', srcLogo);
    console.error('[icons] Please ensure new-logo.png exists in the project root.');
    process.exit(1);
  }

  await ensureDir(outDir);
  const logoBuffer = await fs.promises.readFile(srcLogo);

  // All the icon sizes we need
  const tasks = [
    // Favicons
    { file: 'favicon-16x16.png', size: 16 },
    { file: 'favicon-32x32.png', size: 32 },
    { file: 'favicon-48x48.png', size: 48 },
    
    // Apple touch icons
    { file: 'apple-touch-icon.png', size: 180 },
    { file: 'apple-touch-icon-precomposed.png', size: 180 },
    
    // Android/PWA
    { file: 'icon-192x192.png', size: 192 },
    { file: 'icon-512x512.png', size: 512 },
    
    // README / Footer logo
    { file: 'logo-footer.png', size: 64 },
    { file: 'logo-readme.png', size: 200 },
  ];

  const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
    <defs>
      <linearGradient id="bg" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stop-color="#fefbff"/>
        <stop offset="1" stop-color="#fff1f2"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="50%" r="50%">
        <stop offset="0" stop-color="#fecdd3" stop-opacity="0.7"/>
        <stop offset="1" stop-color="#fecdd3" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <circle cx="1065" cy="72" r="260" fill="url(#glow)"/>
    <circle cx="82" cy="574" r="230" fill="url(#glow)"/>
    <rect x="52" y="52" width="1096" height="526" rx="38" fill="#ffffff" fill-opacity="0.55" stroke="#fecdd3" stroke-width="3"/>
    <image href="data:image/png;base64,${logoBuffer.toString('base64')}" x="114" y="176" width="250" height="250"/>
    <text x="414" y="270" font-family="Arial, Helvetica, sans-serif" font-size="88" font-weight="800" fill="#1f2937">Berry House</text>
    <text x="418" y="352" font-family="Arial, Helvetica, sans-serif" font-size="36" font-weight="500" fill="#4b5563">Thoughtful websites, writing, and education</text>
    <text x="418" y="404" font-family="Arial, Helvetica, sans-serif" font-size="36" font-weight="500" fill="#4b5563">for the independent web.</text>
    <text x="418" y="488" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#dc2626">berryhouse.ca</text>
  </svg>`;
  await sharp(Buffer.from(ogSvg))
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .resize(1200, 630)
    .toFile(path.join(outDir, 'og-default.png'));
  console.log('[icons] ✓ Generated:', path.relative(root, path.join(outDir, 'og-default.png')));

  for (const t of tasks) {
    const outPath = path.join(outDir, t.file);
    let pipeline = sharp(logoBuffer, { density: 300 });
    
    if (t.width && t.height) {
      // For OG image with specific dimensions
      pipeline = pipeline.resize(t.width, t.height, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 1 }
      });
    } else {
      // Square images
      pipeline = pipeline.resize(t.size, t.size, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 0 }
      });
    }
    
    await pipeline
      .png({ compressionLevel: 9, adaptiveFiltering: true })
      .toFile(outPath);
    
    console.log('[icons] ✓ Generated:', path.relative(root, outPath));
  }
  

  // Write a real ICO container with PNG-compressed entries. Modern browsers
  // support PNG payloads inside ICO; simply renaming a PNG is not a valid ICO.
  const icoPngs = [];
  for (const size of [16, 32, 48]) {
    const png = await sharp(logoBuffer, { density: 300 })
      .resize(size, size, {
        fit: 'contain',
        background: { r: 255, g: 255, b: 255, alpha: 0 }
      })
      .png({ compressionLevel: 9 })
      .toBuffer();
    icoPngs.push({ size, png });
  }

  const headerLength = 6 + (icoPngs.length * 16);
  let offset = headerLength;
  const header = Buffer.alloc(headerLength);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(icoPngs.length, 4);
  icoPngs.forEach(({ size, png }, index) => {
    const entry = 6 + (index * 16);
    header.writeUInt8(size === 256 ? 0 : size, entry);
    header.writeUInt8(size === 256 ? 0 : size, entry + 1);
    header.writeUInt8(0, entry + 2); // no palette
    header.writeUInt8(0, entry + 3); // reserved
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  const icoPath = path.join(outDir, 'favicon.ico');
  await fs.promises.writeFile(icoPath, Buffer.concat([header, ...icoPngs.map(({ png }) => png)]));
  console.log('[icons] ✓ Generated:', path.relative(root, icoPath));

  console.log('\n[icons] ✅ All icons generated successfully!');
}

main().catch((err) => {
  console.error('[icons] ❌ Error:', err.message);
  process.exit(1);
});
