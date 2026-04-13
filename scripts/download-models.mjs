/**
 * Downloads MediaPipe Hands (TFJS-lite) model files to public/models/
 * so the app can load them locally without hitting tfhub.dev.
 *
 * Usage: node scripts/download-models.mjs
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const MODELS = [
  {
    name: 'detector',
    // Base TFHub path – we append /model.json?tfjs-format=file etc.
    tfhubBase: 'https://tfhub.dev/mediapipe/tfjs-model/handpose_3d/detector/lite/1',
  },
  {
    name: 'landmark',
    tfhubBase: 'https://tfhub.dev/mediapipe/tfjs-model/handpose_3d/landmark/lite/1',
  },
];

async function download(url) {
  console.log(`  GET ${url}`);
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res;
}

async function downloadModel({ name, tfhubBase }) {
  const outDir = join(ROOT, 'public', 'models', name);
  await mkdir(outDir, { recursive: true });

  // 1. model.json (via TFHub redirect)
  const modelRes = await download(`${tfhubBase}/model.json?tfjs-format=file`);
  const modelText = await modelRes.text();
  const modelPath = join(outDir, 'model.json');
  await writeFile(modelPath, modelText, 'utf-8');
  console.log(`  ✓ ${modelPath}`);

  // 2. Parse weight shard filenames from model.json
  const modelJson = JSON.parse(modelText);
  const paths = (modelJson.weightsManifest ?? [])
    .flatMap((m) => m.paths ?? []);

  // 3. Download every shard through TFHub (which handles auth/redirect)
  for (const p of paths) {
    const shardUrl = `${tfhubBase}/${p}?tfjs-format=file`;
    const shardRes = await download(shardUrl);
    const buf = Buffer.from(await shardRes.arrayBuffer());
    const shardPath = join(outDir, p);
    await mkdir(dirname(shardPath), { recursive: true });
    await writeFile(shardPath, buf);
    console.log(`  ✓ ${shardPath} (${(buf.length / 1024).toFixed(0)} KB)`);
  }
}

console.log('Downloading MediaPipe Hands TFJS-lite models…\n');

for (const model of MODELS) {
  console.log(`[${model.name}]`);
  await downloadModel(model);
  console.log();
}

console.log('Done! Models saved to public/models/');
