"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FaCamera,
  FaCameraRotate,
  FaDownload,
  FaHandSparkles,
  FaImage,
  FaMinus,
  FaPlus,
  FaRotateRight,
  FaSliders,
  FaTrash,
  FaVideoSlash,
} from "react-icons/fa6";
import { trackArEvent } from "@/lib/arTracking";
import {
  isUppercaseEngravingFont,
  resolveCanvasFontFamily,
  resolveEngravingFontFamily,
} from "@/lib/customFontStyles";
import {
  clamp,
  computeBagAnchorPercent,
  computeDetectedAutoHeightPx,
  computeDetectedBagHeightPx,
  computeManualHeightPx,
  computeObjectCoverTransform,
  computePresetAutoHeightPx as calcPresetAutoHeightPx,
  findBestZipperAnchor,
  findKeyringAnchor,
  smoothValue,
} from "@/lib/virtualTryOnMath";

export type TryOnControlMode = "auto" | "manual";

interface ReferenceContext {
  id: string;
  shortLabel: string;
  refCm: number;
  refWidthCm?: number;
  anchor: { x: number; y: number };
}

interface DetectedBox {
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  label: string;
}

interface CameraTryOnStageProps {
  productId?: string;
  variantId?: string | null;
  productTitle: string;
  productImage: string;
  sizeLabel: string;
  sizeCm: number;
  referenceContext: ReferenceContext;
  customText?: string;
  customFont?: string;
}

const MEDIAPIPE_VISION_CDN =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs";
const MEDIAPIPE_WASM_ROOT =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const HAND_LANDMARKER_MODEL =
  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const OBJECT_DETECTOR_MODEL =
  "https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite";

const BAG_LABELS = new Set(["backpack", "handbag", "suitcase"]);

function detectZipperInSource(
  source: HTMLVideoElement | HTMLImageElement,
  srcX: number,
  srcY: number,
  srcW: number,
  srcH: number,
  scratchCanvas: HTMLCanvasElement
): { xRatio: number; yRatio: number; confidence: number } {
  const gridW = 72;
  const gridH = 72;
  scratchCanvas.width = gridW;
  scratchCanvas.height = gridH;
  const ctx = scratchCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || srcW <= 4 || srcH <= 4) {
    return { xRatio: 0.72, yRatio: 0.36, confidence: 0 };
  }

  ctx.drawImage(source, srcX, srcY, srcW, srcH, 0, 0, gridW, gridH);
  const { data } = ctx.getImageData(0, 0, gridW, gridH);
  const gray = new Float32Array(gridW * gridH);
  for (let i = 0; i < gridW * gridH; i++) {
    const idx = i * 4;
    gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
  }

  const edgeScores = new Float32Array(gridW * gridH);
  const satValues = new Float32Array(gridW * gridH);
  for (let i = 0; i < gridW * gridH; i++) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    satValues[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }

  for (let y = 1; y < gridH - 1; y++) {
    for (let x = 1; x < gridW - 1; x++) {
      const p = y * gridW + x;
      const gx = Math.abs(gray[p + 1] - gray[p - 1]);
      const gy = Math.abs(gray[(y + 1) * gridW + x] - gray[(y - 1) * gridW + x]);
      // Metallic silver/chrome zipper pulls: bright (>=145), low color saturation (<=45), strong edge
      const isMetallicSilver = gray[p] >= 145 && satValues[p] <= 45;
      const boost = isMetallicSilver ? 2.2 : 0.7;
      edgeScores[p] = (gx + gy) * boost;
    }
  }

  return findBestZipperAnchor({ width: gridW, height: gridH, edgeScores });
}

function detectKeyringInSource(
  source: HTMLVideoElement | HTMLImageElement,
  srcX: number,
  srcY: number,
  srcW: number,
  srcH: number,
  scratchCanvas: HTMLCanvasElement
) {
  const gridW = 72;
  const gridH = 72;
  scratchCanvas.width = gridW;
  scratchCanvas.height = gridH;
  const ctx = scratchCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || srcW <= 4 || srcH <= 4) {
    return { xRatio: 0.5, yRatio: 0.36, hookYRatio: 0.44, radiusRatio: 0.08, confidence: 0 };
  }

  ctx.drawImage(source, srcX, srcY, srcW, srcH, 0, 0, gridW, gridH);
  const { data } = ctx.getImageData(0, 0, gridW, gridH);
  const gray = new Float32Array(gridW * gridH);
  const sat = new Float32Array(gridW * gridH);

  for (let i = 0; i < gridW * gridH; i++) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
    sat[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }

  return findKeyringAnchor({ width: gridW, height: gridH, gray, sat });
}

