#!/usr/bin/env node
/*
  Generate responsive AVIF/WebP/JPEG derivatives for portfolio and showcase
  screenshots. Source PNGs stay in src/assets/screenshots; generated files are
  written under _site as build artifacts, not source data.
*/

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const WIDTHS = [480, 960];
const FORMATS = [
  { extension: 'avif', options: { quality: 52, effort: 4 } },
  { extension: 'webp', options: { quality: 78 } },
  { extension: 'jpg', options: { quality: 82, mozjpeg: true } },
];

const IMAGE_SETS = [
  {
    name: 'portfolio',
    sourceDir: path.join(__dirname, '..', 'src', 'assets', 'screenshots'),
    outputDir: path.join(__dirname, '..', '_site', 'assets', 'screenshots', 'generated'),
    suffix: '-live.png',
    outputFile: (slug, width, extension) => `${slug}-live-${width}.${extension}`,
    pruneDir: path.join(__dirname, '..', '_site', 'assets', 'screenshots'),
    pruneFile: (fileName) => fileName.endsWith('-live.png'),
  },
  {
    name: 'showcase',
    sourceDir: path.join(__dirname, '..', 'src', 'assets', 'screenshots', 'showcase'),
    outputDir: path.join(__dirname, '..', '_site', 'assets', 'screenshots', 'showcase', 'generated'),
    suffix: '.png',
    outputFile: (slug, width, extension) => `${slug}-${width}.${extension}`,
    pruneDir: path.join(__dirname, '..', '_site', 'assets', 'screenshots', 'showcase'),
    pruneFile: (fileName) => fileName.endsWith('.png'),
  },
];

async function exists(filePath) {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function isFresh(outputPath, sourceStat) {
  try {
    const outputStat = await fs.promises.stat(outputPath);
    return outputStat.mtimeMs >= sourceStat.mtimeMs && outputStat.size > 0;
  } catch {
    return false;
  }
}

async function writeVariant(inputPath, outputPath, width, format) {
  const tmpPath = `${outputPath}.tmp`;
  let pipeline = sharp(inputPath).resize({ width, withoutEnlargement: true });

  if (format.extension === 'jpg') {
    pipeline = pipeline.flatten({ background: '#ffffff' }).jpeg(format.options);
  } else if (format.extension === 'webp') {
    pipeline = pipeline.webp(format.options);
  } else {
    pipeline = pipeline.avif(format.options);
  }

  await pipeline.toFile(tmpPath);
  await fs.promises.rename(tmpPath, outputPath);
}

async function processImage(set, fileName) {
  const inputPath = path.join(set.sourceDir, fileName);
  const slug = fileName.slice(0, -set.suffix.length);
  const sourceStat = await fs.promises.stat(inputPath);
  const jobs = [];

  for (const width of WIDTHS) {
    for (const format of FORMATS) {
      jobs.push({
        width,
        format,
        outputPath: path.join(set.outputDir, set.outputFile(slug, width, format.extension)),
      });
    }
  }

  let generated = 0;
  let skipped = 0;
  await Promise.all(jobs.map(async (job) => {
    if (await isFresh(job.outputPath, sourceStat)) {
      skipped += 1;
      return;
    }
    await writeVariant(inputPath, job.outputPath, job.width, job.format);
    generated += 1;
  }));

  return { slug, generated, skipped };
}

async function processSet(set) {
  if (!(await exists(set.sourceDir))) {
    throw new Error(`${set.name} screenshot source directory not found: ${set.sourceDir}`);
  }

  await fs.promises.mkdir(set.outputDir, { recursive: true });
  const files = (await fs.promises.readdir(set.sourceDir, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && entry.name.endsWith(set.suffix))
    .map((entry) => entry.name)
    .sort();

  if (!files.length) {
    console.warn(`[responsive-images] No ${set.name} *${set.suffix} screenshots found.`);
    return { generated: 0, skipped: 0, staleVariants: 0, pruned: 0, files: 0 };
  }

  let cursor = 0;
  const workerCount = Math.min(3, files.length);
  const results = [];
  async function worker() {
    while (cursor < files.length) {
      const fileName = files[cursor++];
      results.push(await processImage(set, fileName));
    }
  }

  await Promise.all(Array.from({ length: workerCount }, worker));

  const generated = results.reduce((sum, result) => sum + result.generated, 0);
  const skipped = results.reduce((sum, result) => sum + result.skipped, 0);

  // Remove derivatives for screenshots that are no longer active source files.
  // They are build artifacts and can always be regenerated from the archived
  // source screenshot if a portfolio entry is restored.
  const expectedOutputs = new Set();
  for (const fileName of files) {
    const slug = fileName.slice(0, -set.suffix.length);
    for (const width of WIDTHS) {
      for (const format of FORMATS) {
        expectedOutputs.add(set.outputFile(slug, width, format.extension));
      }
    }
  }
  let staleVariants = 0;
  for (const entry of await fs.promises.readdir(set.outputDir, { withFileTypes: true })) {
    if (!entry.isFile() || expectedOutputs.has(entry.name)) continue;
    if (!/-(?:480|960)\.(?:avif|webp|jpg)$/.test(entry.name)) continue;
    await fs.promises.rm(path.join(set.outputDir, entry.name), { force: true });
    staleVariants += 1;
  }

  // Full-size PNGs are source assets for regenerating derivatives. They do not
  // need to be deployed once responsive build artifacts exist. In development,
  // Eleventy's passthrough copy can restore them after this pre-build step;
  // production builds run this script again after Eleventy and prune them.
  let pruned = 0;
  if (await exists(set.pruneDir)) {
    for (const entry of await fs.promises.readdir(set.pruneDir, { withFileTypes: true })) {
      if (!entry.isFile() || !set.pruneFile(entry.name)) continue;
      await fs.promises.rm(path.join(set.pruneDir, entry.name), { force: true });
      pruned += 1;
    }
  }

  return { generated, skipped, staleVariants, pruned, files: files.length };
}

async function main() {
  for (const set of IMAGE_SETS) {
    const result = await processSet(set);
    console.log(`[responsive-images] ${set.name}: ${result.files} screenshots audited; ${result.generated} variants generated, ${result.skipped} fresh variants reused; ${result.staleVariants} stale variants pruned; ${result.pruned} full-size copies pruned from _site.`);
  }
}

main().catch((error) => {
  console.error(`[responsive-images] ${error.message}`);
  process.exit(1);
});
