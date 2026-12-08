export function clamp(val: number, min: number, max: number): number;

export function computePresetAutoHeightPx(
  stageH: number,
  refCm: number,
  sizeCm: number,
  guideFillRatio?: number
): number;

export function computeDetectedAutoHeightPx(
  detectedSpanPx: number,
  refCm: number,
  sizeCm: number
): number;

export function computeDetectedBagHeightPx(params: {
  bw: number;
  bh: number;
  refWidthCm: number;
  refHeightCm: number;
  sizeCm: number;
}): number;

export function computeManualHeightPx(
  sizeCm: number,
  scalePercent: number,
  baseAutoHeightPx?: number
): number;

export function computeObjectCoverTransform(
  stageW: number,
  stageH: number,
  mediaW: number,
  mediaH: number
): {
  coverScale: number;
  renderedW: number;
  renderedH: number;
  offsetX: number;
  offsetY: number;
};

export function computeBagAnchorPercent(params: {
  bx: number;
  by: number;
  bw: number;
  bh: number;
  stageW: number;
  stageH: number;
  mirrorX?: boolean;
  xRatio?: number;
  yRatio?: number;
}): { x: number; y: number };

export function findBestZipperAnchor(params: {
  width: number;
  height: number;
  edgeScores: ArrayLike<number>;
  minXRatio?: number;
  maxXRatio?: number;
  minYRatio?: number;
  maxYRatio?: number;
}): { xRatio: number; yRatio: number; confidence: number };

export function findKeyringAnchor(params: {
  width: number;
  height: number;
  gray: ArrayLike<number>;
  sat?: ArrayLike<number>;
}): {
  xRatio: number;
  yRatio: number;
  hookYRatio: number;
  radiusRatio: number;
  confidence: number;
};

export function smoothValue(prev: number, next: number, alpha?: number): number;
