"use client";

import React, { useEffect, useState } from "react";
import { DashboardSidebar } from "@/components";
import apiClient from "@/lib/api";
import {
  calculateShippingFee,
  SHIPPING_CONFIG,
  ShippingConfig,
} from "@/lib/shippingConfig";
import { formatVND } from "@/types/cart";
import toast from "react-hot-toast";
import { FaFloppyDisk, FaTruckFast } from "react-icons/fa6";

export default function AdminShippingSettingsPage() {
  const [config, setConfig] = useState<ShippingConfig>(SHIPPING_CONFIG);
  const [provincesText, setProvincesText] = useState<string>(
    SHIPPING_CONFIG.innerCityProvinces.join(", ")
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    apiClient
      .get("/api/shipping-config", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.standardFee === "number") {
          setConfig(data);
          setProvincesText(
            Array.isArray(data.innerCityProvinces) ? data.innerCityProvinces.join(", ") : ""
          );
        }
      })
      .catch(() => toast.error("Không tải được cấu hình phí ship"))
      .finally(() => setIsLoading(false));
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const innerCityProvinces = provincesText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiClient.put("/api/shipping-config", {
        ...config,
        innerCityProvinces,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Lưu cấu hình thất bại");
      }

      const updated: ShippingConfig = await res.json();
      setConfig(updated);
      setProvincesText(updated.innerCityProvinces.join(", "));
      toast.success("Đã cập nhật phí vận chuyển thành công!");
    } catch (err: any) {
      toast.error(err?.message || "Lỗi khi lưu cấu hình phí ship");
    } finally {
      setIsSaving(false);
    }
  };

  const sample40k = calculateShippingFee(40000, "Đà Nẵng", config);
  const sampleInner = calculateShippingFee(40000, "Hà Nội", config);

  return (
    <div className="bg-[#FAF9F6] flex justify-start max-w-screen-2xl mx-auto xl:flex-row flex-col min-h-screen">
      <DashboardSidebar />

      <main className="flex-1 p-6 sm:p-10 max-w-4xl space-y-6">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[#1E2229] text-[#E06D53] flex items-center justify-center shadow-xs">
            <FaTruckFast className="text-lg" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold text-[#1E2229] tracking-tight">
              Cấu Hình Phí Vận Chuyển
            </h1>
            <p className="text-xs sm:text-sm text-gray-500">
              Thay đổi tại đây sẽ áp dụng ngay lập tức cho trang Thanh toán và hệ thống tính đơn hàng.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="bg-white rounded-3xl border border-[#E7E5E4] p-8 text-sm text-gray-500">
            Đang tải cấu hình...
          </div>
        ) : (
          <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Phí ship tiêu chuẩn (VND)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  className="input input-bordered w-full bg-[#FAF9F6] font-bold text-[#1E2229]"
                  value={config.standardFee}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      standardFee: Math.max(0, parseInt(e.target.value, 10) || 0),
                    }))
                  }
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Ví dụ: nhập <code>40000</code> để đặt phí ship 40.000 ₫.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Ngưỡng miễn phí ship (VND)
                </label>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  className="input input-bordered w-full bg-[#FAF9F6] font-bold text-[#1E2229]"
                  value={config.freeShippingThreshold}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      freeShippingThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                    }))
                  }
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Đơn từ mức này trở lên được Freeship (nhập <code>0</code> nếu tắt Freeship).
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-gray-100 space-y-4">
              <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  className="toggle toggle-sm toggle-primary"
                  checked={config.useProvinceRates}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, useProvinceRates: e.target.checked }))
                  }
                />
                <span className="text-sm font-bold text-[#1E2229]">
                  Áp dụng phí riêng cho khu vực Nội thành
                </span>
              </label>

              {config.useProvinceRates && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#FAF9F6] p-4 rounded-2xl border border-gray-200">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      Phí ship Nội thành (VND)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      className="input input-bordered input-sm w-full bg-white font-bold"
                      value={config.innerCityFee}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          innerCityFee: Math.max(0, parseInt(e.target.value, 10) || 0),
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-700 mb-1.5">
                      Các tỉnh/thành Nội thành (cách nhau dấu phẩy)
                    </label>
                    <input
                      type="text"
                      className="input input-bordered input-sm w-full bg-white"
                      value={provincesText}
                      onChange={(e) => setProvincesText(e.target.value)}
                      placeholder="Hà Nội, Hồ Chí Minh, TP. Hồ Chí Minh"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Live Preview */}
            <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-gray-200 text-xs text-gray-700 space-y-1">
              <p className="font-bold text-[#1E2229]">Xem trước tính phí cho đơn 40.000 ₫:</p>
              <p>
                • Tỉnh thường: Phí ship <strong>{formatVND(sample40k)}</strong> → Tổng:{" "}
                <strong className="text-[#E06D53]">{formatVND(40000 + sample40k)}</strong>
              </p>
              {config.useProvinceRates && (
                <p>
                  • Nội thành (VD: Hà Nội): Phí ship <strong>{formatVND(sampleInner)}</strong> → Tổng:{" "}
                  <strong className="text-[#E06D53]">{formatVND(40000 + sampleInner)}</strong>
                </p>
              )}
              <p>
                • Freeship:{" "}
                <strong>
                  {config.freeShippingThreshold > 0
                    ? `Đơn từ ${formatVND(config.freeShippingThreshold)}`
                    : "Đang tắt"}
                </strong>
              </p>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
              >
                <FaFloppyDisk />
                <span>{isSaving ? "Đang lưu..." : "Lưu cấu hình phí ship"}</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
