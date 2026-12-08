export function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

export function computePresetAutoHeightPx(stageH, refCm, sizeCm, guideFillRatio = 0.86) {
  const safeStageH = stageH > 0 ? stageH : 390;
  const safeRefCm = Math.max(10, Number(refCm) || 18);
  const safeSizeCm = Math.max(1, Number(sizeCm) || 8);
  const refVisualPx = safeStageH * guideFillRatio;
  const pxPerCm = refVisualPx / safeRefCm;
  return clamp(Math.round(safeSizeCm * pxPerCm), 36, 260);
}

export function computeDetectedAutoHeightPx(detectedSpanPx, refCm, sizeCm) {
  const safeSpan = Math.max(1, Number(detectedSpanPx) || 0);
  const safeRefCm = Math.max(10, Number(refCm) || 18);
  const safeSizeCm = Math.max(1, Number(sizeCm) || 8);
  const pxPerCm = safeSpan / safeRefCm;
  return clamp(Math.round(safeSizeCm * pxPerCm), 32, 260);
}

export function computeDetectedBagHeightPx({ bw, bh, refWidthCm, refHeightCm, sizeCm }) {
  const safeW = Math.max(0, Number(bw) || 0);
  const safeH = Math.max(0, Number(bh) || 0);
  const safeRefW = Math.max(10, Number(refWidthCm) || 32);
  const safeRefH = Math.max(10, Number(refHeightCm) || 42);
  const safeSizeCm = Math.max(1, Number(sizeCm) || 8);
  const pxPerCm = Math.max(safeH / safeRefH, safeW / safeRefW);
  return clamp(Math.round(safeSizeCm * pxPerCm), 36, 260);
}

export function computeManualHeightPx(sizeCm, scalePercent, baseAutoHeightPx) {
  const safeScale = Math.max(10, Number(scalePercent) || 100);
  if (typeof baseAutoHeightPx === "number" && baseAutoHeightPx > 0) {
    return clamp(Math.round(baseAutoHeightPx * (safeScale / 100)), 32, 320);
  }
  const safeSizeCm = Math.max(1, Number(sizeCm) || 8);
  return Math.round((safeSizeCm / 8) * 130 * (safeScale / 100));
}

export function computeObjectCoverTransform(stageW, stageH, mediaW, mediaH) {
  const sw = Math.max(1, Number(stageW) || 400);
  const sh = Math.max(1, Number(stageH) || 400);
  const mw = Math.max(1, Number(mediaW) || sw);
  const mh = Math.max(1, Number(mediaH) || sh);

  const coverScale = Math.max(sw / mw, sh / mh);
  const renderedW = mw * coverScale;
  const renderedH = mh * coverScale;
  const offsetX = (renderedW - sw) / 2;
  const offsetY = (renderedH - sh) / 2;

  return { coverScale, renderedW, renderedH, offsetX, offsetY };
}

export function computeBagAnchorPercent({
  bx,
  by,
  bw,
  bh,
  stageW,
  stageH,
  mirrorX = false,
  xRatio = 0.72,
  yRatio = 0.36,
}) {
  const sw = Math.max(1, Number(stageW) || 400);
  const sh = Math.max(1, Number(stageH) || 400);
  const rawAnchorX = bx + bw * xRatio;
  const rawAnchorY = by + bh * yRatio;
  const pctX = mirrorX ? 100 - (rawAnchorX / sw) * 100 : (rawAnchorX / sw) * 100;
  const pctY = (rawAnchorY / sh) * 100;

  return {
    x: clamp(pctX, 12, 88),
    y: clamp(pctY, 12, 88),
  };
}

/**
 * Given a 2D grid of edge/contrast scores (width x height) for a cropped bag region,
 * locate the most likely zipper pull / seam position using a 3x3 cluster sum
 * inside the target pocket zone (ignores 1px noise).
 */
export function findBestZipperAnchor({
  width,
  height,
  edgeScores,
  minXRatio = 0.18,
  maxXRatio = 0.84,
  minYRatio = 0.18,
  maxYRatio = 0.62,
}) {
  if (!width || !height || !edgeScores || edgeScores.length < width * height) {
    return { xRatio: 0.72, yRatio: 0.36, confidence: 0 };
  }

  const minX = Math.max(1, Math.floor(width * minXRatio));
  const maxX = Math.min(width - 2, Math.floor(width * maxXRatio));
  const minY = Math.max(1, Math.floor(height * minYRatio));
  const maxY = Math.min(height - 2, Math.floor(height * maxYRatio));

  let bestCluster = -1;
  let bestX = Math.floor(width * 0.72);
  let bestY = Math.floor(height * 0.36);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      let cluster = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          cluster += edgeScores[(y + dy) * width + (x + dx)] || 0;
        }
      }
      if (cluster > bestCluster) {
        bestCluster = cluster;
        bestX = x;
        bestY = y;
      }
    }
  }

  if (bestCluster <= 0) {
    return { xRatio: 0.72, yRatio: 0.36, confidence: 0 };
  }

  return {
    xRatio: clamp(bestX / width, minXRatio, maxXRatio),
    yRatio: clamp(bestY / height, minYRatio, maxYRatio),
    confidence: Math.round(bestCluster / 9),
  };
}

