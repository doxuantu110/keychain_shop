"use client";

import React, { useState, useRef } from "react";
import {
  FaDownload,
  FaXmark,
  FaRulerVertical,
  FaRulerCombined,
} from "react-icons/fa6";

export const REAL_KEYCHAIN_SIZE_IMAGES: Record<"6cm" | "8cm" | "10cm", string> = {
  "6cm": "/images/products/keychain-real-6cm.png",
  "8cm": "/images/products/keychain-real-8cm.png",
  "10cm": "/images/products/keychain-real-10cm.png",
};

export interface SizeOption {
  id: "6cm" | "8cm" | "10cm";
  cm: number;
  label: string;
  badge?: string;
  desc: string;
}

export const SIZE_OPTIONS: SizeOption[] = [
  { id: "6cm", cm: 6, label: "6 cm", desc: "Nhỏ gọn" },
  { id: "8cm", cm: 8, label: "8 cm", badge: "Phổ biến", desc: "Vừa lòng bàn tay" },
  { id: "10cm", cm: 10, label: "10 cm", desc: "Nổi bật" },
];

export interface HandPreset {
  id: "kid" | "small" | "medium" | "large";
  label: string;
  shortLabel: string;
  lengthCm: number;
}

export const HAND_PRESETS: HandPreset[] = [
  { id: "kid", label: "tay trẻ em (13 cm)", shortLabel: "Trẻ em (13cm)", lengthCm: 13.0 },
  { id: "small", label: "tay nhỏ (16 cm)", shortLabel: "Nhỏ (16cm)", lengthCm: 16.0 },
  { id: "medium", label: "tay vừa (18 cm)", shortLabel: "Vừa (18cm)", lengthCm: 18.0 },
  { id: "large", label: "tay lớn (20 cm)", shortLabel: "Lớn (20cm)", lengthCm: 20.0 },
];

interface VirtualTryOnModalProps {
  isOpen: boolean;
  onClose: () => void;
  productTitle?: string;
  productImage?: string;
}

