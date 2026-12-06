"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useProductStore } from "@/app/_zustand/store";
import apiClient from "@/lib/api";
import Link from "next/link";
import toast from "react-hot-toast";
import { CustomFontOption, Product, ProductVariant } from "@/types/product";
import { formatVND } from "@/types/cart";
import {
  isUppercaseEngravingFont,
  resolveEngravingFontFamily,
} from "@/lib/customFontStyles";
import {
  FaCheck,
  FaClock,
  FaXmark,
  FaPlus,
  FaMinus,
  FaWandMagicSparkles,
  FaQrcode,
  FaImage,
} from "react-icons/fa6";

const DEFAULT_FONT_OPTIONS: Array<CustomFontOption & { cssClass: string }> = [
  { id: "Playfair Display", name: "Thư pháp / Serif Cổ điển (Playfair)", enabled: true, cssClass: "font-serif" },
  { id: "Inter", name: "Hiện đại / Rõ nét (Inter)", enabled: true, cssClass: "font-sans" },
  { id: "Montserrat", name: "Tối giản / Trẻ trung (Montserrat)", enabled: true, cssClass: "font-sans tracking-wide" },
  { id: "Oswald", name: "In hoa / Nam tính (Oswald)", enabled: true, cssClass: "font-mono uppercase" },
  { id: "Dancing Script", name: "Chữ viết tay mềm mại (Dancing Script)", enabled: true, cssClass: "italic font-serif" },
];

function getFontCssClass(fontNameOrId: string): string {
  const lower = fontNameOrId.toLowerCase();
  if (lower.includes("playfair")) return "font-serif";
  if (lower.includes("dancing")) return "italic font-serif";
  if (lower.includes("oswald")) return "font-mono uppercase";
  if (lower.includes("montserrat")) return "font-sans tracking-wide";
  return "font-sans";
}

interface Props {
  product: Product;
  selectedVariant?: ProductVariant | null;
  onVariantChange?: (variant: ProductVariant | null) => void;
  onCustomizationChange?: (data: { customText: string; customFont: string }) => void;
}

