"use client";

import { nanoid } from "nanoid";
import Image from "next/image";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import apiClient from "@/lib/api";
import { sanitize } from "@/lib/sanitize";
import { formatVND } from "@/types/cart";
import { Product } from "@/types/product";
import toast from "react-hot-toast";
import { FaPlus, FaCube, FaMagnifyingGlass, FaWandMagicSparkles, FaTrash } from "react-icons/fa6";

function resolveProductImageSrc(raw?: string | null): string {
  if (!raw || typeof raw !== "string") return "/images/products/keychain-the-bai-front-back.jpg";
  const trimmed = raw.trim();
  if (!trimmed) return "/images/products/keychain-the-bai-front-back.jpg";
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return `/${trimmed}`;
}

const DashboardProductTable = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [hasOrderConstraint, setHasOrderConstraint] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await apiClient.delete(`/api/products/${deleteTarget.id}`);
      if (res.status === 204) {
        setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        toast.success(`Đã xóa sản phẩm "${deleteTarget.title}"`);
        setDeleteTarget(null);
        setHasOrderConstraint(false);
      } else if (res.status === 404) {
        setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        toast.success("Sản phẩm đã được xóa trước đó");
        setDeleteTarget(null);
        setHasOrderConstraint(false);
      } else {
        const errData = await res.json().catch(() => ({}));
        const msg = errData.error || errData.message || "Không thể xóa sản phẩm";
        if (res.status === 400 && msg.toLowerCase().includes("order")) {
          setHasOrderConstraint(true);
          toast.error("Sản phẩm đã có đơn hàng nên không thể xóa vĩnh viễn. Bạn có thể chọn Ẩn sản phẩm.");
        } else {
          toast.error(msg);
        }
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa sản phẩm");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleHideProduct = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await apiClient.put(`/api/products/${deleteTarget.id}`, { isActive: false });
      if (res.ok) {
        setProducts((prev) =>
          prev.map((p) => (p.id === deleteTarget.id ? { ...p, isActive: false } : p))
        );
        toast.success(`Đã ẩn sản phẩm "${deleteTarget.title}" khỏi cửa hàng`);
        setDeleteTarget(null);
        setHasOrderConstraint(false);
      } else {
        const errData = await res.json().catch(() => ({}));
        toast.error(errData.error || "Không thể ẩn sản phẩm");
      }
    } catch {
      toast.error("Lỗi kết nối khi ẩn sản phẩm");
    } finally {
      setIsDeleting(false);
    }
  };

  useEffect(() => {
    apiClient
      .get("/api/admin/products?mode=admin", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setProducts(Array.isArray(data) ? data : []);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter === "ACTIVE" && p.isActive === false) return false;
      if (statusFilter === "INACTIVE" && p.isActive !== false) return false;
      if (!q) return true;
      return (
        (p.title || "").toLowerCase().includes(q) ||
        (p.slug || "").toLowerCase().includes(q) ||
        (p.category?.name || "").toLowerCase().includes(q)
      );
    });
  }, [products, searchTerm, statusFilter]);

  return (
    <div className="w-full bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-5 border-b border-gray-100">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#E06D53]">
            Quản Lý Catalog
          </span>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1E2229] mt-0.5">
            Danh Sách Sản Phẩm In 3D
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Quản lý thông tin sản phẩm, biến thể kích thước, cấu hình khắc tên và thư viện ảnh 3D/AR.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-xs font-semibold transition-colors shadow-sm"
        >
          <FaPlus className="text-[10px]" />
          <span>Thêm sản phẩm mới</span>
        </Link>
      </div>

      {/* Bộ lọc & Tìm kiếm */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <FaMagnifyingGlass className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm theo tên sản phẩm, slug hoặc danh mục..."
            className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm bg-[#FAF9F6] focus:bg-white focus:outline-none focus:border-[#E06D53]"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")}
            className="select select-bordered select-sm rounded-xl bg-[#FAF9F6] text-xs"
          >
            <option value="ALL">Tất cả trạng thái ({products.length})</option>
            <option value="ACTIVE">Đang hiển thị</option>
            <option value="INACTIVE">Đang ẩn</option>
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="table table-md w-full">
          <thead>
            <tr className="border-b border-gray-200 text-xs text-gray-500 uppercase tracking-wider">
              <th>Sản phẩm</th>
              <th>Biến thể / Tính năng</th>
              <th>Kho &amp; Hiển thị</th>
              <th>Giá từ (VND)</th>
              <th className="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-sm">
            {filteredProducts.length > 0 ? (
              filteredProducts.map((product) => {
                const variantCount = Array.isArray(product.variants) ? product.variants.length : 0;
                const isActive = product.isActive !== false;
                return (
                  <tr key={product.id || nanoid()} className="hover:bg-gray-50/60 transition-colors">
                    <td>
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-[#FAF9F6] border border-gray-200 overflow-hidden flex items-center justify-center p-1 flex-shrink-0">
                          <Image
                            width={48}
                            height={48}
                            src={resolveProductImageSrc(product?.mainImage)}
                            alt={sanitize(product?.title) || "Móc khóa in 3D"}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div>
                          <div className="font-bold text-[#1E2229] line-clamp-1">
                            {sanitize(product?.title)}
                          </div>
                          <div className="text-xs text-gray-400">
                            {product?.category?.name || "Chưa phân loại"} • /{product?.slug}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold">
                          {variantCount} biến thể
                        </span>
                        {product.isCustomizable && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDF2EE] text-[#E06D53] font-semibold">
                            <FaWandMagicSparkles className="text-[9px]" /> Khắc tên
                          </span>
                        )}
                        {product.arEnabled && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-semibold">
                            <FaCube className="text-[9px]" /> AR/3D
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-col gap-1 items-start">
                        {product?.inStock ? (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                            Còn hàng / Đặt trước
                          </span>
                        ) : (
                          <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
                            Hết hàng
                          </span>
                        )}
                        {!isActive && (
                          <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-200 text-gray-600">
                            Đang ẩn khỏi Shop
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="font-bold text-[#1E2229] whitespace-nowrap">
                      {formatVND(product?.price)}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-2 justify-end">
                        <Link
                          href={`/admin/products/${product.id}`}
                          className="inline-block px-3.5 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-[#1E2229] hover:text-white hover:border-[#1E2229] text-xs font-semibold transition-all shadow-xs"
                        >
                          Chỉnh sửa
                        </Link>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(product);
                            setHasOrderConstraint(false);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 text-xs font-semibold transition-all"
                          title="Xóa sản phẩm"
                        >
                          <FaTrash className="text-[10px]" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={5} className="text-center py-10 text-xs text-gray-400">
                  {loading
                    ? "Đang tải danh sách sản phẩm..."
                    : "Không tìm thấy sản phẩm nào phù hợp."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Modal xác nhận xóa sản phẩm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <h3 className="text-lg font-extrabold text-[#1E2229]">
              Xác nhận xóa sản phẩm
            </h3>
            <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
              Bạn có chắc chắn muốn xóa sản phẩm{" "}
              <strong className="text-[#1E2229]">{sanitize(deleteTarget.title)}</strong> không?
              Thao tác này không thể hoàn tác.
            </p>

            {hasOrderConstraint && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                Sản phẩm này đã phát sinh đơn hàng nên không thể xóa vĩnh viễn để bảo toàn lịch sử đối soát. Bạn có thể bấm <strong>Ẩn khỏi cửa hàng</strong> thay thế.
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => {
                  setDeleteTarget(null);
                  setHasOrderConstraint(false);
                }}
                className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Hủy
              </button>

              {hasOrderConstraint ? (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleHideProduct}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {isDeleting ? "Đang xử lý..." : "Ẩn khỏi cửa hàng"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {isDeleting ? "Đang xóa..." : "Xóa vĩnh viễn"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardProductTable;
