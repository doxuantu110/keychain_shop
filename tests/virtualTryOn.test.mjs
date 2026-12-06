import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

import {
  clamp,
  computeBagAnchorPercent,
  computeDetectedAutoHeightPx,
  computeDetectedBagHeightPx,
  computeManualHeightPx,
  computeObjectCoverTransform,
  computePresetAutoHeightPx,
  findBestZipperAnchor,
  findKeyringAnchor,
  smoothValue,
} from "../lib/virtualTryOnMath.js";

const require = createRequire(import.meta.url);
const {
  validateModelAssetFile,
  MAX_MODEL_FILE_SIZE_BYTES,
} = require("../server/utills/modelFileValidation.js");

test("Virtual Try-On: preset auto-fit scales 6cm/8cm/10cm proportionally to reference object", () => {
  const h6 = computePresetAutoHeightPx(400, 18, 6);
  const h8 = computePresetAutoHeightPx(400, 18, 8);
  const h10 = computePresetAutoHeightPx(400, 18, 10);

  assert.ok(h6 < h8 && h8 < h10, "Larger keychain size must produce larger pixel height");
  assert.equal(h6, 115);
  assert.equal(h8, 153);
  assert.equal(h10, 191);

  // Backpack (42 x 32 x 18 cm) fitting 86% of 400px stage => 344px = 42cm => 8.19 px/cm
  // 8cm keychain body + 4cm clasp = 12cm total => ~98px
  const hBackpack12 = computePresetAutoHeightPx(400, 42, 12);
  assert.ok(hBackpack12 < h8, "Keychain on 42cm backpack must appear smaller than on 18cm hand");
  assert.equal(hBackpack12, 98);
});

test("Virtual Try-On: 42x32x18cm backpack auto-scale uses both height and width", () => {
  // Exact 42x32 aspect fit at 8 px/cm: bw=256, bh=336 => 12cm keychain = 96px
  assert.equal(
    computeDetectedBagHeightPx({ bw: 256, bh: 336, refWidthCm: 32, refHeightCm: 42, sizeCm: 12 }),
    96
  );
  // Vertically cropped close-up (bh=390, bw=320 => 10 px/cm from width) => 12cm = 120px
  assert.equal(
    computeDetectedBagHeightPx({ bw: 320, bh: 390, refWidthCm: 32, refHeightCm: 42, sizeCm: 12 }),
    120
  );
});

test("Virtual Try-On: AI detected object/hand 1:1 scaling", () => {
  // Hand (18cm) detected at 360px => 20 px/cm => 8cm keychain = 160px
  assert.equal(computeDetectedAutoHeightPx(360, 18, 8), 160);
  // Backpack (42cm) detected at 294px => 7 px/cm => 10cm keychain = 70px
  assert.equal(computeDetectedAutoHeightPx(294, 42, 10), 70);
  // Clamps within [32, 260]
  assert.equal(computeDetectedAutoHeightPx(50, 42, 6), 32);
  assert.equal(computeDetectedAutoHeightPx(900, 18, 10), 260);
});

test("Virtual Try-On: object-cover transform aligns landscape and portrait camera feeds", () => {
  // 1280x720 camera inside 400x400 square stage
  const landscape = computeObjectCoverTransform(400, 400, 1280, 720);
  assert.ok(Math.abs(landscape.coverScale - 400 / 720) < 1e-6);
  assert.equal(landscape.renderedH, 400);
  assert.ok(landscape.renderedW > 400);
  assert.ok(landscape.offsetX > 0);
  assert.equal(landscape.offsetY, 0);

  // 720x1280 mobile portrait camera inside 400x400 square stage
  const portrait = computeObjectCoverTransform(400, 400, 720, 1280);
  assert.ok(Math.abs(portrait.coverScale - 400 / 720) < 1e-6);
  assert.equal(portrait.renderedW, 400);
  assert.ok(portrait.renderedH > 400);
  assert.equal(portrait.offsetX, 0);
  assert.ok(portrait.offsetY > 0);
});

test("Virtual Try-On: bag anchor positioning & front-camera mirroring", () => {
  const normal = computeBagAnchorPercent({
    bx: 100,
    by: 50,
    bw: 200,
    bh: 300,
    stageW: 400,
    stageH: 400,
    mirrorX: false,
  });
  // x = (100 + 200*0.72)/400 * 100 = 61%, y = (50 + 300*0.36)/400 * 100 = 39.5%
  assert.equal(normal.x, 61);
  assert.equal(normal.y, 39.5);

  const mirrored = computeBagAnchorPercent({
    bx: 100,
    by: 50,
    bw: 200,
    bh: 300,
    stageW: 400,
    stageH: 400,
    mirrorX: true,
  });
  assert.equal(mirrored.x, 39);
  assert.equal(mirrored.y, 39.5);

  // Clamping at stage edges
  const clamped = computeBagAnchorPercent({
    bx: 380,
    by: 380,
    bw: 50,
    bh: 50,
    stageW: 400,
    stageH: 400,
  });
  assert.equal(clamped.x, 88);
  assert.equal(clamped.y, 88);
});

