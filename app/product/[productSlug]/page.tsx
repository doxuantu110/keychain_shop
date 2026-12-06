export const dynamic = "force-dynamic";
export const revalidate = 0;

import { Breadcrumb, ProductTabs } from "@/components";
import ProductDetailClient from "@/components/ProductDetailClient";
import { productService } from "@/services/apiService";
import { notFound } from "next/navigation";
import React from "react";
import { Product } from "@/types/product";

interface SingleProductPageProps {
  params: Promise<{ productSlug: string; id?: string }>;
}

const SingleProductPage = async ({ params }: SingleProductPageProps) => {
  const { productSlug } = await params;

  let product: Product | null = null;
  try {
    product = await productService.getBySlug(productSlug);
  } catch (err) {
    notFound();
  }

  if (!product || !product.id) {
    notFound();
  }

  return (
    <div className="bg-[#FAF9F6] min-h-screen py-8">
      <div className="max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-12">
        <Breadcrumb currentPage={product.title} />

        <div className="mt-4 bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-10 shadow-sm">
          <ProductDetailClient product={product} />

          {/* Tab mô tả chi tiết sản phẩm */}
          <div className="mt-14 pt-10 border-t border-gray-100">
            <ProductTabs product={product} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default SingleProductPage;
