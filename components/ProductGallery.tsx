"use client";

import React, { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { FaCube, FaMagnifyingGlassPlus, FaXmark, FaRulerCombined } from "react-icons/fa6";
import { ProductImage, ProductVariant } from "@/types/product";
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
  mainImage: string;
  images: ProductImage[];
  title: string;
  arEnabled?: boolean;
  selectedVariant?: ProductVariant | null;
}

const ProductGallery: React.FC<ProductGalleryProps> = ({
  mainImage,
  images = [],
  title,
  arEnabled = true,
  selectedVariant = null,
}) => {
  const uniqueImages = useMemo<GalleryDisplayItem[]>(() => {
    const safeImages = Array.isArray(images) ? images : [];
    const generalImages = sortProductImages(safeImages.filter((img) => !img.variantId));
    const variantImages = selectedVariant
      ? sortProductImages(safeImages.filter((img) => img.variantId === selectedVariant.id))
      : [];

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
  }, [images, mainImage, selectedVariant, title]);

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

        {/* Nút So sánh kích thước trên tay */}
        {arEnabled && (
          <button
            type="button"
            onClick={() => setIsArModalOpen(true)}
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1E2229]/95 backdrop-blur-sm text-white text-xs font-bold hover:bg-[#E06D53] shadow-lg transition-all cursor-pointer"
          >
            <FaRulerCombined className="text-[#E06D53] text-xs" />
            <span>So sánh kích thước</span>
          </button>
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

      {/* AR / 3D PREVIEW MODAL (Văn minh, trung thực theo Spec) */}
      {isArModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative border border-gray-100">
            <button
              type="button"
              onClick={() => setIsArModalOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-black text-xl transition-colors"
              aria-label="Đóng"
            >
              <FaXmark />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <span className="w-12 h-12 rounded-2xl bg-[#FDF2EE] text-[#E06D53] flex items-center justify-center text-xl shadow-xs">
                <FaCube />
              </span>
              <div>
                <h3 className="font-extrabold text-lg text-[#1E2229]">
                  Trải Nghiệm 3D / AR Thực Tế
                </h3>
                <span className="text-xs text-gray-500">Móc khóa 3D thẻ bài</span>
              </div>
            </div>

            <div className="space-y-3 text-xs text-gray-600 leading-relaxed bg-[#FAF9F6] p-4 rounded-2xl border border-gray-200">
              <p>
                <strong className="text-[#1E2229]">Bản vẽ CAD 3D:</strong> Bạn có thể kiểm tra trực tiếp ba góc độ (mặt trước, mặt sau và mặt bên) của móc khóa thẻ bài tại thẻ ảnh số 3 trong bộ sưu tập.
              </p>
              <p>
                <strong className="text-[#1E2229]">Hỗ trợ WebXR & Quick Look:</strong> Hệ thống đã sẵn sàng cổng tích hợp asset 3D định dạng <code>.glb</code> (cho Android Scene Viewer) và <code>.usdz</code> (cho iOS AR Quick Look).
              </p>
              <p className="text-gray-500 italic">
                * File mô hình 3D tương tác không gian thực đang trong quá trình xuất tối ưu hóa polygon từ xưởng thiết kế.
              </p>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setIsArModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-[#1E2229] text-white text-xs font-semibold hover:bg-[#E06D53] transition-colors"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIRTUAL TRY-ON MODAL (Google MediaPipe Hand Measurement + Hỗ trợ tự động cho mọi sản phẩm) */}
      <VirtualTryOnModal
        isOpen={isArModalOpen}
        onClose={() => setIsArModalOpen(false)}
        productTitle={title}
        productImage={mainImage}
      />
    </div>
  );
};

export default ProductGallery;
