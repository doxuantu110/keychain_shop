"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  FaXmark,
  FaRulerVertical,
  FaRulerCombined,
  FaCheck,
  FaCamera,
  FaCube,
} from "react-icons/fa6";
import { ProductVariant } from "@/types/product";
import { trackArEvent } from "@/lib/arTracking";
import {
  isUppercaseEngravingFont,
  resolveEngravingFontFamily,
} from "@/lib/customFontStyles";
import CameraTryOnStage from "./CameraTryOnStage";
import Model3DArViewer from "./Model3DArViewer";

export const REAL_KEYCHAIN_SIZE_IMAGES: Record<"6cm" | "8cm" | "10cm", string> = {
  "6cm": "/images/products/keychain-real-6cm.png",
  "8cm": "/images/products/keychain-real-8cm.png",
  "10cm": "/images/products/keychain-real-10cm.png",
};

export interface SizeOption {
  id: "6cm" | "8cm" | "10cm";
  cm: number;
  widthCm: number;
  label: string;
  badge?: string;
  desc: string;
}

export const SIZE_OPTIONS: SizeOption[] = [
  { id: "6cm", cm: 6, widthCm: 2.0, label: "6 cm", desc: "Nhỏ gọn • Móc chìa khóa" },
  { id: "8cm", cm: 8, widthCm: 2.6, label: "8 cm", badge: "Phổ biến", desc: "Cân đối • Vừa tay & túi" },
  { id: "10cm", cm: 10, widthCm: 3.2, label: "10 cm", desc: "Nổi bật • Treo balo, cặp" },
];

export type ModelPresetId = "hand-adult" | "keyring" | "crossbody" | "handbag" | "backpack";

export interface ModelPreset {
  id: ModelPresetId;
  shortLabel: string;
  fullLabel: string;
  refCm: number;
  refWidthCm: number;
  anchor: { x: number; y: number };
  refDesc: string;
}

export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: "hand-adult",
    shortLabel: "✋ Bàn tay (18cm)",
    fullLabel: "Bàn tay tiêu chuẩn (18 cm)",
    refCm: 18.0,
    refWidthCm: 10.0,
    anchor: { x: 50, y: 53 },
    refDesc: "Bàn tay chuẩn: Dài 18 cm",
  },
  {
    id: "keyring",
    shortLabel: "🔑 Chìa khóa",
    fullLabel: "Chìa khóa có khoen tròn (~8.5 cm)",
    refCm: 8.5,
    refWidthCm: 3.5,
    anchor: { x: 50, y: 38 },
    refDesc: "Chìa khóa + khoen tròn: Dài 8.5 cm (Khoen 2.8 cm)",
  },
  {
    id: "crossbody",
    shortLabel: "💼 Cặp quai chéo",
    fullLabel: "Cặp quai chéo (22 × 28 cm)",
    refCm: 22.0,
    refWidthCm: 28.0,
    anchor: { x: 78, y: 50 },
    refDesc: "Cặp quai chéo: Cao 22 × Rộng 28 cm",
  },
  {
    id: "handbag",
    shortLabel: "👜 Túi xách",
    fullLabel: "Túi xách tay (28 × 32 cm)",
    refCm: 28.0,
    refWidthCm: 32.0,
    anchor: { x: 64, y: 46 },
    refDesc: "Túi xách tay: Cao 28 × Rộng 32 cm",
  },
  {
    id: "backpack",
    shortLabel: "🎒 Cặp sinh viên",
    fullLabel: "Cặp sinh viên 15.6\" (42 × 32 × 18 cm)",
    refCm: 42.0,
    refWidthCm: 32.0,
    anchor: { x: 50, y: 55 },
    refDesc: "Cặp sinh viên (Laptop 15.6\"): 42 × 32 × 18 cm",
  },
];

// Cố định 1 thang đo vật lý duy nhất cho tất cả 4 tab: 1 cm = 10.5 px (khung 430px)
const UNIFORM_PX_PER_CM_AT_430 = 10.5;

type TryOnTab = "camera" | "model3d" | "scale";

