"use client";

import React, { useRef, useState } from "react";
import toast from "react-hot-toast";
import { FaCheckCircle, FaCube, FaTrash, FaUpload } from "react-icons/fa";
import apiClient from "@/lib/api";

interface AdminArModelFieldsProps {
  arEnabled: boolean;
  glbUrl: string;
  usdzUrl: string;
  onChange: (next: { arEnabled?: boolean; glbUrl?: string; usdzUrl?: string }) => void;
  title?: string;
}

function getFileLabel(url: string): string {
  if (!url) return "";
  try {
    const clean = url.split("?")[0];
    const parts = clean.split("/");
    return parts[parts.length - 1] || clean;
  } catch {
    return url;
  }
}

const AdminArModelFields: React.FC<AdminArModelFieldsProps> = ({
  arEnabled,
  glbUrl,
  usdzUrl,
  onChange,
  title = "AR Commerce & Mô hình 3D (.glb / .usdz)",
}) => {
  const glbInputRef = useRef<HTMLInputElement | null>(null);
  const usdzInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploadingGlb, setIsUploadingGlb] = useState(false);
  const [isUploadingUsdz, setIsUploadingUsdz] = useState(false);

  const handleUpload = async (file: File, target: "glb" | "usdz") => {
    const formData = new FormData();
    formData.append("uploadedFile", file);
    if (target === "glb") setIsUploadingGlb(true);
    else setIsUploadingUsdz(true);

    try {
      const result = await apiClient.uploadFormData("/api/model-assets", formData);
      const savedUrl = result.url;
      if (!savedUrl) {
        throw new Error("Server did not return uploaded 3D model URL");
      }
      onChange({
        arEnabled: true,
        ...(target === "glb" ? { glbUrl: savedUrl } : { usdzUrl: savedUrl }),
      });
      toast.success(`Đã nạp file .${target} thành công! Nhớ bấm Lưu sản phẩm để áp dụng.`);
    } catch (error: any) {
      console.error(`Error uploading .${target}:`, error);
      toast.error(error?.message || `Upload file .${target} thất bại`);
    } finally {
      if (target === "glb") setIsUploadingGlb(false);
      else setIsUploadingUsdz(false);
    }
  };

  const renderSlot = (
    target: "glb" | "usdz",
    label: string,
    sublabel: string,
    currentUrl: string,
    isUploading: boolean,
    inputRef: React.RefObject<HTMLInputElement>
  ) => {
    const hasFile = Boolean(currentUrl && currentUrl.trim());
    return (
      <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-gray-200 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-[#1E2229] flex items-center gap-1.5">
              <FaCube className="text-[#E06D53]" />
              <span>{label}</span>
            </p>
            <p className="text-[11px] text-gray-500 mt-0.5">{sublabel}</p>
          </div>

          {hasFile ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold shrink-0">
              <FaCheckCircle className="text-[10px]" />
              <span>Đã nạp file</span>
            </span>
          ) : (
            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-gray-100 border border-gray-200 text-gray-500 text-[11px] font-semibold shrink-0">
              Chưa có file
            </span>
          )}
        </div>

        {hasFile && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-gray-200 text-[11px] text-gray-600">
            <span className="truncate font-mono" title={currentUrl}>
              {getFileLabel(currentUrl)}
            </span>
            <button
              type="button"
              onClick={() => onChange(target === "glb" ? { glbUrl: "" } : { usdzUrl: "" })}
              className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer shrink-0"
              title="Gỡ file này"
              aria-label={`Gỡ file .${target}`}
            >
              <FaTrash className="text-[11px]" />
            </button>
          </div>
        )}

        <div>
          <input
            ref={inputRef}
            type="file"
            accept={`.${target}`}
            disabled={isUploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleUpload(file, target);
              e.target.value = "";
            }}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#1E2229] hover:text-white text-[#1E2229] border border-gray-300 text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            <FaUpload className="text-[11px]" />
            <span>
              {isUploading
                ? `Đang nạp .${target}...`
                : hasFile
                  ? `Thay file .${target}`
                  : `Upload file .${target}`}
            </span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold text-[#1E2229]">{title}</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Nạp trực tiếp file mô hình 3D (.glb / .usdz) để kích hoạt ướm thử Camera &amp; AR thật.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            className="toggle toggle-sm toggle-primary"
            checked={Boolean(arEnabled)}
            onChange={(e) => onChange({ arEnabled: e.target.checked })}
          />
          <span className="text-xs font-bold text-gray-700">
            {arEnabled ? "Đang bật AR / Try-On" : "Đang tắt"}
          </span>
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {renderSlot(
          "glb",
          "Mô hình 3D Android / Web (.glb)",
          "Dùng để xoay 360° trên web và AR trên Android",
          glbUrl,
          isUploadingGlb,
          glbInputRef
        )}
        {renderSlot(
          "usdz",
          "Mô hình 3D iOS Quick Look (.usdz)",
          "Dùng cho AR Quick Look trên iPhone / iPad",
          usdzUrl,
          isUploadingUsdz,
          usdzInputRef
        )}
      </div>
    </div>
  );
};

export default AdminArModelFields;
