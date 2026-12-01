"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { CustomerOrder } from "@/types/order";
import { formatVND } from "@/types/cart";
import { SectionTitle } from "@/components";
import {
  FaBagShopping,
  FaArrowRight,
  FaClock,
  FaTruckFast,
  FaCircleCheck,
  FaBan,
  FaQrcode,
  FaWandMagicSparkles,
  FaMagnifyingGlass,
} from "react-icons/fa6";

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  PENDING: { label: "Chờ xác nhận", className: "bg-amber-50 text-amber-800 border-amber-200" },
  PENDING_PAYMENT: { label: "Chờ thanh toán", className: "bg-orange-50 text-orange-800 border-orange-200" },
  CONFIRMED: { label: "Đã xác nhận", className: "bg-sky-50 text-sky-800 border-sky-200" },
  PROCESSING: { label: "Đang in 3D & chế tác", className: "bg-indigo-50 text-indigo-800 border-indigo-200" },
  SHIPPED: { label: "Đang giao hàng", className: "bg-purple-50 text-purple-800 border-purple-200" },
  DELIVERED: { label: "Giao thành công", className: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  CANCELLED: { label: "Đã hủy", className: "bg-rose-50 text-rose-800 border-rose-200" },
};

const PAYMENT_STATUS_LABELS: Record<string, string> = {
  PAID: "Đã thanh toán",
  PENDING: "Chờ thanh toán",
  FAILED: "Thất bại",
  REFUNDED: "Đã hoàn tiền",
  UNVERIFIED: "Chưa xác minh",
};

