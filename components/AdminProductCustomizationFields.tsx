"use client";

import React, { useState } from "react";
import { CustomFontOption } from "@/types/product";
import toast from "react-hot-toast";

export interface ProductCustomizationConfig {
  allowCustomQr: boolean;
  allowCustomImage: boolean;
  estimatedDays: number;
  customFontOptions: CustomFontOption[] | null;
}

export function validateCustomizationConfig(config: ProductCustomizationConfig): string | null {
  if (!Number.isInteger(config.estimatedDays) || config.estimatedDays < 1) {
    return "Thời gian sản xuất dự kiến (estimatedDays) phải là số nguyên >= 1";
  }
  if (config.customFontOptions !== null) {
    if (!Array.isArray(config.customFontOptions)) {
      return "Danh sách font chữ không hợp lệ";
    }
    const ids = new Set<string>();
    for (let i = 0; i < config.customFontOptions.length; i++) {
      const f = config.customFontOptions[i];
      if (!f.id.trim() || !f.name.trim()) {
        return `Font thứ ${i + 1} cần có đủ ID và Tên font`;
      }
      if (ids.has(f.id.trim())) {
        return `Trùng lặp ID font "${f.id}"`;
      }
      ids.add(f.id.trim());
    }
  }
  return null;
}

interface Props {
  value: ProductCustomizationConfig;
  onChange: (next: ProductCustomizationConfig) => void;
}

const DEFAULT_PRESET_FONTS: CustomFontOption[] = [
  { id: "Playfair Display", name: "Playfair Display (Serif Cổ điển)", enabled: true },
  { id: "Inter", name: "Inter (Hiện đại)", enabled: true },
  { id: "Montserrat", name: "Montserrat (Tối giản)", enabled: true },
  { id: "Oswald", name: "Oswald (In hoa)", enabled: true },
  { id: "Dancing Script", name: "Dancing Script (Viết tay)", enabled: true },
];

const AdminProductCustomizationFields: React.FC<Props> = ({ value, onChange }) => {
  const [newFontId, setNewFontId] = useState("");
  const [newFontName, setNewFontName] = useState("");

  const fontList = value.customFontOptions ?? [];

  const handleAddFont = () => {
    const id = newFontId.trim();
    const name = newFontName.trim();
    if (!id || !name) {
      toast.error("Vui lòng nhập đầy đủ Font ID và Tên hiển thị");
      return;
    }
    if (fontList.some((f) => f.id === id)) {
      toast.error(`Font ID "${id}" đã tồn tại`);
      return;
    }
    onChange({
      ...value,
      customFontOptions: [...fontList, { id, name, enabled: true }],
    });
    setNewFontId("");
    setNewFontName("");
  };

  const handleToggleFont = (id: string) => {
    onChange({
      ...value,
      customFontOptions: fontList.map((f) => (f.id === id ? { ...f, enabled: !f.enabled } : f)),
    });
  };

  const handleEditFontName = (id: string, name: string) => {
    onChange({
      ...value,
      customFontOptions: fontList.map((f) => (f.id === id ? { ...f, name } : f)),
    });
  };

  const handleRemoveFont = (id: string) => {
    onChange({
      ...value,
      customFontOptions: fontList.filter((f) => f.id !== id),
    });
  };

  return (
    <div className="border border-gray-200 rounded-xl p-5 bg-gray-50 space-y-4 max-w-2xl">
      <h2 className="text-lg font-bold text-gray-800">Cấu hình tùy biến sản phẩm</h2>

      <div className="flex flex-wrap gap-6">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={value.allowCustomQr}
            onChange={(e) => onChange({ ...value, allowCustomQr: e.target.checked })}
          />
          <span className="text-sm font-medium">Cho phép khắc mã QR (allowCustomQr)</span>
        </label>

        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={value.allowCustomImage}
            onChange={(e) => onChange({ ...value, allowCustomImage: e.target.checked })}
          />
          <span className="text-sm font-medium">Cho phép tải ảnh riêng (allowCustomImage)</span>
        </label>
      </div>

      <div>
        <label className="form-control w-full max-w-xs">
          <div className="label">
            <span className="label-text font-medium">Thời gian sản xuất dự kiến (ngày):</span>
          </div>
          <input
            type="number"
            min={1}
            step={1}
            className="input input-bordered input-sm w-32 bg-white"
            value={value.estimatedDays}
            onChange={(e) => {
              const num = parseInt(e.target.value, 10);
              onChange({ ...value, estimatedDays: Number.isNaN(num) ? 1 : num });
            }}
          />
        </label>
      </div>

      <div className="space-y-3 pt-2 border-t border-gray-200">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold text-gray-700">
            Danh sách Font chữ cho phép (customFontOptions)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onChange({ ...value, customFontOptions: DEFAULT_PRESET_FONTS })}
              className="btn btn-xs btn-outline"
            >
              Nạp bộ font chuẩn
            </button>
            {value.customFontOptions !== null && (
              <button
                type="button"
                onClick={() => onChange({ ...value, customFontOptions: null })}
                className="btn btn-xs btn-ghost text-gray-500"
              >
                Dùng mặc định hệ thống (null)
              </button>
            )}
          </div>
        </div>

        {value.customFontOptions === null ? (
          <p className="text-xs text-gray-500 italic">
            Đang dùng danh sách font mặc định của hệ thống (null). Bấm &ldquo;Nạp bộ font chuẩn&rdquo; hoặc thêm font bên dưới để cấu hình riêng.
          </p>
        ) : fontList.length === 0 ? (
          <p className="text-xs text-amber-700 bg-amber-50 p-2 rounded border border-amber-200">
            Danh sách font đang rỗng ([]). Khách hàng sẽ không chọn được font tùy chỉnh.
          </p>
        ) : (
          <div className="space-y-2">
            {fontList.map((font) => (
              <div
                key={font.id}
                className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-lg border border-gray-200"
              >
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs"
                  checked={font.enabled}
                  onChange={() => handleToggleFont(font.id)}
                  title="Bật/tắt font"
                />
                <span className="text-xs font-mono bg-gray-100 px-2 py-0.5 rounded">
                  {font.id}
                </span>
                <input
                  type="text"
                  className="input input-bordered input-xs flex-1 min-w-[160px]"
                  value={font.name}
                  onChange={(e) => handleEditFontName(font.id, e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => handleRemoveFont(font.id)}
                  className="btn btn-xs btn-error btn-outline"
                >
                  Xóa
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <input
            type="text"
            placeholder="Font ID (vd: Roboto)"
            className="input input-bordered input-xs w-36 bg-white"
            value={newFontId}
            onChange={(e) => setNewFontId(e.target.value)}
          />
          <input
            type="text"
            placeholder="Tên hiển thị (vd: Roboto Hiện đại)"
            className="input input-bordered input-xs flex-1 min-w-[180px] bg-white"
            value={newFontName}
            onChange={(e) => setNewFontName(e.target.value)}
          />
          <button
            type="button"
            onClick={handleAddFont}
            className="btn btn-xs btn-neutral"
          >
            + Thêm font
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdminProductCustomizationFields;
