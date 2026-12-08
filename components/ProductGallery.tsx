"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { FaMagnifyingGlassPlus, FaXmark, FaRulerCombined, FaCube, FaCamera } from "react-icons/fa6";
import { ProductImage, ProductVariant } from "@/types/product";
import {
  isUppercaseEngravingFont,
  resolveEngravingFontFamily,
} from "@/lib/customFontStyles";
import VirtualTryOnModal from "./VirtualTryOnModal";

const DEFAULT_FALLBACK_IMAGE = "/images/products/keychain-the-bai-front-back.jpg";

function resolveImageSrc(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return DEFAULT_FALLBACK_IMAGE;
  const trimmed = raw.trim();
  if (!trimmed) return DEFAULT_FALLBACK_IMAGE;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return `/${trimmed}`;
}

function sortProductImages(list: ProductImage[]): ProductImage[] {
  return [...list].sort((a, b) => {
    const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
    if (orderDiff !== 0) return orderDiff;
    return (a.imageID || "").localeCompare(b.imageID || "");
  });
}

interface GalleryDisplayItem {
  src: string;
  label: string;
  caption: string;
}

function buildDisplayItem(src: string, alt?: string | null, index = 0): GalleryDisplayItem {
  if (alt && alt.trim()) {
    return { src, label: alt.trim(), caption: alt.trim() };
  }
  if (src.includes("detail")) {
    return {
      src,
      label: "Chi tiết in 3D",
      caption: "Cận cảnh độ sắc nét của lớp in 0.16mm và biểu tượng mặt trước",
    };
  }
  if (src.includes("render")) {
    return {
      src,
      label: "Bản vẽ 3D CAD",
      caption: "Thiết kế kỹ thuật số ba góc độ: mặt trước, mặt sau và cạnh bên",
    };
  }
  if (index === 0) {
    return {
      src,
      label: "Tổng thể sản phẩm",
      caption: "Hình ảnh sản phẩm thực tế Craft3D",
    };
  }
  return {
    src,
    label: `Ảnh ${index + 1}`,
    caption: "Chi tiết sản phẩm in 3D",
  };
}

interface ProductGalleryProps {
  productId?: string;
  mainImage: string;
  images: ProductImage[];
  title: string;
  arEnabled?: boolean;
  glbUrl?: string | null;
  usdzUrl?: string | null;
  selectedVariant?: ProductVariant | null;
  variants?: ProductVariant[];
  customText?: string;
  customFont?: string;
}