const SingleProductDynamicFields: React.FC<Props> = ({
  product,
  selectedVariant: controlledVariant,
  onVariantChange,
  onCustomizationChange,
}) => {
  const router = useRouter();
  const { status: sessionStatus } = useSession();
  const { addToCart, calculateTotals } = useProductStore();

  const activeVariants = useMemo(() => {
    return (product.variants || []).filter((v) => v.isActive);
  }, [product.variants]);

  const distinctColors = useMemo(() => {
    const map = new Map<string, { color: string; thumb: string | null }>();
    const allImages = product.images || [];
    for (const v of activeVariants) {
      const c = v.color?.trim();
      if (!c) continue;
      if (!map.has(c)) {
        const matchedImg = allImages.find((img) => img.variantId === v.id)?.image || null;
        map.set(c, { color: c, thumb: matchedImg });
      } else if (!map.get(c)!.thumb) {
        const matchedImg = allImages.find((img) => img.variantId === v.id)?.image || null;
        if (matchedImg) {
          map.get(c)!.thumb = matchedImg;
        }
      }
    }
    return Array.from(map.values());
  }, [activeVariants, product.images]);

  const hasMultiTypes = distinctColors.length > 1;
  const [selectedColorType, setSelectedColorType] = useState<string>(
    () => distinctColors[0]?.color || ""
  );

  const [internalVariant, setInternalVariant] = useState<ProductVariant | null>(null);
  const isControlled = onVariantChange !== undefined;
  const selectedVariant = isControlled ? (controlledVariant ?? null) : internalVariant;

  const setSelectedVariant = useCallback(
    (variant: ProductVariant | null) => {
      if (isControlled && onVariantChange) {
        onVariantChange(variant);
      } else {
        setInternalVariant(variant);
      }
    },
    [isControlled, onVariantChange]
  );

  // Reset invalid variant selection if activeVariants changes
  useEffect(() => {
    if (selectedVariant && !activeVariants.some((v) => v.id === selectedVariant.id)) {
      setSelectedVariant(null);
    }
  }, [activeVariants, selectedVariant, setSelectedVariant]);

  // Đồng bộ khi người dùng bấm "Chọn kích thước 6cm / 8cm / 10cm" từ cửa sổ Mô phỏng kích thước
  useEffect(() => {
    const handleSizeSelect = (e: Event) => {
      const sizeId = (e as CustomEvent<{ sizeId: string }>).detail?.sizeId?.toLowerCase();
      if (!sizeId) return;
      const matched = activeVariants.find(
        (v) =>
          v.sizeLabel.toLowerCase().includes(sizeId) ||
          v.variantKey.toLowerCase().includes(sizeId)
      );
      if (matched) {
        setSelectedVariant(matched);
        setQuantityCount(1);
        toast.success(`Đã chọn kích thước ${matched.sizeLabel}`);
      }
    };
    window.addEventListener("craft3d:select-size", handleSizeSelect);
    return () => window.removeEventListener("craft3d:select-size", handleSizeSelect);
  }, [activeVariants, setSelectedVariant]);

  const allowCustomQr = product.allowCustomQr !== false; // default true for legacy products
  const allowCustomImage = product.allowCustomImage === true; // default false
  const estimatedDays =
    typeof product.estimatedDays === "number" &&
      Number.isInteger(product.estimatedDays) &&
      product.estimatedDays >= 1
      ? product.estimatedDays
      : 2;

  const availableFonts = useMemo(() => {
    if (Array.isArray(product.customFontOptions)) {
      return product.customFontOptions
        .filter((f) => f && f.enabled === true)
        .map((f) => ({
          ...f,
          cssClass: getFontCssClass(f.name || f.id),
        }));
    }
    return DEFAULT_FONT_OPTIONS;
  }, [product.customFontOptions]);

  const [quantityCount, setQuantityCount] = useState<number>(1);
  const [customText, setCustomText] = useState<string>("");
  const [customFont, setCustomFont] = useState<string>(availableFonts[0]?.id || "");
  const [customQrUrl, setCustomQrUrl] = useState<string>("");
  const [showQrInput, setShowQrInput] = useState<boolean>(false);
  const [customImageUrl, setCustomImageUrl] = useState<string>("");
  const [isUploadingCustomImage, setIsUploadingCustomImage] = useState<boolean>(false);

  useEffect(() => {
    onCustomizationChange?.({ customText, customFont });
  }, [customText, customFont, onCustomizationChange]);

  const handleCustomerImageUpload = async (file: File) => {
    if (sessionStatus !== "authenticated") {
      toast.error("Vui lòng đăng nhập để tải ảnh tùy chỉnh riêng tư");
      return;
    }
    const formData = new FormData();
    formData.append("uploadedFile", file);
    formData.append("productId", product.id);
    setIsUploadingCustomImage(true);
    try {
      const res = await apiClient.uploadFormData<{ reference?: string; key?: string }>(
        "/api/customer-images",
        formData
      );
      const ref = res.reference || (res.key ? `/api/customer-images?key=${encodeURIComponent(res.key)}` : "");
      if (!ref) {
        throw new Error("Không nhận được mã tham chiếu ảnh từ máy chủ");
      }
      setCustomImageUrl(ref);
      toast.success("Đã tải ảnh tùy chỉnh riêng tư thành công");
    } catch (err: any) {
      toast.error(err?.message || "Tải ảnh tùy chỉnh thất bại");
    } finally {
      setIsUploadingCustomImage(false);
    }
  };

  useEffect(() => {
    if (availableFonts.length === 0) {
      setCustomFont("");
    } else if (!availableFonts.some((f) => f.id === customFont)) {
      setCustomFont(availableFonts[0].id);
    }
  }, [availableFonts, customFont]);

  const isAvailable = useMemo(() => {
    if (activeVariants.length > 0 && !selectedVariant) {
      return activeVariants.some((v) => v.allowPreorder || v.stock > 0) || Boolean(product.inStock);
    }
    if (!selectedVariant) return Boolean(product.inStock);
    return selectedVariant.allowPreorder || selectedVariant.stock > 0;
  }, [activeVariants, selectedVariant, product.inStock]);

  const isPreorder = useMemo(() => {
    if (!selectedVariant) return false;
    return selectedVariant.allowPreorder && selectedVariant.stock <= 0;
  }, [selectedVariant]);

  const currentPrice = selectedVariant ? selectedVariant.price : product.price;
  const currentStock = selectedVariant ? selectedVariant.stock : product.inStock ? 99 : 0;

  const maxLen = product.maxCustomTextLength || 30;
  const isTextTooLong = customText.trim().length > maxLen;

  const handleQuantityChange = (type: "plus" | "minus") => {
    if (type === "plus") {
      if (selectedVariant && !selectedVariant.allowPreorder && quantityCount >= currentStock) {
        toast.error(`Kho chỉ còn ${currentStock} sản phẩm`);
        return;
      }
      setQuantityCount((prev) => prev + 1);
    } else if (type === "minus" && quantityCount > 1) {
      setQuantityCount((prev) => prev - 1);
    }
  };

  const handleAddToCart = (isBuyNow: boolean = false) => {
    if (activeVariants.length > 0 && !selectedVariant) {
      toast.error("Vui lòng chọn kích thước / phiên bản trước khi đặt hàng");
      return;
    }

    if (selectedVariant && !activeVariants.some((v) => v.id === selectedVariant.id)) {
      toast.error("Biến thể đã chọn không còn hợp lệ");
      setSelectedVariant(null);
      return;
    }

    if (!isAvailable) {
      toast.error("Biến thể này hiện đã hết hàng");
      return;
    }

    if (isTextTooLong) {
      toast.error(`Nội dung khắc không được vượt quá ${maxLen} ký tự`);
      return;
    }

    const allowedFontIds = availableFonts.map((f) => f.id);
    const validFont =
      product.isCustomizable && customText.trim() && allowedFontIds.includes(customFont)
        ? customFont
        : null;

    addToCart({
      productId: product.id,
      variantId: selectedVariant ? selectedVariant.id : "default",
      productTitle: product.title,
      productSlug: product.slug,
      image: product.mainImage,
      sizeLabel: selectedVariant ? selectedVariant.sizeLabel : undefined,
      color: selectedVariant ? selectedVariant.color : undefined,
      material: selectedVariant ? selectedVariant.material : undefined,
      price: currentPrice,
      amount: quantityCount,
      stock: currentStock,
      allowPreorder: selectedVariant ? selectedVariant.allowPreorder : false,
      customText: product.isCustomizable && customText.trim() ? customText.trim() : null,
      customFont: validFont,
      customQrUrl:
        product.isCustomizable && allowCustomQr && customQrUrl.trim() ? customQrUrl.trim() : null,
      customImageUrl:
        product.isCustomizable && allowCustomImage && customImageUrl.trim()
          ? customImageUrl.trim()
          : null,
    });

    calculateTotals();

    if (isBuyNow) {
      if (sessionStatus !== "authenticated") {
        toast.success("Đã thêm vào giỏ! Vui lòng đăng nhập để tiến hành thanh toán.");
        router.push("/login?returnUrl=/checkout");
      } else {
        router.push("/checkout");
      }
    } else {
      toast.success("Đã thêm sản phẩm vào giỏ hàng!");
    }
  };

  const selectedFontObj = availableFonts.find((f) => f.id === customFont) || availableFonts[0];

  return (
    <div className="flex flex-col gap-y-6">
      {/* 1. HIỂN THỊ GIÁ BÁN THỰC TẾ & TỒN KHO CỦA BIẾN THỂ */}
      <div className="flex flex-wrap items-baseline gap-x-4 border-b border-gray-200/80 pb-4">
        <span className="text-3xl font-extrabold text-[#1E2229]">
          {activeVariants.length > 0 && !selectedVariant ? `Từ ${formatVND(currentPrice)}` : formatVND(currentPrice)}
        </span>
        {activeVariants.length > 0 && selectedVariant && (
          <span className="text-xs sm:text-sm text-gray-500 font-medium">
            (Biến thể: <strong className="text-[#1E2229]">{selectedVariant.sizeLabel}</strong>)
          </span>
        )}
      </div>

      {/* Trạng thái kho hàng & Thời gian sản xuất */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        <div className="flex items-center gap-x-2">
          <span className="font-semibold text-gray-700">Tình trạng:</span>
          {activeVariants.length > 0 && !selectedVariant ? (
            <span className="inline-flex items-center gap-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
              Vui lòng chọn kích thước / phiên bản
            </span>
          ) : isPreorder ? (
            <span className="inline-flex items-center gap-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
              <FaClock className="text-amber-600 text-xs" /> Nhận chế tác theo đơn (Đặt trước)
            </span>
          ) : isAvailable ? (
            <span className="inline-flex items-center gap-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <FaCheck className="text-emerald-600 text-xs" /> Sẵn sàng giao (Kho: {currentStock})
            </span>
          ) : (
            <span className="inline-flex items-center gap-x-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-800 border border-rose-200">
              <FaXmark className="text-rose-600 text-xs" /> Tạm hết hàng
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 bg-[#FAF9F6] px-2.5 py-1 rounded-lg border border-gray-200">
          <FaClock className="text-[#E06D53]" />
          Dự kiến chế tác: <strong>{estimatedDays} ngày</strong>
        </span>
      </div>

      {/* 2. CHỌN BIẾN THỂ / LOẠI MẪU & KÍCH THƯỚC */}
      {activeVariants.length > 0 && hasMultiTypes ? (
        <div className="flex flex-col gap-y-4">
          {/* Bước 1: Chọn Loại / Mẫu thẻ bài */}
          <div className="flex flex-col gap-y-2">
            <label className="text-xs sm:text-sm font-bold text-[#1E2229]">
              1. Chọn mẫu / loại ({distinctColors.length} mẫu):
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {distinctColors.map(({ color, thumb }) => {
                const isTypeActive =
                  (selectedVariant?.color || selectedColorType) === color;
                const thumbSrc = thumb || product.mainImage;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => {
                      setSelectedColorType(color);
                      const matchingVariants = activeVariants.filter(
                        (v) => v.color?.trim() === color
                      );
                      const sameSize = selectedVariant
                        ? matchingVariants.find((v) => v.sizeLabel === selectedVariant.sizeLabel)
                        : null;
                      setSelectedVariant(sameSize || matchingVariants[0] || null);
                      setQuantityCount(1);
                    }}
                    className={`flex flex-col items-center p-2 rounded-xl border text-center transition-all cursor-pointer ${
                      isTypeActive
                        ? "border-[#E06D53] bg-[#FDF2EE] ring-2 ring-[#E06D53]/40 shadow-sm"
                        : "border-gray-200 hover:border-gray-300 bg-white"
                    }`}
                  >
                    {thumbSrc && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={thumbSrc.startsWith("/") || thumbSrc.startsWith("http") ? thumbSrc : `/${thumbSrc}`}
                        alt={color}
                        className="w-14 h-14 object-contain rounded-lg mb-1.5 bg-[#FAF9F6] p-1"
                      />
                    )}
                    <span className="font-bold text-xs text-[#1E2229] line-clamp-2">
                      {color}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bước 2: Chọn Kích thước (Size) cho mẫu đã chọn */}
          <div className="flex flex-col gap-y-2">
            <label className="text-xs sm:text-sm font-bold text-[#1E2229]">
              2. Chọn kích thước hoàn chỉnh:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {activeVariants
                .filter((v) => v.color?.trim() === (selectedVariant?.color?.trim() || selectedColorType))
                .map((variant) => {
                  const isSelected = selectedVariant?.id === variant.id;
                  const isVarOutOfStock = !variant.allowPreorder && variant.stock <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariant(isSelected ? null : variant);
                        setQuantityCount(1);
                      }}
                      className={`relative flex flex-col p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#E06D53] bg-[#FDF2EE] ring-2 ring-[#E06D53]/40 shadow-sm"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      } ${isVarOutOfStock ? "opacity-60 bg-gray-50" : ""}`}
                    >
                      <span className="font-bold text-sm text-[#1E2229]">{variant.sizeLabel}</span>
                      {variant.material && (
                        <span className="text-[11px] text-gray-500 truncate">{variant.material}</span>
                      )}
                      <span className="text-xs text-[#E06D53] font-extrabold mt-1">
                        {formatVND(variant.price)}
                      </span>
                      <span className="text-[11px] text-gray-500 mt-0.5">
                        {variant.allowPreorder && variant.stock <= 0
                          ? "Đặt trước"
                          : variant.stock > 0
                            ? `Còn ${variant.stock}`
                            : "Hết hàng"}
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        </div>
      ) : activeVariants.length > 0 && (
        <div className="flex flex-col gap-y-2.5">
          <label className="text-xs sm:text-sm font-bold text-[#1E2229]">
            Chọn kích thước / phiên bản:
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {activeVariants.map((variant) => {
              const isSelected = selectedVariant?.id === variant.id;
              const isVarOutOfStock = !variant.allowPreorder && variant.stock <= 0;

              return (
                <button
                  key={variant.id}
                  type="button"
                  onClick={() => {
                    setSelectedVariant(isSelected ? null : variant);
                    setQuantityCount(1);
                  }}
                  className={`relative flex flex-col p-3 rounded-xl border text-left transition-all ${isSelected
                    ? "border-[#E06D53] bg-[#FDF2EE] ring-2 ring-[#E06D53]/40 shadow-sm"
                    : "border-gray-200 hover:border-gray-300 bg-white"
                    } ${isVarOutOfStock ? "opacity-60 bg-gray-50" : ""}`}
                >
                  <span className="font-bold text-sm text-[#1E2229]">{variant.sizeLabel}</span>
                  {(variant.color || variant.material) && (
                    <span className="text-[11px] text-gray-500 truncate">
                      {[variant.color, variant.material].filter(Boolean).join(" • ")}
                    </span>
                  )}
                  <span className="text-xs text-[#E06D53] font-extrabold mt-1">
                    {formatVND(variant.price)}
                  </span>
                  <span className="text-[11px] text-gray-500 mt-0.5">
                    {variant.allowPreorder && variant.stock <= 0
                      ? "Đặt trước"
                      : variant.stock > 0
                        ? `Còn ${variant.stock}`
                        : "Hết hàng"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. TÙY BIẾN KHẮC TÊN & FONT CHỮ */}
      {product.isCustomizable && (
        <div className="p-5 rounded-2xl border border-[#E7E5E4] bg-[#FAF9F6] flex flex-col gap-y-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#1E2229] flex items-center gap-x-2 text-sm">
              <FaWandMagicSparkles className="text-[#E06D53]" />
              Tùy biến nội dung khắc tên &amp; font chữ
            </h3>
            <span className="text-[11px] font-semibold text-[#E06D53] bg-[#FDF2EE] px-2.5 py-0.5 rounded-full border border-[#E06D53]/20">
              Miễn phí khắc
            </span>
          </div>

          <div>
            <div className="flex justify-between text-xs text-gray-600 mb-1.5 font-medium">
              <span>Nội dung khắc (tên, chữ ký, thông điệp):</span>
              <span className={isTextTooLong ? "text-rose-600 font-bold" : "text-gray-400"}>
                {customText.length} / {maxLen} ký tự
              </span>
            </div>
            <input
              type="text"
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="VD: HUY & LAN, ANH TUẤN..."
              maxLength={maxLen + 5}
              className={`w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white focus:outline-none focus:ring-2 transition-all ${isTextTooLong
                ? "border-rose-500 focus:ring-rose-500/20"
                : "border-gray-200 focus:border-[#E06D53] focus:ring-[#E06D53]/20"
                }`}
            />
            {isTextTooLong && (
              <p className="text-xs text-rose-600 mt-1">
                Nội dung khắc đã vượt quá giới hạn {maxLen} ký tự.
              </p>
            )}
          </div>

          {/* Chọn font chữ */}
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Kiểu font chữ khắc:
            </label>
            {availableFonts.length > 0 ? (
              <select
                value={customFont}
                onChange={(e) => setCustomFont(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#E06D53] focus:ring-2 focus:ring-[#E06D53]/20 transition-all cursor-pointer"
              >
                {availableFonts.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                Sản phẩm này hiện chưa bật font chữ tùy chỉnh.
              </p>
            )}
          </div>

          {/* QR Code link tùy chọn */}
          {allowCustomQr && (
            <div>
              <button
                type="button"
                onClick={() => setShowQrInput(!showQrInput)}
                className="text-xs text-[#E06D53] font-medium hover:underline flex items-center gap-x-1.5"
              >
                <FaQrcode />
                <span>
                  {showQrInput
                    ? "Ẩn tùy chọn khắc mã QR"
                    : "+ Khắc kèm mã QR (Trang cá nhân, Zalo, link quà tặng...)"}
                </span>
              </button>
              {showQrInput && (
                <div className="mt-2.5">
                  <input
                    type="url"
                    value={customQrUrl}
                    onChange={(e) => setCustomQrUrl(e.target.value)}
                    placeholder="https://facebook.com/your-profile hoặc link bất kỳ..."
                    className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#E06D53] focus:ring-2 focus:ring-[#E06D53]/20 transition-all"
                  />
                  <span className="text-[11px] text-gray-500 mt-1 block">
                    Hệ thống sẽ khắc mã QR dẫn tới link này trên mặt sau móc khóa.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Ảnh tùy chỉnh của khách hàng (chỉ hiện khi allowCustomImage === true) */}
          {allowCustomImage && (
            <div className="p-3.5 rounded-xl bg-white border border-gray-200 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1E2229]">
                  <FaImage className="text-[#E06D53]" />
                  <span>Ảnh in cá nhân hóa riêng tư (tối đa 5MB, JPEG/PNG/WebP)</span>
                </div>
                {customImageUrl && (
                  <button
                    type="button"
                    onClick={() => setCustomImageUrl("")}
                    className="text-[11px] text-rose-600 hover:underline font-medium"
                  >
                    Bỏ chọn ảnh
                  </button>
                )}
              </div>

              {sessionStatus !== "authenticated" ? (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 flex items-center justify-between gap-2">
                  <span>Vui lòng đăng nhập để tải ảnh riêng tư lên hệ thống.</span>
                  <Link
                    href={`/login?returnUrl=${encodeURIComponent(`/product/${product.slug}`)}`}
                    className="font-bold text-[#E06D53] hover:underline whitespace-nowrap"
                  >
                    Đăng nhập
                  </Link>
                </div>
              ) : (
                <div className="space-y-2">
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    disabled={isUploadingCustomImage}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleCustomerImageUpload(file);
                    }}
                    className="file-input file-input-bordered file-input-xs w-full bg-[#FAF9F6]"
                  />
                  {isUploadingCustomImage && (
                    <p className="text-[11px] text-blue-600 font-medium">Đang tải ảnh lên kho lưu trữ riêng tư...</p>
                  )}
                  {customImageUrl && (
                    <div className="flex items-center gap-3 p-2 rounded-lg bg-[#FAF9F6] border border-gray-200">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={customImageUrl}
                        alt="Ảnh tùy chỉnh của bạn"
                        className="w-14 h-14 object-cover rounded border bg-white"
                      />
                      <span className="text-[11px] text-emerald-700 font-medium">
                        Đã đính kèm ảnh riêng tư vào cấu hình sản phẩm
                      </span>
                    </div>
                  )}
                </div>
              )}
              <p className="text-[11px] text-gray-500">
                * Ảnh được lưu trữ riêng tư theo tài khoản của bạn, chỉ bạn và xưởng gia công mới có quyền xem.
              </p>
            </div>
          )}

          {/* MÔ PHỎNG XEM TRƯỚC */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Xem trước mô phỏng nội dung khắc:
              </span>
              <span className="text-[10px] font-semibold text-[#E06D53]">
                {selectedVariant?.sizeLabel || "Tiêu chuẩn"}
                {selectedVariant?.color ? ` • ${selectedVariant.color}` : ""}
              </span>
            </div>
            <div className="min-h-[112px] bg-gradient-to-br from-[#1E2229] via-[#272D37] to-[#1A1D24] rounded-2xl border border-[#343B46] flex flex-col items-center justify-center p-4 relative overflow-hidden shadow-inner">
              <div className="absolute top-2.5 left-3 text-[9px] font-mono text-gray-400 uppercase tracking-widest">
                Craft3D Preview
              </div>
              {customText.trim() ? (
                <div className="text-center px-6">
                  <p
                    style={{
                      fontFamily: resolveEngravingFontFamily(customFont),
                      textShadow: "0 2px 10px rgba(0, 0, 0, 0.45)",
                    }}
                    className={`text-2xl sm:text-3xl font-bold text-white tracking-wide transition-all break-words ${
                      isUppercaseEngravingFont(customFont) ? "uppercase" : ""
                    }`}
                  >
                    {customText}
                  </p>
                  <span className="text-[10px] text-gray-300 mt-1.5 block font-sans">
                    Font: {selectedFontObj?.name || customFont || "Mặc định"}
                  </span>
                </div>
              ) : (
                <span className="text-xs text-gray-400 italic font-sans text-center">
                  (Nhập tên hoặc nội dung ở trên để xem trước ngay mẫu chữ khắc)
                </span>
              )}
              {allowCustomQr && customQrUrl.trim() && (
                <div
                  className="absolute right-3 top-3 flex items-center justify-center bg-white p-1.5 rounded-lg border border-gray-200 shadow-xs"
                  title="Có khắc kèm mã QR"
                >
                  <FaQrcode className="text-lg text-[#1E2229]" />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 4. BỘ CHỌN SỐ LƯỢNG */}
      <div className="flex items-center gap-x-4">
        <span className="text-xs sm:text-sm font-bold text-[#1E2229]">Số lượng:</span>
        <div className="flex items-center border border-gray-300 rounded-xl overflow-hidden bg-white shadow-xs">
          <button
            type="button"
            onClick={() => handleQuantityChange("minus")}
            className="px-3.5 py-2.5 hover:bg-gray-100 text-gray-600 transition-colors cursor-pointer"
            aria-label="Giảm số lượng"
          >
            <FaMinus className="text-xs" />
          </button>
          <span className="px-4 py-2 font-bold text-sm text-[#1E2229] min-w-[44px] text-center">
            {quantityCount}
          </span>
          <button
            type="button"
            onClick={() => handleQuantityChange("plus")}
            className="px-3.5 py-2.5 hover:bg-gray-100 text-gray-600 transition-colors cursor-pointer"
            aria-label="Tăng số lượng"
          >
            <FaPlus className="text-xs" />
          </button>
        </div>
      </div>

      {/* 5. CÁC NÚT HÀNH ĐỘNG */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <button
          type="button"
          onClick={() => handleAddToCart(false)}
          disabled={!isAvailable}
          className={`flex-1 py-3.5 px-6 rounded-xl font-bold text-sm text-center border-2 transition-all shadow-sm cursor-pointer ${isAvailable
            ? "border-[#1E2229] text-[#1E2229] hover:bg-[#1E2229] hover:text-white"
            : "border-gray-200 text-gray-400 cursor-not-allowed bg-gray-50"
            }`}
        >
          Thêm vào giỏ hàng
        </button>

        <button
          type="button"
          onClick={() => handleAddToCart(true)}
          disabled={!isAvailable}
          className={`flex-1 py-3.5 px-6 rounded-xl font-bold text-sm text-center text-white transition-all shadow-md cursor-pointer ${isAvailable
            ? "bg-[#E06D53] hover:bg-[#C85A42] hover:translate-y-[-1px]"
            : "bg-gray-300 cursor-not-allowed"
            }`}
        >
          {isPreorder ? "Đặt trước ngay" : "Mua ngay"}
        </button>
      </div>
    </div>
  );
};

export default SingleProductDynamicFields;
