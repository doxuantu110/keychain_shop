"use client";

import React, { useState } from "react";
import { Product, ProductVariant } from "@/types/product";
import ProductGallery from "@/components/ProductGallery";
import SingleProductDynamicFields from "@/components/SingleProductDynamicFields";
import { sanitize } from "@/lib/sanitize";
import { SHOP_SOCIAL_LINKS } from "@/lib/socialLinks";
import {
  FaSquareFacebook,
  FaTiktok,
  FaBagShopping,
  FaShieldHalved,
  FaTruckFast,
} from "react-icons/fa6";

interface ProductDetailClientProps {
  product: Product;
}

const ProductDetailClient: React.FC<ProductDetailClientProps> = ({ product }) => {
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [liveCustomization, setLiveCustomization] = useState<{
    customText: string;
    customFont: string;
  }>({ customText: "", customFont: "" });

  const images = product.images || [];
  const estimatedDays =
    typeof product.estimatedDays === "number" &&
      Number.isInteger(product.estimatedDays) &&
      product.estimatedDays >= 1
      ? product.estimatedDays
      : 2;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
      {/* CỘT TRÁI: GALLERY ẢNH THEO BIẾN THỂ & AR/3D */}
      <div className="lg:col-span-6 flex flex-col items-center w-full">
        <ProductGallery
          productId={product.id}
          mainImage={product.mainImage}
          images={images}
          title={sanitize(product.title)}
          arEnabled={Boolean(product.arEnabled || product.glbUrl || product.usdzUrl)}
          glbUrl={product.glbUrl}
          usdzUrl={product.usdzUrl}
          selectedVariant={selectedVariant}
          variants={product.variants || []}
          customText={liveCustomization.customText}
          customFont={liveCustomization.customFont}
        />

        {/* Cam kết nhanh bên dưới ảnh */}
        <div className="mt-6 w-full grid grid-cols-2 gap-3 text-xs text-gray-600">
          <div className="flex items-center gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-gray-100">
            <FaTruckFast className="text-[#E06D53] text-sm flex-shrink-0" />
            <span>Freeship đơn từ 300K</span>
          </div>
          <div className="flex items-center gap-2 p-3 rounded-xl bg-[#FAF9F6] border border-gray-100">
            <FaShieldHalved className="text-[#E06D53] text-sm flex-shrink-0" />
            <span>Đổi trả 7 ngày</span>
          </div>
        </div>
      </div>

      {/* CỘT PHẢI: THÔNG TIN CHI TIẾT & BỘ CHỌN BIẾN THỂ / TÙY BIẾN */}
      <div className="lg:col-span-6 flex flex-col gap-y-4">
        {product.category?.name && (
          <span className="inline-block w-fit text-[11px] font-bold text-[#E06D53] bg-[#FDF2EE] border border-[#E06D53]/20 px-3 py-1 rounded-full uppercase tracking-wider">
            {product.category.name}
          </span>
        )}

        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E2229] leading-tight tracking-tight">
          {sanitize(product.title)}
        </h1>

        <SingleProductDynamicFields
          product={product}
          selectedVariant={selectedVariant}
          onVariantChange={setSelectedVariant}
          onCustomizationChange={setLiveCustomization}
        />

        {/* Thông tin bổ sung */}
        <div className="mt-4 pt-5 border-t border-gray-100 flex flex-col gap-y-3 text-xs text-gray-500">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-gray-700">Kênh bán &amp; Mạng xã hội:</span>
            <div className="flex items-center gap-2.5">
              <a
                href={SHOP_SOCIAL_LINKS.facebook}
                target="_blank"
                rel="noopener noreferrer"
                title="Facebook"
                aria-label="Facebook"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-gray-200 text-gray-700 hover:text-blue-600 hover:border-blue-300 transition-colors"
              >
                <FaSquareFacebook className="text-base text-[#1877F2]" />
                <span>Facebook</span>
              </a>
              <a
                href={product.shopeeUrl || SHOP_SOCIAL_LINKS.shopee}
                target="_blank"
                rel="noopener noreferrer"
                title="Shopee"
                aria-label="Shopee"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-gray-200 text-gray-700 hover:text-[#EE4D2D] hover:border-[#EE4D2D]/40 transition-colors"
              >
                <FaBagShopping className="text-sm text-[#EE4D2D]" />
                <span>Shopee</span>
              </a>
              <a
                href={product.tiktokUrl || SHOP_SOCIAL_LINKS.tiktok}
                target="_blank"
                rel="noopener noreferrer"
                title="TikTok"
                aria-label="TikTok"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FAF9F6] border border-gray-200 text-gray-700 hover:text-black hover:border-gray-400 transition-colors"
              >
                <FaTiktok className="text-sm text-black" />
                <span>TikTok</span>
              </a>
            </div>
          </div>
          <p className="text-[11px] text-gray-500">
            Lưu ý: Do sản phẩm in 3D và khắc tên theo đơn đặt hàng, thời gian chuẩn bị hàng dự kiến khoảng {estimatedDays} ngày làm việc trước khi giao cho đơn vị vận chuyển.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProductDetailClient;