const RING_SAMPLE_ANGLES = [
  0,
  Math.PI / 4,
  Math.PI / 2,
  (3 * Math.PI) / 4,
  Math.PI,
  (5 * Math.PI) / 4,
  (3 * Math.PI) / 2,
  (7 * Math.PI) / 4,
];

/**
 * Detect a hollow metallic keyring circle in a 2D grayscale/saturation grid.
 * Returns normalized center (xRatio, yRatio), bottom hook point (hookYRatio), and radiusRatio.
 */
export function findKeyringAnchor({ width, height, gray, sat }) {
  if (!width || !height || !gray || gray.length < width * height) {
    return { xRatio: 0.5, yRatio: 0.36, hookYRatio: 0.44, radiusRatio: 0.08, confidence: 0 };
  }

  const minR = Math.max(4, Math.round(Math.min(width, height) * 0.06));
  const maxR = Math.max(minR + 2, Math.round(Math.min(width, height) * 0.16));
  const minX = maxR + 2;
  const maxX = width - maxR - 3;
  const minY = Math.max(maxR + 2, Math.floor(height * 0.14));
  const maxY = Math.min(height - maxR - 3, Math.floor(height * 0.68));

  let bestScore = 0;
  let bestCx = Math.floor(width * 0.5);
  let bestCy = Math.floor(height * 0.36);
  let bestR = Math.floor((minR + maxR) / 2);

  for (let r = minR; r <= maxR; r += 1) {
    for (let cy = minY; cy <= maxY; cy += 2) {
      for (let cx = minX; cx <= maxX; cx += 2) {
        let ridgeHits = 0;
        let ridgeContrastSum = 0;

        for (let a = 0; a < RING_SAMPLE_ANGLES.length; a++) {
          const cos = Math.cos(RING_SAMPLE_ANGLES[a]);
          const sin = Math.sin(RING_SAMPLE_ANGLES[a]);
          let bestPointContrast = 0;
          let matchedMetallic = false;

          // Check r-1, r, r+1 to handle slightly tilted (oval) keyrings
          for (let dr = -1; dr <= 1; dr++) {
            const rr = r + dr;
            const rx = clamp(Math.round(cx + rr * cos), 1, width - 2);
            const ry = clamp(Math.round(cy + rr * sin), 1, height - 2);
            const idx = ry * width + rx;
            const gVal = gray[idx];
            const sVal = sat ? sat[idx] : 0;

            const ox = clamp(Math.round(cx + (rr + 2) * cos), 0, width - 1);
            const oy = clamp(Math.round(cy + (rr + 2) * sin), 0, height - 1);
            const ix = clamp(Math.round(cx + Math.max(1, rr - 2) * cos), 0, width - 1);
            const iy = clamp(Math.round(cy + Math.max(1, rr - 2) * sin), 0, height - 1);

            const outerDiff = gVal - gray[oy * width + ox];
            const innerDiff = gVal - gray[iy * width + ix];
            const isMetallic = gVal >= 145 && sVal <= 48;

            if (isMetallic && outerDiff >= 12 && innerDiff >= 12) {
              matchedMetallic = true;
              bestPointContrast = Math.max(bestPointContrast, outerDiff + innerDiff);
            }
          }

          if (matchedMetallic) {
            ridgeHits += 1;
            ridgeContrastSum += bestPointContrast;
          }
        }

        // Strict threshold (>= 6 of 8 directions) to reject eyeglass frames & background edges
        if (ridgeHits >= 6) {
          const radiusBonus = 1 + r * 0.04;
          const score = (ridgeHits * 35 + ridgeContrastSum * 0.5) * radiusBonus;
          if (score > bestScore) {
            bestScore = score;
            bestCx = cx;
            bestCy = cy;
            bestR = r;
          }
        }
      }
    }
  }

  if (bestScore <= 0) {
    return { xRatio: 0.5, yRatio: 0.36, hookYRatio: 0.44, radiusRatio: 0.08, confidence: 0 };
  }

  return {
    xRatio: clamp(bestCx / width, 0.14, 0.86),
    yRatio: clamp(bestCy / height, 0.14, 0.72),
    hookYRatio: clamp((bestCy + bestR) / height, 0.18, 0.82),
    radiusRatio: bestR / Math.min(width, height),
    confidence: Math.round(bestScore),
  };
}

export function smoothValue(prev, next, alpha = 0.32) {
  if (typeof prev !== "number" || Number.isNaN(prev)) return next;
  return prev + alpha * (next - prev);
}