const VirtualTryOnModal: React.FC<VirtualTryOnModalProps> = ({
  isOpen,
  onClose,
  productTitle = "Móc khóa 3D thẻ bài",
  productImage,
}) => {
  const normalizedProductImg = productImage
    ? productImage.startsWith("/")
      ? productImage
      : `/${productImage}`
    : REAL_KEYCHAIN_SIZE_IMAGES["8cm"];
  const isTheBaiKeychain = normalizedProductImg.includes("keychain-the-bai") || normalizedProductImg.includes("keychain-real");

  const [selectedHand, setSelectedHand] = useState<HandPreset>(HAND_PRESETS[2]); // Mặc định Tay vừa (18cm)
  const [selectedSize, setSelectedSize] = useState<SizeOption>(SIZE_OPTIONS[1]); // Mặc định 8cm
  const [showMeasureLine, setShowMeasureLine] = useState<boolean>(false);

  // Vị trí kéo thả của móc khóa trên tay mẫu
  const [pos, setPos] = useState<{ x: number; y: number }>({ x: 50, y: 56 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const dragOffset = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);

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
      x: Math.min(86, Math.max(14, clickX)),
      y: Math.min(86, Math.max(14, clickY)),
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const newX = ((e.clientX - rect.left - dragOffset.current.dx) / rect.width) * 100;
    const newY = ((e.clientY - rect.top - dragOffset.current.dy) / rect.height) * 100;
    setPos({
      x: Math.min(86, Math.max(14, newX)),
      y: Math.min(86, Math.max(14, newY)),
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

  // Lưu ảnh mô phỏng về máy
  const handleDownloadSnapshot = async () => {
    const canvas = document.createElement("canvas");
    const width = 800;
    const height = 860;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const loadImg = (src: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const img = new window.Image();
        img.crossOrigin = "anonymous";
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = src;
      });

    try {
      ctx.fillStyle = "#EAE6DC";
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = "#1E2229";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(
        `Craft3D • Móc khóa ${selectedSize.label} trên ${selectedHand.label}`,
        36,
        52
      );

      const activeSrc = isTheBaiKeychain
        ? REAL_KEYCHAIN_SIZE_IMAGES[selectedSize.id]
        : normalizedProductImg;
      const kcImg = await loadImg(activeSrc);

      const stageW = stageRef.current?.clientWidth || 460;
      const ratioToCanvas = width / stageW;
      const targetHeight = keychainHeightPx * ratioToCanvas;
      const targetWidth = (kcImg.width / kcImg.height) * targetHeight;

      const centerX = (pos.x / 100) * width;
      const centerY = (pos.y / 100) * height;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.shadowColor = "rgba(15, 20, 28, 0.3)";
      ctx.shadowBlur = 22;
      ctx.shadowOffsetX = 4;
      ctx.shadowOffsetY = 10;
      ctx.drawImage(kcImg, -targetWidth / 2, -targetHeight / 2, targetWidth, targetHeight);
      ctx.restore();

      const link = document.createElement("a");
      link.download = `craft3d-kich-thuoc-${selectedSize.id}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch {
      alert("Không thể lưu ảnh, vui lòng thử lại!");
    }
  };

  if (!isOpen) return null;

  // CỐ ĐỊNH THANG ĐO VẬT LÝ (1 cm = hằng số cố định trên khung):
  // -> Đổi cỡ bàn tay (13 / 16 / 18 / 20 cm): BÀN TAY tự nhỏ lại / to ra, móc khóa ĐỨNG YÊN kích thước!
  // -> Đổi cỡ móc khóa (6 / 8 / 10 cm): MÓC KHÓA tự nhỏ lại / to ra, bàn tay ĐỨNG YÊN kích thước!
  const stageH = stageRef.current?.clientHeight || 430;
  // Trong SVG 460x460, chiều dài từ đầu ngón giữa (y=78) đến cổ tay (y=352) chiếm (274 / 460) chiều cao khung ở tỷ lệ 1.0 (= 18 cm)
  const baseHand18CmPx = stageH * (274 / 460);
  const fixedPxPerCm = baseHand18CmPx / 18.0;

  // Tỷ lệ phóng to / thu nhỏ của chính BÀN TAY theo cỡ tay đang chọn (lấy 18cm làm mốc 1.0)
  const handScale = selectedHand.lengthCm / 18.0;

  // Chiều cao cố định của MÓC KHÓA (thân 6/8/10cm + khoen xích thật ~4.0cm) — KHÔNG đổi khi chuyển cỡ tay!
  const totalRealCm = isTheBaiKeychain ? selectedSize.cm + 4.0 : selectedSize.cm;
  const keychainHeightPx = Math.round(totalRealCm * fixedPxPerCm);

  // Đánh giá siêu ngắn gọn, dễ hiểu trong 1 cái nhìn
  const lengthRatioPct = Math.round((selectedSize.cm / selectedHand.lengthCm) * 100);
  const verdict =
    lengthRatioPct <= 38
      ? {
          title: "Nhỏ gọn",
          detail: "Nằm lọt trong lòng bàn tay, không bị vướng.",
          style: "bg-emerald-50 border-emerald-200 text-emerald-800",
        }
      : lengthRatioPct <= 53
      ? {
          title: "Vừa tay",
          detail: "Cân đối nhất khi cầm tay hoặc móc chìa khóa.",
          style: "bg-[#FDF2EE] border-[#E06D53]/30 text-[#1E2229]",
        }
      : {
          title: "Khá lớn",
          detail: "Dài hơn nửa tay — hợp treo balo hoặc chọn cỡ nhỏ hơn.",
          style: "bg-amber-50 border-amber-200 text-amber-900",
        };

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
        {/* HEADER GỌN GÀNG, THỰC TẾ */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#1E2229] text-[#E06D53] flex items-center justify-center">
              <FaRulerCombined />
            </span>
            <div>
              <h3 className="font-extrabold text-base text-[#1E2229]">
                Mô Phỏng Kích Thước Trên Tay
              </h3>
              <p className="text-xs text-gray-500">
                So sánh trực quan bản 6cm, 8cm và 10cm trên từng cỡ bàn tay chuẩn
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center cursor-pointer"
            aria-label="Đóng"
          >
            <FaXmark />
          </button>
        </div>

        {/* BODY */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* CỘT TRÁI: KHUNG BÀN TAY MẪU */}
          <div className="lg:col-span-7 p-4 sm:p-5 bg-[#F6F4EF]">
            {/* 4 nút chọn cỡ bàn tay mẫu */}
            <div className="flex flex-wrap items-center gap-1.5 mb-3">
              {HAND_PRESETS.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedHand(h)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    selectedHand.id === h.id
                      ? "bg-[#1E2229] text-white border-[#1E2229] shadow-2xs"
                      : "bg-white text-gray-700 border-gray-200 hover:bg-gray-50"
                  }`}
                >
                  ✋ {h.shortLabel}
                </button>
              ))}
            </div>

            {/* KHUNG HIỂN THỊ CHÍNH */}
            <div
              ref={stageRef}
              onPointerDown={handleStagePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="relative w-full h-[400px] sm:h-[430px] rounded-2xl bg-[#EAE6DC] border border-gray-300/80 overflow-hidden select-none flex items-center justify-center cursor-crosshair"
            >
              {/* Nút Hiện/Ẩn đường đo */}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMeasureLine((v) => !v);
                }}
                className="absolute top-2.5 left-2.5 z-30 inline-flex items-center gap-1.5 bg-white/95 hover:bg-white px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-700 shadow-2xs cursor-pointer"
              >
                <FaRulerCombined className="text-[#10B981]" />
                <span>{showMeasureLine ? "Ẩn đường đo" : "Hiện đường đo"}</span>
              </button>

              {/* Bàn tay mẫu (Tự phóng to / thu nhỏ đúng theo 13cm - 16cm - 18cm - 20cm!) */}
              <div className="relative w-full h-full flex items-center justify-center pointer-events-none">
                <svg
                  viewBox="0 0 460 460"
                  style={{
                    transform: `scale(${handScale})`,
                    transformOrigin: "50% 60%",
                  }}
                  className="w-full h-full object-contain transition-transform duration-200 ease-out"
                >
                  <defs>
                    <linearGradient id="skinToneFinal" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#F6D5B8" />
                      <stop offset="55%" stopColor="#ECC19C" />
                      <stop offset="100%" stopColor="#DDA87E" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M148 450 L148 345 C128 318 118 282 122 238 C124 214 140 206 149 220 L152 132 C153 112 178 112 180 132 L183 204 L191 96 C192 75 219 75 220 96 L222 198 L233 90 C235 70 262 72 261 92 L256 204 L272 114 C276 96 301 100 298 119 L285 224 L312 164 C320 148 344 156 336 174 L306 264 C298 302 284 328 268 346 L268 450 Z"
                    fill="url(#skinToneFinal)"
                    stroke="#C89269"
                    strokeWidth="1.8"
                  />
                  {showMeasureLine && (
                    <g opacity="0.9">
                      <line
                        x1="208"
                        y1="78"
                        x2="208"
                        y2="352"
                        stroke="#10B981"
                        strokeWidth="2.5"
                        strokeDasharray="6 4"
                      />
                      <circle cx="208" cy="78" r="5" fill="#10B981" />
                      <circle cx="208" cy="352" r="5" fill="#10B981" />
                      <rect x="220" y="96" width="124" height="24" rx="6" fill="#059669" />
                      <text x="282" y="112" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="bold">
                        Dài tay: {selectedHand.lengthCm} cm
                      </text>
                    </g>
                  )}
                </svg>
              </div>

              {/* Móc khóa kéo thả */}
              <div
                onPointerDown={handleKeychainPointerDown}
                style={{
                  left: `${pos.x}%`,
                  top: `${pos.y}%`,
                  height: `${keychainHeightPx}px`,
                  transform: "translate(-50%, -50%)",
                }}
                className={`absolute z-20 cursor-grab active:cursor-grabbing select-none flex items-center justify-center ${
                  isDragging ? "scale-[1.03]" : "transition-[height] duration-150"
                }`}
                title="Giữ để kéo di chuyển vị trí móc khóa"
              >
                <img
                  src={activeKeychainImage}
                  alt={`${productTitle} - ${selectedSize.label}`}
                  style={{
                    height: "100%",
                    width: "auto",
                    filter: "drop-shadow(0 12px 16px rgba(15, 20, 28, 0.35))",
                  }}
                  className="object-contain pointer-events-none select-none"
                  draggable={false}
                />
              </div>
            </div>
          </div>

          {/* CỘT PHẢI: CHỌN SIZE + ĐÁNH GIÁ NGẮN GỌN */}
          <div className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between bg-white border-t lg:border-t-0 lg:border-l border-gray-100">
            <div className="space-y-5">
              {/* 1. Chọn kích thước 6cm / 8cm / 10cm */}
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#1E2229] flex items-center gap-1.5 mb-3">
                  <FaRulerVertical className="text-[#E06D53]" />
                  <span>Chọn kích thước móc khóa</span>
                </span>

                <div className="grid grid-cols-3 gap-2.5">
                  {SIZE_OPTIONS.map((opt) => {
                    const active = selectedSize.id === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedSize(opt)}
                        className={`relative py-4 px-2 rounded-2xl border-2 text-center transition-all cursor-pointer ${
                          active
                            ? "border-[#E06D53] bg-[#FDF2EE] shadow-xs"
                            : "border-gray-200 hover:border-gray-300 bg-[#FAF9F6]"
                        }`}
                      >
                        {opt.badge && (
                          <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.2 rounded-full bg-[#E06D53] text-white text-[9px] font-extrabold">
                            {opt.badge}
                          </span>
                        )}
                        <div className="text-lg font-extrabold text-[#1E2229]">{opt.label}</div>
                        <div className="text-[11px] text-gray-500 mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Đánh giá ngắn gọn, dễ hiểu */}
              <div className={`p-4 rounded-2xl border ${verdict.style}`}>
                <div className="text-sm font-extrabold">
                  {verdict.title} ({selectedSize.label} / {selectedHand.lengthCm} cm tay)
                </div>
                <p className="text-xs mt-1 opacity-90">{verdict.detail}</p>
              </div>

              <p className="text-[11px] text-gray-400">
                Mẹo: Chạm hoặc kéo móc khóa để đặt thử ở các vị trí khác nhau trên bàn tay.
              </p>
            </div>

            {/* FOOTER */}
            <div className="mt-6 pt-4 border-t border-gray-100 flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleDownloadSnapshot}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#FAF9F6] hover:bg-gray-100 text-[#1E2229] border border-gray-200 text-xs font-bold cursor-pointer"
              >
                <FaDownload className="text-[#E06D53]" />
                <span>Lưu ảnh</span>
              </button>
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
                className="flex-1 py-3 px-5 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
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