const CameraTryOnStage: React.FC<CameraTryOnStageProps> = ({
  productId,
  variantId,
  productTitle,
  productImage,
  sizeLabel,
  sizeCm,
  referenceContext,
  customText = "",
  customFont = "",
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const uploadedImgRef = useRef<HTMLImageElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const handLandmarkerRef = useRef<any>(null);
  const objectDetectorVideoRef = useRef<any>(null);
  const objectDetectorImageRef = useRef<any>(null);
  const zipperCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastZipperScanRef = useRef<number>(0);
  const smoothedRingRef = useRef<{ xPct: number; yPct: number; hookYPct: number; diamPx: number } | null>(null);
  const pendingRingCandidateRef = useRef<{ xPct: number; yPct: number; count: number } | null>(null);
  const cachedZipperRatioRef = useRef<{ xRatio: number; yRatio: number }>({
    xRatio: 0.72,
    yRatio: 0.36,
  });
  const rafRef = useRef<number | null>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const [controlMode, setControlMode] = useState<TryOnControlMode>("auto");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [cameraState, setCameraState] = useState<"idle" | "starting" | "active" | "error">("idle");
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadedBgUrl, setUploadedBgUrl] = useState<string | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);

  // User-adjustable real-world reference cm (defaults to preset refCm)
  const [customRefCm, setCustomRefCm] = useState<number>(referenceContext.refCm);

  // Manual state
  const [pos, setPos] = useState<{ x: number; y: number }>(referenceContext.anchor);
  const [rotation, setRotation] = useState<number>(0);
  const [scalePercent, setScalePercent] = useState<number>(100);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  // Auto-fit state
  const [aiStatus, setAiStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [pinnedZipperPos, setPinnedZipperPos] = useState<{ x: number; y: number } | null>(null);
  const [targetDetected, setTargetDetected] = useState<boolean>(false);
  const [detectedBox, setDetectedBox] = useState<DetectedBox | null>(null);
  const [detectedRing, setDetectedRing] = useState<{ xPct: number; yPct: number; sizePx: number } | null>(null);
  const [trackerReady, setTrackerReady] = useState<boolean>(false);
  const [autoPos, setAutoPos] = useState<{ x: number; y: number }>(referenceContext.anchor);
  const [autoRotation, setAutoRotation] = useState<number>(0);
  const [autoHeightPx, setAutoHeightPx] = useState<number>(100);

  const isHandContext = referenceContext.id === "hand-adult";
  const isKeyringContext = referenceContext.id === "keyring";

  useEffect(() => {
    setCustomRefCm(referenceContext.refCm);
    setTargetDetected(false);
    setDetectedBox(null);
    setDetectedRing(null);
    setPinnedZipperPos(null);
  }, [referenceContext.id, referenceContext.refCm]);

  const stopCameraStream = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const computePresetAutoHeightPx = useCallback(() => {
    const stageH = stageRef.current?.clientHeight || 390;
    return calcPresetAutoHeightPx(stageH, customRefCm, sizeCm, 0.86);
  }, [customRefCm, sizeCm]);

  useEffect(() => {
    if (controlMode === "auto" && !targetDetected) {
      setAutoPos(referenceContext.anchor);
      setAutoRotation(0);
      setAutoHeightPx(computePresetAutoHeightPx());
    }
  }, [controlMode, targetDetected, referenceContext.anchor, computePresetAutoHeightPx]);

  const startCamera = useCallback(
    async (targetFacingMode: "environment" | "user") => {
      stopCameraStream();
      setUploadedBgUrl(null);
      setSnapshotUrl(null);
      setCameraError(null);
      setTargetDetected(false);
      setDetectedBox(null);

      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraState("error");
        setCameraError(
          "Trình duyệt không hỗ trợ bật camera hoặc trang chưa chạy qua HTTPS. Bạn có thể tải ảnh chụp bàn tay / balo lên để ướm thử."
        );
        return;
      }

      setCameraState("starting");
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacingMode },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => { });
        }
        setCameraState("active");
        trackArEvent({
          type: "ar_camera_open",
          productId,
          variantId,
          meta: { facingMode: targetFacingMode, sizeLabel, controlMode },
        });
      } catch (err: unknown) {
        const domErr = err as { name?: string };
        setCameraState("error");
        if (domErr?.name === "NotAllowedError" || domErr?.name === "PermissionDeniedError") {
          setCameraError(
            "Bạn chưa cấp quyền Camera. Hãy cho phép quyền Camera trên trình duyệt hoặc chọn 'Tải ảnh nền' bên dưới."
          );
        } else if (domErr?.name === "NotFoundError" || domErr?.name === "DevicesNotFoundError") {
          setCameraError(
            "Không tìm thấy thiết bị Camera. Bạn có thể tải ảnh chụp bàn tay / balo từ máy để ướm thử."
          );
        } else {
          setCameraError(
            "Không thể khởi động Camera (cần kết nối HTTPS hoặc localhost). Bạn có thể tải ảnh nền để ướm thử."
          );
        }
      }
    },
    [productId, variantId, sizeLabel, controlMode, stopCameraStream]
  );

  useEffect(() => {
    startCamera(facingMode);
    return () => {
      stopCameraStream();
    };
  }, [facingMode, startCamera, stopCameraStream]);

  useEffect(() => {
    return () => {
      if (uploadedBgUrl) {
        URL.revokeObjectURL(uploadedBgUrl);
      }
    };
  }, [uploadedBgUrl]);

  // Load appropriate MediaPipe model in BOTH auto and manual modes (so manual mode also auto-scales 1:1!)
  useEffect(() => {
    if (cameraState !== "active" && !uploadedBgUrl) {
      setTargetDetected(false);
      setDetectedBox(null);
      setAiStatus("idle");
      return;
    }

    let cancelled = false;
    setTrackerReady(false);
    setAiStatus("loading");

    const createWithFallback = async (
      factory: (delegate: "GPU" | "CPU") => Promise<any>
    ) => {
      try {
        return await factory("GPU");
      } catch {
        return await factory("CPU");
      }
    };

    const initDetector = async () => {
      try {
        const dynamicImport = new Function("u", "return import(u)") as (u: string) => Promise<any>;
        const vision = await dynamicImport(MEDIAPIPE_VISION_CDN);
        const filesetResolver = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_ROOT);

        if (isHandContext || isKeyringContext) {
          if (!handLandmarkerRef.current) {
            handLandmarkerRef.current = await createWithFallback((delegate) =>
              vision.HandLandmarker.createFromOptions(filesetResolver, {
                baseOptions: { modelAssetPath: HAND_LANDMARKER_MODEL, delegate },
                runningMode: "VIDEO",
                numHands: 1,
              })
            );
          }
        } else {
          if (cameraState === "active" && !objectDetectorVideoRef.current) {
            objectDetectorVideoRef.current = await createWithFallback((delegate) =>
              vision.ObjectDetector.createFromOptions(filesetResolver, {
                baseOptions: { modelAssetPath: OBJECT_DETECTOR_MODEL, delegate },
                categoryAllowlist: ["backpack", "handbag", "suitcase"],
                scoreThreshold: 0.18,
                maxResults: 5,
                runningMode: "VIDEO",
              })
            );
          }
          if (uploadedBgUrl && !objectDetectorImageRef.current) {
            objectDetectorImageRef.current = await createWithFallback((delegate) =>
              vision.ObjectDetector.createFromOptions(filesetResolver, {
                baseOptions: { modelAssetPath: OBJECT_DETECTOR_MODEL, delegate },
                categoryAllowlist: ["backpack", "handbag", "suitcase"],
                scoreThreshold: 0.18,
                maxResults: 5,
                runningMode: "IMAGE",
              })
            );
          }
        }

        if (!cancelled) {
          setTrackerReady(true);
          setAiStatus("ready");
        }
      } catch {
        if (!cancelled) {
          setTrackerReady(false);
          setAiStatus("error");
        }
      }
    };

    initDetector();
    return () => {
      cancelled = true;
    };
  }, [isHandContext, isKeyringContext, cameraState, uploadedBgUrl]);

  // Real-time tracking loop on Live Camera in BOTH auto and manual modes
  useEffect(() => {
    if (cameraState !== "active") {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    if (isHandContext && !trackerReady) {
      return;
    }

    let lastVideoTime = -1;

    const detectFrame = () => {
      const video = videoRef.current;
      const stage = stageRef.current;

      if (video && stage && video.readyState >= 2 && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        const stageW = stage.clientWidth || 400;
        const stageH = stage.clientHeight || 400;
        const vw = video.videoWidth || stageW;
        const vh = video.videoHeight || stageH;

        const { coverScale, renderedW, renderedH, offsetX, offsetY } = computeObjectCoverTransform(
          stageW,
          stageH,
          vw,
          vh
        );

        try {
          if (isHandContext && handLandmarkerRef.current) {
            const result = handLandmarkerRef.current.detectForVideo(video, performance.now());
            const landmarks = result?.landmarks?.[0];
            if (landmarks && landmarks.length >= 13) {
              const wrist = landmarks[0];
              const palmCenter = landmarks[9];
              const middleTip = landmarks[12];

              const wx = wrist.x * renderedW - offsetX;
              const wy = wrist.y * renderedH - offsetY;
              const tx = middleTip.x * renderedW - offsetX;
              const ty = middleTip.y * renderedH - offsetY;
              const handLengthPx = Math.hypot(tx - wx, ty - wy);

              if (handLengthPx > 40) {
                const computedH = computeDetectedAutoHeightPx(handLengthPx, customRefCm, sizeCm);

                const px = palmCenter.x * renderedW - offsetX;
                const py = palmCenter.y * renderedH - offsetY;
                const normX = facingMode === "user" ? 1 - px / stageW : px / stageW;
                const normY = py / stageH;

                const angleRad = Math.atan2(
                  ty - wy,
                  (facingMode === "user" ? -1 : 1) * (tx - wx)
                );
                const angleDeg = Math.round((angleRad * 180) / Math.PI + 90);

                setTargetDetected(true);
                setDetectedBox(null);
                setAutoPos({
                  x: clamp(normX * 100, 12, 88),
                  y: clamp(normY * 100, 12, 88),
                });
                setAutoHeightPx(computedH);
                setAutoRotation(clamp(angleDeg, -60, 60));
              }
            } else {
              setTargetDetected(false);
              setDetectedBox(null);
            }
          } else if (isKeyringContext) {
            // Step A: Use HandLandmarker (if available) to locate fingertips holding the key & get exact 1:1 scale
            let handScalePx: number | null = null;
            let roiX = vw * 0.2;
            let roiY = vh * 0.16;
            let roiW = vw * 0.6;
            let roiH = vh * 0.62;
            let pinchFallback: { xPct: number; yPct: number } | null = null;

            if (handLandmarkerRef.current) {
              const hRes = handLandmarkerRef.current.detectForVideo(video, performance.now());
              const lm = hRes?.landmarks?.[0];
              if (lm && lm.length >= 13) {
                const wrist = lm[0];
                const thumbTip = lm[4];
                const indexTip = lm[8];
                const middleTip = lm[12];

                const wx = wrist.x * renderedW - offsetX;
                const wy = wrist.y * renderedH - offsetY;
                const tx = middleTip.x * renderedW - offsetX;
                const ty = middleTip.y * renderedH - offsetY;
                const handLenPx = Math.hypot(tx - wx, ty - wy);

                if (handLenPx > 45) {
                  handScalePx = computeDetectedAutoHeightPx(handLenPx, 18, sizeCm);
                }

                // Restrict keyring search strictly around thumb & index fingertips (ignores eyeglasses/background!)
                const avgTipX = (thumbTip.x + indexTip.x) / 2;
                const avgTipY = (thumbTip.y + indexTip.y) / 2;
                roiX = clamp((avgTipX - 0.24) * vw, 0, vw * 0.7);
                roiY = clamp((avgTipY - 0.16) * vh, 0, vh * 0.7);
                roiW = Math.min(vw - roiX, vw * 0.48);
                roiH = Math.min(vh - roiY, vh * 0.48);

                const pinchStageX = avgTipX * renderedW - offsetX;
                const pinchStageY = (avgTipY + 0.06) * renderedH - offsetY;
                pinchFallback = {
                  xPct: clamp(
                    facingMode === "user" ? 100 - (pinchStageX / stageW) * 100 : (pinchStageX / stageW) * 100,
                    12,
                    88
                  ),
                  yPct: clamp((pinchStageY / stageH) * 100, 14, 86),
                };
              }
            }

            // Step B: Scan ROI every ~180ms for hollow metallic keyring with temporal smoothing
            const now = performance.now();
            if (now - lastZipperScanRef.current > 180) {
              lastZipperScanRef.current = now;
              if (!zipperCanvasRef.current) {
                zipperCanvasRef.current = document.createElement("canvas");
              }
              const kRes = detectKeyringInSource(
                video,
                roiX,
                roiY,
                roiW,
                roiH,
                zipperCanvasRef.current
              );

              if (kRes.confidence >= 240) {
                const rawCx = (roiX + kRes.xRatio * roiW) * coverScale - offsetX;
                const rawCy = (roiY + kRes.yRatio * roiH) * coverScale - offsetY;
                const rawHookY = (roiY + kRes.hookYRatio * roiH) * coverScale - offsetY;

                const pctCx = clamp(
                  facingMode === "user" ? 100 - (rawCx / stageW) * 100 : (rawCx / stageW) * 100,
                  10,
                  90
                );
                const pctCy = clamp((rawCy / stageH) * 100, 10, 90);
                const pctHookY = clamp((rawHookY / stageH) * 100, 14, 88);
                const ringDiamPx = Math.max(
                  26,
                  kRes.radiusRatio * Math.min(roiW, roiH) * coverScale * 2
                );

                // Jump guard: ignore sudden >26% single-frame jumps unless confirmed 2 frames in a row
                const prev = smoothedRingRef.current;
                const jumpDist = prev ? Math.hypot(pctCx - prev.xPct, pctCy - prev.yPct) : 0;
                let acceptUpdate = true;

                if (prev && jumpDist > 26) {
                  const pend = pendingRingCandidateRef.current;
                  if (pend && Math.hypot(pctCx - pend.xPct, pctCy - pend.yPct) < 12) {
                    pend.count += 1;
                    acceptUpdate = pend.count >= 2;
                  } else {
                    pendingRingCandidateRef.current = { xPct: pctCx, yPct: pctCy, count: 1 };
                    acceptUpdate = false;
                  }
                } else {
                  pendingRingCandidateRef.current = null;
                }

                if (acceptUpdate) {
                  const nextSmoothed = {
                    xPct: prev ? smoothValue(prev.xPct, pctCx, 0.35) : pctCx,
                    yPct: prev ? smoothValue(prev.yPct, pctCy, 0.35) : pctCy,
                    hookYPct: prev ? smoothValue(prev.hookYPct, pctHookY, 0.35) : pctHookY,
                    diamPx: prev ? smoothValue(prev.diamPx, ringDiamPx, 0.3) : ringDiamPx,
                  };
                  smoothedRingRef.current = nextSmoothed;

                  const computedH =
                    handScalePx || computeDetectedAutoHeightPx(nextSmoothed.diamPx, 2.8, sizeCm);

                  setTargetDetected(true);
                  setDetectedBox(null);
                  setDetectedRing({
                    xPct: nextSmoothed.xPct,
                    yPct: nextSmoothed.yPct,
                    sizePx: Math.round(nextSmoothed.diamPx),
                  });
                  setAutoPos({ x: nextSmoothed.xPct, y: nextSmoothed.hookYPct });
                  setAutoHeightPx(computedH);
                  setAutoRotation(0);
                }
              } else if (pinchFallback && handScalePx) {
                // Keyring tilted edge-on: anchor cleanly to fingertips holding the key with 1:1 hand scale
                const prev = smoothedRingRef.current;
                const sx = prev ? smoothValue(prev.xPct, pinchFallback.xPct, 0.35) : pinchFallback.xPct;
                const sy = prev ? smoothValue(prev.yPct, pinchFallback.yPct, 0.35) : pinchFallback.yPct;
                smoothedRingRef.current = { xPct: sx, yPct: sy, hookYPct: sy, diamPx: 36 };
                setTargetDetected(true);
                setDetectedRing(null);
                setAutoPos({ x: sx, y: sy });
                setAutoHeightPx(handScalePx);
                setAutoRotation(0);
              } else {
                smoothedRingRef.current = null;
                setTargetDetected(false);
                setDetectedRing(null);
              }
            }
          } else if (!isHandContext) {
            const detections = objectDetectorVideoRef.current
              ? objectDetectorVideoRef.current.detectForVideo(video, performance.now())?.detections
              : null;

            const bagMatch = (detections || []).find((d: any) =>
              d?.categories?.some((c: any) => BAG_LABELS.has(String(c.categoryName).toLowerCase()))
            );

            if (bagMatch?.boundingBox) {
              const b = bagMatch.boundingBox;
              const bx = b.originX * coverScale - offsetX;
              const by = b.originY * coverScale - offsetY;
              const bw = b.width * coverScale;
              const bh = b.height * coverScale;

              if (bh > 45) {
                const refW =
                  referenceContext.refWidthCm ||
                  Math.round(customRefCm * (32 / 42));
                const computedH = computeDetectedBagHeightPx({
                  bw,
                  bh,
                  refWidthCm: refW,
                  refHeightCm: customRefCm,
                  sizeCm,
                });

                // Scan for metallic zipper pull inside the detected bag region every ~300ms
                const now = performance.now();
                if (now - lastZipperScanRef.current > 300) {
                  lastZipperScanRef.current = now;
                  if (!zipperCanvasRef.current) {
                    zipperCanvasRef.current = document.createElement("canvas");
                  }
                  const zRes = detectZipperInSource(
                    video,
                    Math.max(0, b.originX),
                    Math.max(0, b.originY),
                    Math.min(vw - b.originX, b.width),
                    Math.min(vh - b.originY, b.height),
                    zipperCanvasRef.current
                  );
                  if (zRes.confidence > 20) {
                    cachedZipperRatioRef.current = { xRatio: zRes.xRatio, yRatio: zRes.yRatio };
                  }
                }

                const anchor = computeBagAnchorPercent({
                  bx,
                  by,
                  bw,
                  bh,
                  stageW,
                  stageH,
                  mirrorX: facingMode === "user",
                  xRatio: cachedZipperRatioRef.current.xRatio,
                  yRatio: cachedZipperRatioRef.current.yRatio,
                });

                const boxXPct =
                  facingMode === "user" ? 100 - ((bx + bw) / stageW) * 100 : (bx / stageW) * 100;

                setTargetDetected(true);
                setDetectedBox({
                  xPct: Math.max(0, boxXPct),
                  yPct: Math.max(0, (by / stageH) * 100),
                  wPct: Math.min(100, (bw / stageW) * 100),
                  hPct: Math.min(100, (bh / stageH) * 100),
                  label: bagMatch.categories?.[0]?.categoryName || "bag",
                });
                setAutoPos(anchor);
                setAutoHeightPx(computedH);
                setAutoRotation(0);
              }
            } else {
              // Close-up fallback: when backpack fills frame & ObjectDetector misses outer silhouette,
              // scan central stage region directly for metallic zipper pull!
              const now = performance.now();
              if (now - lastZipperScanRef.current > 300) {
                lastZipperScanRef.current = now;
                if (!zipperCanvasRef.current) {
                  zipperCanvasRef.current = document.createElement("canvas");
                }
                const cropX = vw * 0.16;
                const cropY = vh * 0.12;
                const cropW = vw * 0.68;
                const cropH = vh * 0.65;
                const zRes = detectZipperInSource(
                  video,
                  cropX,
                  cropY,
                  cropW,
                  cropH,
                  zipperCanvasRef.current
                );
                if (zRes.confidence > 40) {
                  const stageAnchor = computeBagAnchorPercent({
                    bx: cropX * coverScale - offsetX,
                    by: cropY * coverScale - offsetY,
                    bw: cropW * coverScale,
                    bh: cropH * coverScale,
                    stageW,
                    stageH,
                    mirrorX: facingMode === "user",
                    xRatio: zRes.xRatio,
                    yRatio: zRes.yRatio,
                  });
                  setTargetDetected(true);
                  setDetectedBox(null);
                  setAutoPos(stageAnchor);
                  setAutoHeightPx(
                    calcPresetAutoHeightPx(stageH, customRefCm, sizeCm, 0.86)
                  );
                  setAutoRotation(0);
                } else {
                  setTargetDetected(false);
                  setDetectedBox(null);
                }
              }
            }
          }
        } catch {
          // Ignore transient frame errors
        }
      }

      rafRef.current = requestAnimationFrame(detectFrame);
    };

    rafRef.current = requestAnimationFrame(detectFrame);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isHandContext, isKeyringContext, cameraState, trackerReady, facingMode, sizeCm, customRefCm]);

  // Run one-shot detection when user uploads a photo of their bag/backpack (in both auto and manual modes)
  useEffect(() => {
    if (
      isHandContext ||
      !uploadedBgUrl ||
      !trackerReady ||
      !objectDetectorImageRef.current ||
      !uploadedImgRef.current ||
      !stageRef.current
    ) {
      return;
    }

    const imgEl = uploadedImgRef.current;
    const stageEl = stageRef.current;

    const runImageDetection = () => {
      if (!imgEl.naturalWidth || !imgEl.naturalHeight) return;
      try {
        const detections = objectDetectorImageRef.current.detect(imgEl)?.detections;
        const bagMatch = (detections || []).find((d: any) =>
          d?.categories?.some((c: any) => BAG_LABELS.has(String(c.categoryName).toLowerCase()))
        );
        if (!bagMatch?.boundingBox) {
          setTargetDetected(false);
          setDetectedBox(null);
          return;
        }

        const stageW = stageEl.clientWidth || 400;
        const stageH = stageEl.clientHeight || 400;
        const { coverScale, offsetX, offsetY } = computeObjectCoverTransform(
          stageW,
          stageH,
          imgEl.naturalWidth,
          imgEl.naturalHeight
        );

        const b = bagMatch.boundingBox;
        const bx = b.originX * coverScale - offsetX;
        const by = b.originY * coverScale - offsetY;
        const bw = b.width * coverScale;
        const bh = b.height * coverScale;

        const refW =
          referenceContext.refWidthCm || Math.round(customRefCm * (32 / 42));
        const computedH = computeDetectedBagHeightPx({
          bw,
          bh,
          refWidthCm: refW,
          refHeightCm: customRefCm,
          sizeCm,
        });
        if (!zipperCanvasRef.current) {
          zipperCanvasRef.current = document.createElement("canvas");
        }
        const zRes = detectZipperInSource(
          imgEl,
          Math.max(0, b.originX),
          Math.max(0, b.originY),
          Math.min(imgEl.naturalWidth - b.originX, b.width),
          Math.min(imgEl.naturalHeight - b.originY, b.height),
          zipperCanvasRef.current
        );
        const anchor = computeBagAnchorPercent({
          bx,
          by,
          bw,
          bh,
          stageW,
          stageH,
          xRatio: zRes.confidence > 25 ? zRes.xRatio : 0.72,
          yRatio: zRes.confidence > 25 ? zRes.yRatio : 0.36,
        });

        setTargetDetected(true);
        setDetectedBox({
          xPct: Math.max(0, (bx / stageW) * 100),
          yPct: Math.max(0, (by / stageH) * 100),
          wPct: Math.min(100, (bw / stageW) * 100),
          hPct: Math.min(100, (bh / stageH) * 100),
          label: bagMatch.categories?.[0]?.categoryName || "bag",
        });
        setAutoPos(anchor);
        setAutoHeightPx(computedH);
      } catch {
        // Ignore
      }
    };

    if (imgEl.complete) {
      runImageDetection();
    } else {
      imgEl.onload = runImageDetection;
    }
  }, [isHandContext, uploadedBgUrl, trackerReady, sizeCm, customRefCm]);

  const handleUploadBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopCameraStream();
    setCameraState("idle");
    setCameraError(null);
    setSnapshotUrl(null);
    setTargetDetected(false);
    setDetectedBox(null);
    const objectUrl = URL.createObjectURL(file);
    setUploadedBgUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });
  };

  const handleOverlayPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (controlMode !== "manual" || !stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    const currentPxX = (pos.x / 100) * rect.width;
    const currentPxY = (pos.y / 100) * rect.height;
    dragOffsetRef.current = {
      dx: e.clientX - rect.left - currentPxX,
      dy: e.clientY - rect.top - currentPxY,
    };
    setIsDragging(true);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;
    const rect = stageRef.current.getBoundingClientRect();
    const clickX = ((e.clientX - rect.left) / rect.width) * 100;
    const clickY = ((e.clientY - rect.top) / rect.height) * 100;
    const clamped = {
      x: clamp(clickX, 10, 90),
      y: clamp(clickY, 10, 90),
    };
    if (controlMode === "auto") {
      setPinnedZipperPos(clamped);
    } else {
      setPos(clamped);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (controlMode !== "manual" || !isDragging || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const newX = ((e.clientX - rect.left - dragOffsetRef.current.dx) / rect.width) * 100;
    const newY = ((e.clientY - rect.top - dragOffsetRef.current.dy) / rect.height) * 100;
    setPos({
      x: Math.min(90, Math.max(10, newX)),
      y: Math.min(90, Math.max(10, newY)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch { }
    }
  };

  const baseAutoHeightPx = targetDetected ? autoHeightPx : computePresetAutoHeightPx();
  const manualHeightPx = computeManualHeightPx(sizeCm, scalePercent, baseAutoHeightPx);
  const activePos = controlMode === "auto" ? pinnedZipperPos || autoPos : pos;
  const activeRotation = controlMode === "auto" ? autoRotation : rotation;
  const activeHeightPx = controlMode === "auto" ? autoHeightPx : manualHeightPx;

  const switchControlMode = (nextMode: TryOnControlMode) => {
    if (nextMode === "manual" && controlMode === "auto") {
      setPos(pinnedZipperPos || autoPos);
      setRotation(autoRotation);
      setScalePercent(100);
    }
    setControlMode(nextMode);
  };

  const captureSnapshot = async () => {
    if (!stageRef.current) return;
    const stageRect = stageRef.current.getBoundingClientRect();
    const canvas = document.createElement("canvas");
    const targetW = Math.max(720, Math.round(stageRect.width * 2));
    const targetH = Math.max(720, Math.round(stageRect.height * 2));
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, targetW, targetH);

    const drawCover = (
      source: HTMLVideoElement | HTMLImageElement,
      srcW: number,
      srcH: number,
      mirror = false
    ) => {
      if (!srcW || !srcH) return;
      const scale = Math.max(targetW / srcW, targetH / srcH);
      const drawW = srcW * scale;
      const drawH = srcH * scale;
      const dx = (targetW - drawW) / 2;
      const dy = (targetH - drawH) / 2;

      ctx.save();
      if (mirror) {
        ctx.translate(targetW, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(source, dx, dy, drawW, drawH);
      ctx.restore();
    };

    if (cameraState === "active" && videoRef.current && videoRef.current.videoWidth > 0) {
      drawCover(
        videoRef.current,
        videoRef.current.videoWidth,
        videoRef.current.videoHeight,
        facingMode === "user"
      );
    } else if (uploadedBgUrl) {
      await new Promise<void>((resolve) => {
        const bgImg = new window.Image();
        bgImg.crossOrigin = "anonymous";
        bgImg.onload = () => {
          drawCover(bgImg, bgImg.naturalWidth, bgImg.naturalHeight, false);
          resolve();
        };
        bgImg.onerror = () => resolve();
        bgImg.src = uploadedBgUrl;
      });
    }

    await new Promise<void>((resolve) => {
      const prodImg = new window.Image();
      prodImg.crossOrigin = "anonymous";
      prodImg.onload = () => {
        const ratio = targetH / stageRect.height;
        const overlayH = activeHeightPx * ratio;
        const aspect = prodImg.naturalWidth / Math.max(1, prodImg.naturalHeight);
        const overlayW = overlayH * aspect;

        const centerX = (activePos.x / 100) * targetW;
        const centerY = (activePos.y / 100) * targetH;

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate((activeRotation * Math.PI) / 180);
        ctx.shadowColor = "rgba(0, 0, 0, 0.45)";
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.drawImage(prodImg, -overlayW / 2, -overlayH / 2, overlayW, overlayH);

        if (customText.trim()) {
          const textToDraw = isUppercaseEngravingFont(customFont)
            ? customText.trim().toUpperCase()
            : customText.trim();
          const fontSize = Math.max(18, Math.round(overlayH * 0.11));
          ctx.font = `700 ${fontSize}px ${resolveCanvasFontFamily(customFont)}`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
          ctx.shadowBlur = 8;
          ctx.fillStyle = "#FFFFFF";
          ctx.fillText(textToDraw, 0, overlayH * 0.18, overlayW * 0.85);
        }

        ctx.restore();
        resolve();
      };
      prodImg.onerror = () => resolve();
      prodImg.src = productImage;
    });

    const dataUrl = canvas.toDataURL("image/png");
    setSnapshotUrl(dataUrl);

    trackArEvent({
      type: "ar_snapshot",
      productId,
      variantId,
      meta: {
        sizeLabel,
        controlMode,
        targetDetected,
        referenceId: referenceContext.id,
        source: cameraState === "active" ? "camera" : "uploaded_image",
      },
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Mode Switcher: Auto-Fit vs Manual */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-white p-2 rounded-2xl border border-gray-200">
        <div className="inline-flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => switchControlMode("auto")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${controlMode === "auto"
                ? "bg-[#1E2229] text-white shadow-2xs"
                : "text-gray-600 hover:text-black"
              }`}
          >
            <FaHandSparkles className="text-[#E06D53]" />
            <span>Tự động ướm vừa</span>
          </button>

          <button
            type="button"
            onClick={() => switchControlMode("manual")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${controlMode === "manual"
                ? "bg-[#1E2229] text-white shadow-2xs"
                : "text-gray-600 hover:text-black"
              }`}
          >
            <FaSliders className="text-[#E06D53]" />
            <span>Tự chỉnh tay</span>
          </button>
        </div>

        <span className="text-[11px] font-medium text-gray-500 px-2">
          {controlMode === "auto"
            ? aiStatus === "loading"
              ? "Đang tải mô hình AI nhận diện..."
              : aiStatus === "error"
                ? "AI không khả dụng • Chạm trực tiếp vào khóa kéo để gắn"
                : pinnedZipperPos
                  ? "Đã ghim khóa kéo • Chạm điểm khác hoặc bỏ ghim"
                  : targetDetected
                    ? isHandContext
                      ? "Đã khóa bàn tay • Tự căn tỷ lệ 1:1"
                      : isKeyringContext
                        ? "Đã khóa khoen chìa khóa • Tự căn 1:1"
                        : `Đã nhận diện ${referenceContext.shortLabel} & khóa kéo • 1:1`
                    : isHandContext
                      ? "Đưa bàn tay vào camera (hoặc chạm để ghim)"
                      : isKeyringContext
                        ? "Đưa khoen tròn chìa khóa vào camera (hoặc chạm để ghim)"
                        : `Lùi nhẹ để thấy viền cặp hoặc chạm thẳng vào khóa kéo`
            : targetDetected
              ? `Tự kéo vị trí • Tự căn kích thước 1:1 theo ${referenceContext.shortLabel}`
              : `Tự kéo vị trí • Tự căn tỷ lệ 1:1 (${customRefCm}cm)`}
        </span>
      </div>

      {/* Camera Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => startCamera(facingMode)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${cameraState === "active"
                ? "bg-[#1E2229] text-white border-[#1E2229]"
                : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
              }`}
          >
            <FaCamera />
            <span>{cameraState === "active" ? "Đang bật Camera" : "Bật Camera"}</span>
          </button>

          <button
            type="button"
            onClick={() => setFacingMode((prev) => (prev === "environment" ? "user" : "environment"))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
            title="Đổi camera trước / sau"
          >
            <FaCameraRotate />
            <span>{facingMode === "environment" ? "Cam sau" : "Cam trước"}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-gray-700 border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            <FaImage className="text-[#E06D53]" />
            <span>Tải ảnh nền</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadBg}
            className="hidden"
          />
        </div>

        <button
          type="button"
          onClick={captureSnapshot}
          disabled={cameraState !== "active" && !uploadedBgUrl}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#E06D53] hover:bg-[#c95b42] disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-xs transition-colors cursor-pointer"
        >
          <FaCamera />
          <span>Chụp ảnh ướm thử</span>
        </button>
      </div>

      {/* Camera / Photo Stage */}
      <div
        ref={stageRef}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className={`relative w-full h-[360px] sm:h-[390px] rounded-2xl bg-[#18181B] border border-gray-300/80 overflow-hidden select-none flex items-center justify-center ${controlMode === "manual" ? "cursor-crosshair" : "cursor-default"
          }`}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`absolute inset-0 w-full h-full object-cover ${cameraState === "active" ? "opacity-100" : "opacity-0 pointer-events-none"
            } ${facingMode === "user" ? "-scale-x-100" : ""}`}
        />

        {uploadedBgUrl && (
          <img
            ref={uploadedImgRef}
            src={uploadedBgUrl}
            alt="Ảnh nền ướm thử"
            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
          />
        )}

        {/* Detected Bag Bounding Box indicator */}
        {controlMode === "auto" && detectedBox && (
          <div
            style={{
              left: `${detectedBox.xPct}%`,
              top: `${detectedBox.yPct}%`,
              width: `${detectedBox.wPct}%`,
              height: `${detectedBox.hPct}%`,
            }}
            className="absolute z-10 border-2 border-emerald-400/70 rounded-xl pointer-events-none"
          >
            <span className="absolute -top-5 left-0 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
              {referenceContext.shortLabel} ({customRefCm}cm)
            </span>
          </div>
        )}

        {/* Detected Keyring Circle indicator */}
        {detectedRing && (
          <div
            style={{
              left: `${detectedRing.xPct}%`,
              top: `${detectedRing.yPct}%`,
              width: `${detectedRing.sizePx}px`,
              height: `${detectedRing.sizePx}px`,
              transform: "translate(-50%, -50%)",
            }}
            className="absolute z-10 rounded-full border-2 border-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.7)] pointer-events-none"
          >
            <span className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
              Khoen chìa khóa
            </span>
          </div>
        )}

        {/* Proportional guide frame (shown in Auto-Fit before lock, and subtly in Manual Mode at 100% scale) */}
        {(cameraState === "active" || Boolean(uploadedBgUrl)) &&
          ((controlMode === "auto" && !targetDetected && !pinnedZipperPos) ||
            (controlMode === "manual" && scalePercent === 100)) && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center p-4">
              <div
                style={{
                  height: isKeyringContext ? "52%" : "86%",
                  aspectRatio: isHandContext
                    ? "3 / 4"
                    : isKeyringContext
                      ? "1 / 1"
                      : `${referenceContext.refWidthCm || 32} / ${customRefCm}`,
                }}
                className="max-w-[88%] rounded-2xl border-2 border-dashed border-white/35 flex items-end justify-center pb-2.5 px-2"
              >
                <span className="px-3 py-1 rounded-full bg-black/70 text-white/95 text-[11px] font-medium text-center">
                  {isHandContext
                    ? "Đưa bàn tay vừa khung để giữ tỷ lệ 1:1"
                    : isKeyringContext
                      ? "Đưa chìa khóa có khoen tròn vào khung (hoặc chuyển Tự chỉnh tay)"
                      : `Đặt ${referenceContext.shortLabel} (${customRefCm}×${referenceContext.refWidthCm || 32}cm) vừa khung để giữ tỷ lệ 1:1`}
                </span>
              </div>
            </div>
          )}

        {cameraState === "starting" && !uploadedBgUrl && (
          <div className="relative z-10 text-center text-white px-6">
            <div className="w-8 h-8 border-2 border-[#E06D53] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs font-medium text-gray-200">Đang khởi động camera...</p>
          </div>
        )}

        {cameraState === "error" && !uploadedBgUrl && (
          <div className="relative z-10 max-w-sm text-center bg-black/70 backdrop-blur-md text-white p-5 rounded-2xl border border-white/10 mx-4">
            <FaVideoSlash className="text-2xl text-[#E06D53] mx-auto mb-2" />
            <p className="text-xs leading-relaxed text-gray-200">{cameraError}</p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E06D53] hover:bg-[#c95b42] text-white text-xs font-bold cursor-pointer"
            >
              <FaImage />
              <span>Chọn ảnh bàn tay / balo từ máy</span>
            </button>
          </div>
        )}

        {/* Product Overlay */}
        {(cameraState === "active" || Boolean(uploadedBgUrl)) && (
          <div
            onPointerDown={handleOverlayPointerDown}
            style={{
              left: `${activePos.x}%`,
              top: `${activePos.y}%`,
              height: `${activeHeightPx}px`,
              transform: isHandContext
                ? `translate(-50%, -50%) rotate(${activeRotation}deg)`
                : `translate(-50%, -14%) rotate(${activeRotation}deg)`,
            }}
            className={`absolute z-20 select-none flex items-center justify-center ${controlMode === "manual"
                ? isDragging
                  ? "cursor-grabbing scale-[1.03]"
                  : "cursor-grab"
                : "transition-all duration-150 pointer-events-none"
              }`}
            title={controlMode === "manual" ? "Kéo để di chuyển móc khóa" : "Tự động gắn vào khóa kéo"}
          >
            {/* Zipper ring indicator when anchored to bag/backpack */}
            {!isHandContext && (
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white shadow-sm" />
            )}
            <img
              src={productImage}
              alt={`${productTitle} - ${sizeLabel}`}
              style={{
                height: "100%",
                width: "auto",
                filter: "drop-shadow(0 12px 18px rgba(0, 0, 0, 0.5))",
              }}
              className="object-contain pointer-events-none select-none"
              draggable={false}
            />
            {customText.trim() && (
              <span
                style={{
                  fontFamily: resolveEngravingFontFamily(customFont),
                  textShadow: "0 1px 6px rgba(0, 0, 0, 0.9)",
                }}
                className={`absolute inset-x-1 bottom-[20%] text-center text-[11px] sm:text-xs font-bold text-white leading-tight truncate pointer-events-none px-1 ${isUppercaseEngravingFont(customFont) ? "uppercase" : ""
                  }`}
              >
                {customText}
              </span>
            )}
          </div>
        )}

        {/* Top-left Status Badge */}
        <div className="absolute top-3 left-3 z-20 pointer-events-none">
          <span
            className={`px-2.5 py-1 rounded-lg backdrop-blur-sm text-white text-[11px] font-bold ${controlMode === "auto" && targetDetected ? "bg-emerald-600/85" : "bg-black/70"
              }`}
          >
            {controlMode === "auto"
              ? targetDetected
                ? `Auto-Fit AI 1:1 • Size ${sizeLabel}`
                : `Auto-Fit • Size ${sizeLabel}`
              : targetDetected
                ? `Tự chỉnh + AI Scale 1:1 • ${sizeLabel}`
                : `Tự chỉnh (1:1) • Size ${sizeLabel}`}
          </span>
        </div>

        {/* Snapshot preview overlay */}
        {snapshotUrl && (
          <div className="absolute inset-0 z-30 bg-black/85 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-3">
            <img
              src={snapshotUrl}
              alt="Ảnh ướm thử Craft3D"
              className="max-h-[260px] rounded-xl border border-white/20 shadow-xl object-contain"
            />
            <div className="flex items-center gap-2">
              <a
                href={snapshotUrl}
                download={`craft3d-tryon-${sizeLabel}.png`}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E06D53] hover:bg-[#c95b42] text-white text-xs font-bold"
              >
                <FaDownload />
                <span>Tải ảnh về</span>
              </a>
              <button
                type="button"
                onClick={() => setSnapshotUrl(null)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
              >
                <FaTrash />
                <span>Chụp lại</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      {controlMode === "manual" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white p-3 rounded-xl border border-gray-200">
          <label className="flex flex-col gap-1 text-[11px] font-bold text-gray-700">
            <span className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1">
                <FaRotateRight className="text-[#E06D53]" /> Xoay góc
              </span>
              <span className="text-gray-500">{rotation}°</span>
            </span>
            <input
              type="range"
              min={-180}
              max={180}
              value={rotation}
              onChange={(e) => setRotation(Number(e.target.value))}
              className="accent-[#E06D53] cursor-pointer"
            />
          </label>

          <label className="flex flex-col gap-1 text-[11px] font-bold text-gray-700">
            <span className="flex items-center justify-between">
              <span>Tỷ lệ khoảng cách</span>
              <span className="text-gray-500">{scalePercent}%</span>
            </span>
            <input
              type="range"
              min={40}
              max={180}
              value={scalePercent}
              onChange={(e) => setScalePercent(Number(e.target.value))}
              className="accent-[#E06D53] cursor-pointer"
            />
          </label>
        </div>
      ) : (
        <div className="bg-white px-3.5 py-2.5 rounded-xl border border-gray-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600">
          <div className="flex items-center gap-2">
            <span>
              Chiều cao thật của <strong>{referenceContext.shortLabel}</strong>:
            </span>
            <div className="inline-flex items-center gap-1 bg-gray-100 rounded-lg px-1.5 py-0.5">
              <button
                type="button"
                onClick={() => setCustomRefCm((v) => Math.max(10, v - 1))}
                className="p-1 hover:text-[#E06D53] cursor-pointer"
                aria-label="Giảm kích thước tham chiếu"
              >
                <FaMinus className="text-[10px]" />
              </button>
              <span className="font-bold text-[#1E2229] min-w-[38px] text-center">
                {customRefCm} cm
              </span>
              <button
                type="button"
                onClick={() => setCustomRefCm((v) => Math.min(80, v + 1))}
                className="p-1 hover:text-[#E06D53] cursor-pointer"
                aria-label="Tăng kích thước tham chiếu"
              >
                <FaPlus className="text-[10px]" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {pinnedZipperPos && (
              <button
                type="button"
                onClick={() => setPinnedZipperPos(null)}
                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold hover:bg-emerald-100 cursor-pointer"
              >
                Bỏ ghim (AI tự tìm)
              </button>
            )}
            <button
              type="button"
              onClick={() => switchControlMode("manual")}
              className="text-[#E06D53] font-bold hover:underline shrink-0 cursor-pointer"
            >
              Chuyển sang Tự chỉnh tay
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraTryOnStage;