interface VirtualTryOnModalProps {
  isOpen: boolean;
  onClose: () => void;
  productId?: string;
  productTitle?: string;
  productImage?: string;
  glbUrl?: string | null;
  usdzUrl?: string | null;
  selectedVariant?: ProductVariant | null;
  customText?: string;
  customFont?: string;
}

const VirtualTryOnModal: React.FC<VirtualTryOnModalProps> = ({
  isOpen,
  onClose,
  productId,
  productTitle = "Móc khóa 3D thẻ bài",
  productImage,
  glbUrl = null,
  usdzUrl = null,
  selectedVariant = null,
  customText = "",
  customFont = "",
}) => {
  const has3DModel = Boolean(glbUrl || usdzUrl);
  const [activeTab, setActiveTab] = useState<TryOnTab>(has3DModel ? "model3d" : "camera");
  const normalizedProductImg = productImage
    ? productImage.startsWith("/")
      ? productImage
      : `/${productImage}`
    : REAL_KEYCHAIN_SIZE_IMAGES["8cm"];
  const isTheBaiKeychain =
    normalizedProductImg.includes("keychain-the-bai") ||
    normalizedProductImg.includes("keychain-real");

  const [selectedModel, setSelectedModel] = useState<ModelPreset>(MODEL_PRESETS[0]); // Bàn tay (18cm)
  const [selectedSize, setSelectedSize] = useState<SizeOption>(SIZE_OPTIONS[1]); // 8cm
  const [showMeasureLine, setShowMeasureLine] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(has3DModel ? "model3d" : "camera");
    trackArEvent({
      type: "ar_open",
      productId,
      variantId: selectedVariant?.id || null,
      meta: { has3DModel, productTitle },
    });
  }, [isOpen, has3DModel, productId, selectedVariant?.id, productTitle]);

  useEffect(() => {
    if (!selectedVariant?.sizeLabel) return;
    const normalized = selectedVariant.sizeLabel.toLowerCase().replace(/\s+/g, "");
    const matched = SIZE_OPTIONS.find((opt) => normalized.includes(opt.id));
    if (matched) {
      setSelectedSize(matched);
    }
  }, [selectedVariant?.sizeLabel]);

  const [pos, setPos] = useState<{ x: number; y: number }>(MODEL_PRESETS[0].anchor);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);

  const handleSelectModel = (model: ModelPreset) => {
    setSelectedModel(model);
    setPos(model.anchor);
  };

  const handleKeychainPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!stageRef.current) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = stageRef.current.getBoundingClientRect();
    const currentPxX = (pos.x / 100) * rect.width;
    const currentPxY = (pos.y / 100) * rect.height;
    dragOffset.current = {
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
    setPos({
      x: Math.min(88, Math.max(12, clickX)),
      y: Math.min(88, Math.max(12, clickY)),
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const newX = ((e.clientX - rect.left - dragOffset.current.dx) / rect.width) * 100;
    const newY = ((e.clientY - rect.top - dragOffset.current.dy) / rect.height) * 100;
    setPos({
      x: Math.min(88, Math.max(12, newX)),
      y: Math.min(88, Math.max(12, newY)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging) {
      setIsDragging(false);
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {}
    }
  };

  if (!isOpen) return null;

  // 1 thang đo vật lý cố định cho cả 4 mẫu
  const stageH = stageRef.current?.clientHeight || 430;
  const pxPerCm = (stageH / 430) * UNIFORM_PX_PER_CM_AT_430;

  const totalRealCm = isTheBaiKeychain ? selectedSize.cm + 4.0 : selectedSize.cm;
  const keychainHeightPx = Math.round(totalRealCm * pxPerCm);

  const handSvgSizePx = Math.round((18 * pxPerCm) / (274 / 460));
  const keyringSvgSizePx = Math.round((8.5 * pxPerCm) / (300 / 460));
  const crossbodySvgSizePx = Math.round((22 * pxPerCm) / (242 / 460));
  const handbagSvgSizePx = Math.round((28 * pxPerCm) / (310 / 460));
  const backpackSvgSizePx = Math.round((42 * pxPerCm) / (348 / 460));

  const activeKeychainImage = isTheBaiKeychain
    ? REAL_KEYCHAIN_SIZE_IMAGES[selectedSize.id]
    : normalizedProductImg;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl max-w-4xl w-full shadow-2xl border border-gray-200 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#1E2229] text-[#E06D53] flex items-center justify-center shadow-xs">
              {activeTab === "model3d" ? (
                <FaCube className="text-base" />
              ) : activeTab === "camera" ? (
                <FaCamera className="text-base" />
              ) : (
                <FaRulerCombined className="text-base" />
              )}
            </span>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-[#1E2229] tracking-tight">
                AR Commerce & Virtual Try-On
              </h3>
              <p className="text-xs text-gray-500">
                Ướm thử qua Camera, xem 3D AR hoặc so sánh kích thước 1:1
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Mode Switcher Tabs */}
            <div className="inline-flex items-center bg-gray-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setActiveTab("camera")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "camera"
                    ? "bg-[#1E2229] text-white shadow-2xs"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                <FaCamera className="text-[11px]" />
                <span>Camera</span>
              </button>

              {has3DModel && (
                <button
                  type="button"
                  onClick={() => setActiveTab("model3d")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    activeTab === "model3d"
                      ? "bg-[#1E2229] text-white shadow-2xs"
                      : "text-gray-600 hover:text-black"
                  }`}
                >
                  <FaCube className="text-[11px]" />
                  <span>3D & AR</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setActiveTab("scale")}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  activeTab === "scale"
                    ? "bg-[#1E2229] text-white shadow-2xs"
                    : "text-gray-600 hover:text-black"
                }`}
              >
                <FaRulerCombined className="text-[11px]" />
                <span>Tỷ lệ 1:1</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 hover:text-black flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Đóng"
            >
              <FaXmark />
            </button>
          </div>
        </div>

        {/* BODY */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* CỘT TRÁI (7/12): STAGE THEO TAB */}
          <div className="lg:col-span-7 p-4 sm:p-6 bg-[#F6F4EF] flex flex-col">
            {activeTab !== "model3d" && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 mb-3.5">
                {MODEL_PRESETS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectModel(m)}
                    className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer truncate ${
                      selectedModel.id === m.id
                        ? "bg-[#1E2229] text-white border-[#1E2229] shadow-xs"
                        : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                    }`}
                  >
                    {m.shortLabel}
                  </button>
                ))}
              </div>
            )}

            {activeTab === "camera" ? (
              <CameraTryOnStage
                productId={productId}
                variantId={selectedVariant?.id || null}
                productTitle={productTitle}
                productImage={activeKeychainImage}
                sizeLabel={selectedSize.label}
                sizeCm={totalRealCm}
                referenceContext={selectedModel}
                customText={customText}
                customFont={customFont}
              />
            ) : activeTab === "model3d" ? (
              <Model3DArViewer
                productId={productId}
                variantId={selectedVariant?.id || null}
                productTitle={productTitle}
                posterImage={normalizedProductImg}
                glbUrl={glbUrl}
                usdzUrl={usdzUrl}
              />
            ) : (
              <>
            {/* KHUNG HIỂN THỊ CHÍNH */}
            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              style={{
                backgroundImage: "radial-gradient(rgba(30,34,41,0.08) 1px, transparent 1px)",
                backgroundSize: `${Math.round(pxPerCm * 2)}px ${Math.round(pxPerCm * 2)}px`,
              }}
              className="relative w-full h-[410px] sm:h-[430px] rounded-2xl bg-[#EAE6DC] border border-gray-300/80 overflow-hidden select-none flex items-center justify-center cursor-crosshair"
            >
              {/* Nút Hiện/Ẩn kích thước mẫu */}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMeasureLine((v) => !v);
                }}
                className="absolute top-3 left-3 z-30 inline-flex items-center gap-1.5 bg-white/95 hover:bg-white px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-700 shadow-2xs cursor-pointer"
              >
                <FaRulerCombined className="text-[#10B981]" />
                <span>{showMeasureLine ? "Ẩn kích thước" : "Hiện kích thước"}</span>
              </button>

              {showMeasureLine && (
                <div className="absolute top-3 right-3 z-20 pointer-events-none">
                  <span className="px-2.5 py-1 rounded-lg bg-[#1E2229]/85 text-white text-[11px] font-semibold">
                    {selectedModel.refDesc}
                  </span>
                </div>
              )}

              {/* VẬT MẪU */}
              <div className="relative w-full h-full flex items-center justify-center pointer-events-none overflow-hidden">
                {selectedModel.id === "hand-adult" ? (
                  /* 1. BÀN TAY CHUẨN (18 CM) */
                  <svg
                    viewBox="0 0 460 460"
                    style={{ width: `${handSvgSizePx}px`, height: `${handSvgSizePx}px` }}
                    className="shrink-0"
                  >
                    <defs>
                      <linearGradient id="skinToneClean" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F6D5B8" />
                        <stop offset="55%" stopColor="#ECC19C" />
                        <stop offset="100%" stopColor="#DDA87E" />
                      </linearGradient>
                      <filter id="handShadowClean" x="-10%" y="-10%" width="120%" height="120%">
                        <feDropShadow dx="0" dy="8" stdDeviation="10" floodOpacity="0.14" />
                      </filter>
                    </defs>
                    <g filter="url(#handShadowClean)">
                      <path
                        d="M148 450 L148 345 C128 318 118 282 122 238 C124 214 140 206 149 220 L152 132 C153 112 178 112 180 132 L183 204 L191 96 C192 75 219 75 220 96 L222 198 L233 90 C235 70 262 72 261 92 L256 204 L272 114 C276 96 301 100 298 119 L285 224 L312 164 C320 148 344 156 336 174 L306 264 C298 302 284 328 268 346 L268 450 Z"
                        fill="url(#skinToneClean)"
                        stroke="#C89269"
                        strokeWidth="2"
                      />
                    </g>
                    {showMeasureLine && (
                      <g opacity="0.9">
                        <line x1="208" y1="78" x2="208" y2="352" stroke="#10B981" strokeWidth="3" strokeDasharray="7 4" />
                        <circle cx="208" cy="78" r="6" fill="#10B981" />
                        <circle cx="208" cy="352" r="6" fill="#10B981" />
                      </g>
                    )}
                  </svg>
                ) : selectedModel.id === "keyring" ? (
                  /* 1B. CHÌA KHÓA + KHOEN TRÒN (8.5 CM) */
                  <svg
                    viewBox="0 0 460 460"
                    style={{ width: `${keyringSvgSizePx}px`, height: `${keyringSvgSizePx}px` }}
                    className="shrink-0"
                  >
                    <defs>
                      <linearGradient id="krMetal" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F8FAFC" />
                        <stop offset="50%" stopColor="#CBD5E1" />
                        <stop offset="100%" stopColor="#64748B" />
                      </linearGradient>
                      <filter id="krShadow" x="-15%" y="-15%" width="130%" height="130%">
                        <feDropShadow dx="0" dy="10" stdDeviation="10" floodOpacity="0.24" />
                      </filter>
                    </defs>
                    <g filter="url(#krShadow)">
                      {/* Khoen tròn kim loại */}
                      <circle cx="230" cy="130" r="52" fill="none" stroke="url(#krMetal)" strokeWidth="14" />
                      <circle cx="230" cy="130" r="46" fill="none" stroke="#94A3B8" strokeWidth="2" />
                      {/* Mắt nối */}
                      <rect x="221" y="176" width="18" height="24" rx="6" fill="url(#krMetal)" stroke="#475569" strokeWidth="1.5" />
                      {/* Thân chìa khóa */}
                      <path
                        d="M198 196 L262 196 C272 196 278 204 278 214 L278 240 C278 250 270 256 260 256 L244 256 L244 374 L232 388 L218 374 L218 352 L226 344 L218 334 L218 318 L228 310 L218 300 L218 256 L200 256 C190 256 182 250 182 240 L182 214 C182 204 190 196 198 196 Z"
                        fill="url(#krMetal)"
                        stroke="#475569"
                        strokeWidth="2.5"
                      />
                      <circle cx="230" cy="222" r="10" fill="#EAE6DC" stroke="#64748B" strokeWidth="2" />
                    </g>
                    {showMeasureLine && (
                      <g opacity="0.9">
                        <line x1="154" y1="78" x2="154" y2="388" stroke="#10B981" strokeWidth="3" strokeDasharray="6 4" />
                        <line x1="146" y1="78" x2="176" y2="78" stroke="#10B981" strokeWidth="2" />
                        <line x1="146" y1="388" x2="215" y2="388" stroke="#10B981" strokeWidth="2" />
                      </g>
                    )}
                  </svg>
                ) : selectedModel.id === "crossbody" ? (
                  /* 2. CẶP QUAI CHÉO (22 CM) */
                  <svg
                    viewBox="0 0 460 460"
                    style={{ width: `${crossbodySvgSizePx}px`, height: `${crossbodySvgSizePx}px` }}
                    className="shrink-0"
                  >
                    <defs>
                      <linearGradient id="cbCanvasC" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#334155" />
                        <stop offset="100%" stopColor="#1E293B" />
                      </linearGradient>
                      <linearGradient id="cbMetalC" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#E2E8F0" />
                        <stop offset="100%" stopColor="#64748B" />
                      </linearGradient>
                      <filter id="cbDropC" x="-10%" y="-10%" width="120%" height="120%">
                        <feDropShadow dx="0" dy="14" stdDeviation="14" floodOpacity="0.22" />
                      </filter>
                    </defs>
                    <path d="M95 162 L40 20 M365 162 L420 20" fill="none" stroke="#1E293B" strokeWidth="22" strokeLinecap="round" />
                    <path d="M95 162 L40 20 M365 162 L420 20" fill="none" stroke="#475569" strokeWidth="12" strokeDasharray="2 3" />
                    <g filter="url(#cbDropC)">
                      <rect x="75" y="148" width="310" height="242" rx="26" fill="url(#cbCanvasC)" stroke="#0F172A" strokeWidth="2.5" />
                      <path d="M75 168 C75 154 86 148 100 148 L360 148 C374 148 385 154 385 168 L385 280 C385 294 374 304 360 304 L100 304 C86 304 75 294 75 280 Z" fill="#3E4C63" stroke="#0F172A" strokeWidth="2" />
                      <rect x="132" y="148" width="22" height="172" rx="4" fill="#1E293B" />
                      <rect x="306" y="148" width="22" height="172" rx="4" fill="#1E293B" />
                      <rect x="129" y="294" width="28" height="22" rx="4" fill="url(#cbMetalC)" />
                      <rect x="303" y="294" width="28" height="22" rx="4" fill="url(#cbMetalC)" />
                      <rect x="364" y="156" width="24" height="16" rx="4" fill="#0F172A" />
                      <circle cx="376" cy="180" r="10" fill="none" stroke="url(#cbMetalC)" strokeWidth="4.5" />
                    </g>
                    {showMeasureLine && (
                      <g opacity="0.85">
                        <line x1="50" y1="148" x2="50" y2="390" stroke="#10B981" strokeWidth="2.5" strokeDasharray="5 3" />
                        <line x1="44" y1="148" x2="80" y2="148" stroke="#10B981" strokeWidth="1.8" />
                        <line x1="44" y1="390" x2="80" y2="390" stroke="#10B981" strokeWidth="1.8" />
                      </g>
                    )}
                  </svg>
                ) : selectedModel.id === "handbag" ? (
                  /* 3. TÚI XÁCH TAY (28 CM) */
                  <svg
                    viewBox="0 0 460 460"
                    style={{ width: `${handbagSvgSizePx}px`, height: `${handbagSvgSizePx}px` }}
                    className="shrink-0"
                  >
                    <defs>
                      <linearGradient id="hbLeatherC" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#9C6B49" />
                        <stop offset="100%" stopColor="#6D452B" />
                      </linearGradient>
                      <linearGradient id="goldRingC" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#FDE68A" />
                        <stop offset="50%" stopColor="#D97706" />
                        <stop offset="100%" stopColor="#92400E" />
                      </linearGradient>
                      <filter id="hbDropC" x="-10%" y="-10%" width="120%" height="120%">
                        <feDropShadow dx="0" dy="14" stdDeviation="14" floodOpacity="0.22" />
                      </filter>
                    </defs>
                    <path d="M160 150 C160 68 300 68 300 150" fill="none" stroke="#5C3821" strokeWidth="16" strokeLinecap="round" />
                    <path d="M160 150 C160 68 300 68 300 150" fill="none" stroke="#8B5A38" strokeWidth="10" strokeLinecap="round" />
                    <g filter="url(#hbDropC)">
                      <path d="M95 148 L365 148 L385 388 C386 398 378 406 368 406 L92 406 C82 406 74 398 75 388 Z" fill="url(#hbLeatherC)" stroke="#52321D" strokeWidth="2.5" />
                      <path d="M95 148 L365 148 L355 245 C354 256 344 265 332 265 L128 265 C116 265 106 256 105 245 Z" fill="#875838" stroke="#5C3821" strokeWidth="2" />
                      <path d="M103 156 L357 156 L348 242 C347 251 339 258 329 258 L131 258 C121 258 113 251 112 242 Z" fill="none" stroke="#D6B297" strokeWidth="1.2" strokeDasharray="4 3" opacity="0.65" />
                      <rect x="216" y="246" width="28" height="24" rx="5" fill="url(#goldRingC)" stroke="#78350F" strokeWidth="1.5" />
                      <circle cx="160" cy="152" r="10" fill="none" stroke="url(#goldRingC)" strokeWidth="4.5" />
                      <circle cx="300" cy="152" r="10" fill="none" stroke="url(#goldRingC)" strokeWidth="4.5" />
                    </g>
                    {showMeasureLine && (
                      <g opacity="0.85">
                        <line x1="56" y1="86" x2="56" y2="406" stroke="#10B981" strokeWidth="2.5" strokeDasharray="5 3" />
                        <line x1="50" y1="86" x2="175" y2="86" stroke="#10B981" strokeWidth="1.8" />
                        <line x1="50" y1="406" x2="90" y2="406" stroke="#10B981" strokeWidth="1.8" />
                      </g>
                    )}
                  </svg>
                ) : (
                  /* 4. CẶP SINH VIÊN (42 CM) */
                  <svg
                    viewBox="0 0 460 460"
                    style={{ width: `${backpackSvgSizePx}px`, height: `${backpackSvgSizePx}px` }}
                    className="shrink-0"
                  >
                    <defs>
                      <linearGradient id="bpFabricC" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#3B4252" />
                        <stop offset="100%" stopColor="#242933" />
                      </linearGradient>
                      <linearGradient id="bpPocketC" x1="0%" y1="0%" x2="0%" y2="100%">
                        <stop offset="0%" stopColor="#434C5E" />
                        <stop offset="100%" stopColor="#2E3440" />
                      </linearGradient>
                      <linearGradient id="zipMetalC" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F1F5F9" />
                        <stop offset="100%" stopColor="#64748B" />
                      </linearGradient>
                      <filter id="bagDropC" x="-10%" y="-10%" width="120%" height="120%">
                        <feDropShadow dx="0" dy="14" stdDeviation="14" floodOpacity="0.22" />
                      </filter>
                    </defs>
                    <path d="M190 56 C190 30 270 30 270 56" fill="none" stroke="#1F242D" strokeWidth="14" strokeLinecap="round" />
                    <g filter="url(#bagDropC)">
                      <rect x="105" y="56" width="250" height="348" rx="56" fill="url(#bpFabricC)" stroke="#1B1F27" strokeWidth="2.5" />
                      <path d="M126 140 C126 76 334 76 334 140" fill="none" stroke="#1E2229" strokeWidth="6" />
                      <path d="M126 140 C126 76 334 76 334 140" fill="none" stroke="#94A3B8" strokeWidth="2" strokeDasharray="4 4" />
                      <rect x="128" y="175" width="204" height="196" rx="28" fill="url(#bpPocketC)" stroke="#1E2229" strokeWidth="2" />
                      <rect x="134" y="181" width="192" height="184" rx="22" fill="none" stroke="#64748B" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
                      <rect x="142" y="196" width="176" height="8" rx="4" fill="#181C23" />
                      <line x1="148" y1="200" x2="312" y2="200" stroke="#94A3B8" strokeWidth="2.5" strokeDasharray="3 3" />
                      <rect x="221" y="192" width="18" height="16" rx="4" fill="url(#zipMetalC)" stroke="#334155" strokeWidth="1.5" />
                      <circle cx="230" cy="214" r="7" fill="none" stroke="url(#zipMetalC)" strokeWidth="3.5" />
                      <rect x="200" y="340" width="60" height="18" rx="4" fill="#1E2229" />
                      <text x="230" y="352" textAnchor="middle" fill="#E2E8F0" fontSize="8.5" fontWeight="bold">
                        CRAFT3D
                      </text>
                    </g>
                  </svg>
                )}
              </div>

              {/* MÓC KHÓA THẬT */}
              <div
                onPointerDown={handleKeychainPointerDown}
                style={{
                  left: `${pos.x}%`,
                  top: `${pos.y}%`,
                  height: `${keychainHeightPx}px`,
                  transform: "translate(-50%, -22%)",
                }}
                className={`absolute z-20 cursor-grab active:cursor-grabbing select-none flex items-center justify-center ${
                  isDragging ? "scale-[1.03]" : "transition-[height,left,top] duration-200"
                }`}
                title="Giữ để kéo di chuyển vị trí móc khóa"
              >
                <img
                  src={activeKeychainImage}
                  alt={`${productTitle} - ${selectedSize.label}`}
                  style={{
                    height: "100%",
                    width: "auto",
                    filter: "drop-shadow(0 12px 16px rgba(10, 15, 24, 0.42))",
                  }}
                  className="object-contain pointer-events-none select-none"
                  draggable={false}
                />
                {customText.trim() && (
                  <span
                    style={{
                      fontFamily: resolveEngravingFontFamily(customFont),
                      textShadow: "0 1px 4px rgba(0, 0, 0, 0.85)",
                    }}
                    className={`absolute inset-x-1 bottom-[22%] text-center text-[10px] sm:text-xs font-bold text-white leading-tight truncate pointer-events-none px-1 ${
                      isUppercaseEngravingFont(customFont) ? "uppercase" : ""
                    }`}
                  >
                    {customText}
                  </span>
                )}
              </div>
            </div>
              </>
            )}
          </div>

          {/* CỘT PHẢI (5/12): BỐ CỤC TINH GỌN, CÂN ĐỐI */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between bg-white border-t lg:border-t-0 lg:border-l border-gray-100">
            <div>
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#1E2229] flex items-center gap-1.5 mb-3.5">
                <FaRulerVertical className="text-[#E06D53]" />
                <span>Chọn kích thước móc khóa</span>
              </span>

              {/* 3 thẻ chọn size xếp dọc sang trọng, cân đối chiều cao với khung trái */}
              <div className="flex flex-col gap-3">
                {SIZE_OPTIONS.map((opt) => {
                  const active = selectedSize.id === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedSize(opt)}
                      className={`w-full p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                        active
                          ? "border-[#E06D53] bg-[#FDF2EE]/90 shadow-xs"
                          : "border-gray-200 hover:border-gray-300 bg-[#FAF9F6]"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-extrabold text-[#1E2229]">{opt.label}</span>
                          {opt.badge && (
                            <span className="px-2 py-0.5 rounded-full bg-[#E06D53] text-white text-[10px] font-extrabold">
                              {opt.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
                        <p className="text-[11px] text-gray-400 mt-0.5">
                          Thân thẻ: {opt.cm} × {opt.widthCm} cm
                        </p>
                      </div>

                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center border-2 transition-colors ${
                          active
                            ? "bg-[#E06D53] border-[#E06D53] text-white"
                            : "border-gray-300 bg-white text-transparent"
                        }`}
                      >
                        <FaCheck className="text-[10px]" />
                      </span>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-gray-400 mt-4 leading-relaxed">
                Mẹo: Chạm hoặc giữ chuột kéo móc khóa trực tiếp trên hình để đặt vào vị trí bạn muốn.
              </p>
            </div>

            {/* FOOTER: 1 NÚT XÁC NHẬN CHÍNH GỌN ĐẸP */}
            <div className="mt-6 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent("craft3d:select-size", {
                      detail: { sizeId: selectedSize.id },
                    })
                  );
                  onClose();
                }}
                className="w-full py-3.5 px-5 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
              >
                Chọn kích thước {selectedSize.label}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VirtualTryOnModal;