export default function MyOrdersPage() {
  const { status: sessionStatus } = useSession();
  const router = useRouter();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionStatus === "unauthenticated") {
      router.replace("/login?returnUrl=/orders");
      return;
    }

    if (sessionStatus === "authenticated") {
      setLoading(true);
      fetch("/api/my-orders", { cache: "no-store" })
        .then(async (res) => {
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.details || data.error || "Không thể tải đơn hàng");
          }
          setOrders(Array.isArray(data.orders) ? data.orders : []);
          setError(null);
        })
        .catch((err) => {
          setError(err?.message || "Lỗi tải danh sách đơn hàng");
        })
        .finally(() => setLoading(false));
    }
  }, [sessionStatus, router]);

  if (sessionStatus === "loading" || sessionStatus === "unauthenticated" || loading) {
    return (
      <div className="bg-[#FAF9F6] min-h-[60vh] flex flex-col items-center justify-center py-16 px-4 gap-3">
        <div className="w-10 h-10 border-4 border-[#E06D53] border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-gray-500 font-medium">Đang tải danh sách đơn hàng của bạn...</p>
      </div>
    );
  }

  return (
    <div className="bg-[#FAF9F6] min-h-screen pb-16">
      <SectionTitle title="Đơn Hàng Của Tôi" path="Trang chủ / Đơn hàng của tôi" />

      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-gray-600">
            Theo dõi toàn bộ đơn hàng bạn đã đặt tại Craft3D.
          </p>
          <Link
            href="/order-lookup"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E06D53] hover:underline"
          >
            <FaMagnifyingGlass />
            <span>Tra cứu theo mã đơn khác</span>
          </Link>
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-700">
            {error}
          </div>
        )}

        {orders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#E7E5E4] p-10 text-center max-w-xl mx-auto shadow-sm">
            <div className="w-16 h-16 rounded-2xl bg-[#FDF2EE] text-[#E06D53] flex items-center justify-center text-2xl mx-auto mb-4">
              <FaBagShopping />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E2229]">
              Bạn chưa có đơn hàng nào
            </h2>
            <p className="text-xs sm:text-sm text-gray-500 mt-2 mb-6">
              Hãy chọn mẫu móc khóa in 3D yêu thích và cá nhân hóa theo phong cách riêng của bạn.
            </p>
            <Link
              href="/shop"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E2229] text-white text-xs sm:text-sm font-semibold hover:bg-[#E06D53] transition-colors"
            >
              <span>Khám phá sản phẩm</span>
              <FaArrowRight className="text-xs" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const badge = STATUS_BADGES[order.status?.toUpperCase()] || {
                label: order.status,
                className: "bg-gray-100 text-gray-700 border-gray-200",
              };
              const isPendingSepay =
                order.paymentMethod === "SEPAY" && order.paymentStatus !== "PAID" && order.status !== "CANCELLED";

              return (
                <div
                  key={order.id}
                  className="bg-white rounded-3xl border border-[#E7E5E4] p-5 sm:p-6 shadow-xs space-y-4"
                >
                  {/* Header đơn */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono font-extrabold text-sm sm:text-base text-[#1E2229]">
                        #{order.orderCode}
                      </span>
                      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full border ${badge.className}`}>
                        {badge.label}
                      </span>
                      <span className="text-[11px] text-gray-500 flex items-center gap-1">
                        <FaClock className="text-gray-400" />
                        {new Date(order.createdAt).toLocaleString("vi-VN")}
                      </span>
                    </div>

                    <div className="text-xs text-gray-600 flex items-center gap-2">
                      <span className="font-semibold">{order.paymentMethod}</span>
                      <span>•</span>
                      <span
                        className={
                          order.paymentStatus === "PAID"
                            ? "text-emerald-600 font-bold"
                            : "text-amber-700 font-semibold"
                        }
                      >
                        {PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus}
                      </span>
                    </div>
                  </div>

                  {/* Danh sách sản phẩm trong đơn */}
                  <div className="divide-y divide-gray-100">
                    {(order.products || []).map((item) => {
                      const imgSrc = item.product?.mainImage
                        ? item.product.mainImage.startsWith("/") || item.product.mainImage.startsWith("http")
                          ? item.product.mainImage
                          : `/${item.product.mainImage}`
                        : "/images/products/keychain-the-bai-front-back.jpg";

                      return (
                        <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex gap-3 sm:gap-4 items-start">
                          <div className="w-16 h-16 rounded-xl border border-gray-100 bg-[#FAF9F6] overflow-hidden relative flex-shrink-0">
                            <Image
                              src={imgSrc}
                              alt={item.productTitle}
                              fill
                              className="object-contain p-1"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between gap-2">
                              <p className="text-sm font-bold text-[#1E2229] truncate">
                                {item.productTitle}
                              </p>
                              <span className="text-xs sm:text-sm font-bold text-[#1E2229] whitespace-nowrap">
                                {formatVND(item.unitPrice * item.quantity)}
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">
                              {item.sizeLabel ? `Kích thước: ${item.sizeLabel} • ` : ""}
                              SL: {item.quantity} × {formatVND(item.unitPrice)}
                            </p>
                            {(item.customText || item.customQrUrl || item.customImageUrl) && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-gray-600">
                                {item.customText && (
                                  <span className="inline-flex items-center gap-1">
                                    <FaWandMagicSparkles className="text-[#E06D53]" />
                                    Khắc: <strong>{item.customText}</strong>
                                    {item.customFont ? ` (${item.customFont})` : ""}
                                  </span>
                                )}
                                {item.customQrUrl && (
                                  <span className="inline-flex items-center gap-1">
                                    <FaQrcode /> Có mã QR
                                  </span>
                                )}
                                {item.customImageUrl && (
                                  <a
                                    href={item.customImageUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-blue-600 hover:underline font-medium"
                                  >
                                    Xem ảnh đính kèm
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer đơn */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                    <div className="text-xs sm:text-sm text-gray-600">
                      Tổng thanh toán:{" "}
                      <strong className="text-base sm:text-lg text-[#E06D53]">
                        {formatVND(order.total)}
                      </strong>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {isPendingSepay && (
                        <Link
                          href={`/order-confirmation/${order.orderCode}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E06D53] text-white text-xs font-bold hover:bg-[#C85A42] transition-colors"
                        >
                          <FaQrcode />
                          <span>Thanh toán SePay ngay</span>
                        </Link>
                      )}
                      <Link
                        href={`/order-lookup?code=${encodeURIComponent(order.orderCode)}&contact=${encodeURIComponent(order.email)}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1E2229] text-white text-xs font-semibold hover:bg-[#2D323C] transition-colors"
                      >
                        <FaTruckFast className="text-[11px]" />
                        <span>Theo dõi chi tiết</span>
                      </Link>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