const ProductGallery: React.FC<ProductGalleryProps> = ({
  productId,
  mainImage,
  images = [],
  title,
  arEnabled = true,
  glbUrl = null,
  usdzUrl = null,
  selectedVariant = null,
  variants = [],
  customText = "",
  customFont = "",
}) => {
  const uniqueImages = useMemo<GalleryDisplayItem[]>(() => {
    const safeImages = Array.isArray(images) ? images : [];
    const generalImages = sortProductImages(safeImages.filter((img) => !img.variantId));

    let variantImages = selectedVariant
      ? sortProductImages(safeImages.filter((img) => img.variantId === selectedVariant.id))
      : [];

    // Fallback: if selected size has no direct image, match images from another size of the same color/type
    if (selectedVariant && variantImages.length === 0 && selectedVariant.color) {
      const sameColorVariantIds = new Set(
        variants
          .filter((v) => v.color && v.color.toLowerCase() === selectedVariant.color!.toLowerCase())
          .map((v) => v.id)
      );
      variantImages = sortProductImages(
        safeImages.filter((img) => img.variantId && sameColorVariantIds.has(img.variantId))
      );
    }

    const sourceList: GalleryDisplayItem[] = [];

    if (selectedVariant && variantImages.length > 0) {
      variantImages.forEach((item, idx) => {
        sourceList.push(buildDisplayItem(resolveImageSrc(item.image), item.alt, idx));
      });
    } else {
      const mainSrc = resolveImageSrc(mainImage);
      const hasMainInGeneral = generalImages.some((g) => resolveImageSrc(g.image) === mainSrc);
      if (mainImage && !hasMainInGeneral) {
        sourceList.push(buildDisplayItem(mainSrc, null, 0));
      }
      generalImages.forEach((item, idx) => {
        sourceList.push(buildDisplayItem(resolveImageSrc(item.image), item.alt, idx + (hasMainInGeneral ? 0 : 1)));
      });
    }

    if (sourceList.length === 0) {
      sourceList.push(buildDisplayItem(DEFAULT_FALLBACK_IMAGE, title, 0));
    }

    return sourceList.filter(
      (item, index, self) => index === self.findIndex((t) => t.src === item.src)
    );
  }, [images, mainImage, selectedVariant, variants, title]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [isArModalOpen, setIsArModalOpen] = useState(false);
  const [failedSrcs, setFailedSrcs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setActiveIndex(0);
  }, [selectedVariant?.id]);

  const safeIndex = activeIndex < uniqueImages.length ? activeIndex : 0;
  const currentImage = uniqueImages[safeIndex] || uniqueImages[0];

  const getDisplaySrc = (src: string) => (failedSrcs[src] ? DEFAULT_FALLBACK_IMAGE : src);
  const handleImageError = (src: string) => {
    if (src === DEFAULT_FALLBACK_IMAGE) return;
    setFailedSrcs((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  return (
    <div className="flex flex-col w-full">
      {/* KHUNG HIỂN THỊ ẢNH CHÍNH */}
      <div className="relative w-full aspect-[4/5] sm:aspect-square rounded-3xl bg-[#FAF9F6] border border-[#E7E5E4] overflow-hidden flex items-center justify-center p-4 sm:p-8 group shadow-inner">
        <Image
          src={getDisplaySrc(currentImage.src)}
          alt={`${title} - ${currentImage.label}`}
          width={650}
          height={800}
          priority
          onError={() => handleImageError(currentImage.src)}
          className="w-full h-full object-contain cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.02]"
          onClick={() => setIsLightboxOpen(true)}
        />

        {/* Nút phóng to / Zoom */}
        <button
          type="button"
          onClick={() => setIsLightboxOpen(true)}
          className="absolute top-4 left-4 w-9 h-9 rounded-xl bg-white/90 backdrop-blur-sm border border-gray-200 text-[#1E2229] hover:bg-[#1E2229] hover:text-white flex items-center justify-center text-xs shadow-sm transition-all"
          title="Phóng to xem chi tiết"
          aria-label="Phóng to ảnh"
        >
          <FaMagnifyingGlassPlus />
        </button>

        {/* Nút So sánh kích thước / Ướm thử AR */}
        {(arEnabled || glbUrl || usdzUrl) && (
          <button
            type="button"
            onClick={() => setIsArModalOpen(true)}
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1E2229]/95 backdrop-blur-sm text-white text-xs font-bold hover:bg-[#E06D53] shadow-lg transition-all cursor-pointer"
          >
            {glbUrl || usdzUrl ? (
              <>
                <FaCube className="text-[#E06D53] text-xs" />
                <span>Ướm thử AR & 3D</span>
              </>
            ) : (
              <>
                <FaCamera className="text-[#E06D53] text-xs" />
                <span>Ướm thử Camera</span>
              </>
            )}
          </button>
        )}

        {/* Live Engraving Preview Pill trên ảnh chính */}
        {customText.trim() && (
          <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-10 pointer-events-none max-w-[85%]">
            <div className="px-4 py-1.5 rounded-xl bg-[#1E2229]/90 backdrop-blur-md border border-white/20 shadow-lg text-center">
              <span className="text-[9px] uppercase tracking-widest text-[#E06D53] font-bold block">
                Bản xem trước chữ khắc
              </span>
              <span
                style={{ fontFamily: resolveEngravingFontFamily(customFont) }}
                className={`text-sm sm:text-base font-bold text-white tracking-wide truncate block ${
                  isUppercaseEngravingFont(customFont) ? "uppercase" : ""
                }`}
              >
                {customText}
              </span>
            </div>
          </div>
        )}

        {/* Chú thích ảnh phía dưới */}
        <div className="absolute bottom-3 inset-x-4 text-center pointer-events-none">
          <span className="inline-block bg-white/90 backdrop-blur-sm border border-gray-200 text-gray-700 text-[11px] font-medium px-3 py-1 rounded-full shadow-xs">
            {currentImage.caption}
          </span>
        </div>
      </div>

      {/* THUMBNAIL STRIP */}
      {uniqueImages.length > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 sm:gap-4 flex-wrap">
          {uniqueImages.map((img, idx) => {
            const isActive = idx === safeIndex;
            return (
              <button
                key={`${img.src}-${idx}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                className={`relative w-20 h-24 sm:w-24 sm:h-28 rounded-2xl p-1.5 border-2 transition-all overflow-hidden flex flex-col items-center justify-between ${isActive
                    ? "border-[#E06D53] bg-white shadow-md scale-105"
                    : "border-gray-200 bg-[#FAF9F6] opacity-75 hover:opacity-100 hover:border-gray-300"
                  }`}
                aria-label={img.label}
              >
                <div className="relative w-full h-16 sm:h-20 flex items-center justify-center">
                  <Image
                    src={getDisplaySrc(img.src)}
                    alt={img.label}
                    fill
                    sizes="(max-width: 768px) 80px, 96px"
                    onError={() => handleImageError(img.src)}
                    className="object-contain p-1"
                  />
                </div>
                <span className="text-[10px] font-semibold text-gray-700 truncate w-full text-center pb-0.5">
                  {img.label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* LIGHTBOX MODAL */}
      {isLightboxOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative max-w-4xl max-h-[90vh] w-full flex flex-col items-center">
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              className="absolute -top-12 right-0 text-white hover:text-[#E06D53] text-2xl p-2 transition-colors"
              aria-label="Đóng"
            >
              <FaXmark />
            </button>

            <div className="relative w-full h-[70vh] flex items-center justify-center">
              <Image
                src={getDisplaySrc(currentImage.src)}
                alt={currentImage.label}
                fill
                sizes="100vw"
                onError={() => handleImageError(currentImage.src)}
                className="object-contain"
              />
            </div>

            <div className="mt-4 text-center text-white">
              <h4 className="text-base font-bold">{currentImage.label}</h4>
              <p className="text-xs text-gray-300 mt-1">{currentImage.caption}</p>
            </div>
          </div>
        </div>
      )}

      {/* NÚT MÔ PHỎNG KÍCH THƯỚC & AR NGAY DƯỚI THUMBNAIL */}
      {(arEnabled || glbUrl || usdzUrl) && (
        <div className="mt-4 w-full">
          <button
            type="button"
            onClick={() => setIsArModalOpen(true)}
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-[#1E2229] to-[#2C323D] hover:from-[#E06D53] hover:to-[#c95b42] text-white text-xs sm:text-sm font-bold shadow-md transition-all flex items-center justify-center gap-2.5 cursor-pointer"
          >
            {glbUrl || usdzUrl ? (
              <>
                <FaCube className="text-base text-[#E06D53]" />
                <span>Ướm thử Camera / Xem 3D AR thực tế</span>
              </>
            ) : (
              <>
                <FaRulerCombined className="text-base text-[#E06D53]" />
                <span>Ướm thử Camera & So sánh kích thước 6 / 8 / 10cm</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* VIRTUAL TRY-ON / AR & MÔ PHỎNG KÍCH THƯỚC MODAL */}
      <VirtualTryOnModal
        isOpen={isArModalOpen}
        onClose={() => setIsArModalOpen(false)}
        productId={productId}
        productTitle={title}
        productImage={getDisplaySrc(currentImage.src)}
        glbUrl={glbUrl}
        usdzUrl={usdzUrl}
        selectedVariant={selectedVariant}
        customText={customText}
        customFont={customFont}
      />
    </div>
  );
};

export default ProductGallery;