test("Virtual Try-On: manual scale slider & clamp helper", () => {
  assert.equal(computeManualHeightPx(8, 100), 130);
  assert.equal(computeManualHeightPx(8, 50), 65);
  assert.equal(computeManualHeightPx(10, 100), 163);
  // When baseAutoHeightPx is provided (e.g. 98px for 42x32cm backpack), 100% keeps exact 1:1 size
  assert.equal(computeManualHeightPx(12, 100, 98), 98);
  assert.equal(computeManualHeightPx(12, 150, 98), 147);
  assert.equal(clamp(5, 10, 20), 10);
  assert.equal(clamp(25, 10, 20), 20);
});

test("Virtual Try-On: zipper anchor detector finds peak 3x3 cluster inside upper-mid pocket zone", () => {
  const width = 50;
  const height = 50;
  const edgeScores = new Float32Array(width * height);
  // Put noise outside pocket zone (top edge)
  edgeScores[2 * width + 25] = 999;
  // Put a 3x3 metallic zipper pull cluster around (x=35, y=20 => 0.70, 0.40)
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      edgeScores[(20 + dy) * width + (35 + dx)] = 250;
    }
  }

  const res = findBestZipperAnchor({ width, height, edgeScores });
  assert.equal(res.xRatio, 0.7);
  assert.equal(res.yRatio, 0.4);
  assert.equal(res.confidence, 250);
});

test("Virtual Try-On: keyring detector locates hollow metallic circle and bottom hook point", () => {
  const width = 72;
  const height = 72;
  const gray = new Float32Array(width * height).fill(40); // dark background
  const sat = new Float32Array(width * height).fill(10); // low saturation

  // Draw a bright metallic ring at (cx=36, cy=28, r=7)
  const cx = 36;
  const cy = 28;
  const r = 7;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dist = Math.hypot(x - cx, y - cy);
      if (Math.abs(dist - r) <= 1.2) {
        gray[y * width + x] = 220;
      }
    }
  }

  const res = findKeyringAnchor({ width, height, gray, sat });
  assert.ok(res.confidence >= 150, `Expected strong keyring confidence, got ${res.confidence}`);
  assert.ok(Math.abs(res.xRatio - 0.5) < 0.05, `Expected xRatio ~0.5, got ${res.xRatio}`);
  assert.ok(Math.abs(res.yRatio - 28 / 72) < 0.06, `Expected yRatio ~0.39, got ${res.yRatio}`);
  assert.ok(res.hookYRatio > res.yRatio, "Hook point must be below keyring center");
  assert.equal(smoothValue(50, 70, 0.3), 56);
});

test("AR 3D Model Validation: accepts valid .glb and .usdz magic bytes", () => {
  const glbBuffer = Buffer.from([0x67, 0x6c, 0x54, 0x46, 0x02, 0x00, 0x00, 0x00]);
  const glbRes = validateModelAssetFile({ name: "keychain.glb", data: glbBuffer });
  assert.equal(glbRes.format, "glb");
  assert.equal(glbRes.mimeType, "model/gltf-binary");

  const usdzBuffer = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00]);
  const usdzRes = validateModelAssetFile({ name: "keychain.usdz", data: usdzBuffer });
  assert.equal(usdzRes.format, "usdz");
  assert.equal(usdzRes.mimeType, "model/vnd.usdz+zip");
});

test("AR 3D Model Validation: rejects spoofed magic bytes, path traversal, and oversized files", () => {
  const fakeGlb = Buffer.from("<html>not a glb</html>");
  assert.throws(
    () => validateModelAssetFile({ name: "fake.glb", data: fakeGlb }),
    /Invalid 3D model file/
  );

  const validGlb = Buffer.from([0x67, 0x6c, 0x54, 0x46, 0x02, 0x00]);
  assert.throws(
    () => validateModelAssetFile({ name: "../evil.glb", data: validGlb }),
    /Invalid filename/
  );

  const hugeBuffer = Buffer.alloc(MAX_MODEL_FILE_SIZE_BYTES + 1, 0x67);
  assert.throws(
    () => validateModelAssetFile({ name: "huge.glb", data: hugeBuffer }),
    /exceeds maximum limit/
  );
});
