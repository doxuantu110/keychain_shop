"use client";

import React, { useEffect, useRef, useState } from "react";
import { FaCube, FaMobileScreenButton } from "react-icons/fa6";
import { trackArEvent } from "@/lib/arTracking";

interface Model3DArViewerProps {
  productId?: string;
  variantId?: string | null;
  productTitle: string;
  posterImage?: string;
  glbUrl?: string | null;
  usdzUrl?: string | null;
}

const MODEL_VIEWER_CDN =
  "https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js";

const Model3DArViewer: React.FC<Model3DArViewerProps> = ({
  productId,
  variantId,
  productTitle,
  posterImage,
  glbUrl,
  usdzUrl,
}) => {
  const viewerRef = useRef<HTMLElement | null>(null);
  const [scriptReady, setScriptReady] = useState<boolean>(false);
  const [scriptError, setScriptError] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (window.customElements?.get("model-viewer")) {
      setScriptReady(true);
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      `script[src="${MODEL_VIEWER_CDN}"]`
    );

    if (existingScript) {
      const onLoad = () => setScriptReady(true);
      const onError = () => setScriptError(true);
      existingScript.addEventListener("load", onLoad);
      existingScript.addEventListener("error", onError);
      return () => {
        existingScript.removeEventListener("load", onLoad);
        existingScript.removeEventListener("error", onError);
      };
    }

    const script = document.createElement("script");
    script.type = "module";
    script.src = MODEL_VIEWER_CDN;
    script.onload = () => setScriptReady(true);
    script.onerror = () => setScriptError(true);
    document.head.appendChild(script);
  }, []);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el || !scriptReady) return;

    const handleArStatus = (event: Event) => {
      const detail = (event as CustomEvent<{ status?: string }>).detail;
      if (detail?.status === "session-started" || detail?.status === "object-placed") {
        trackArEvent({
          type: "ar_launch",
          productId,
          variantId,
          meta: { status: detail.status, hasGlb: Boolean(glbUrl), hasUsdz: Boolean(usdzUrl) },
        });
      }
    };

    el.addEventListener("ar-status", handleArStatus);
    return () => {
      el.removeEventListener("ar-status", handleArStatus);
    };
  }, [scriptReady, productId, variantId, glbUrl, usdzUrl]);

  if (!glbUrl && !usdzUrl) {
    return (
      <div className="w-full h-[380px] sm:h-[410px] rounded-2xl bg-[#EAE6DC] border border-gray-300/80 flex flex-col items-center justify-center p-6 text-center">
        <FaCube className="text-3xl text-gray-400 mb-3" />
        <p className="text-sm font-bold text-gray-700">Sản phẩm chưa có mô hình 3D (.glb / .usdz)</p>
        <p className="text-xs text-gray-500 mt-1 max-w-sm">
          Bạn vẫn có thể dùng tab <strong>Thử qua Camera</strong> để bật camera và ướm thử ảnh sản phẩm trực tiếp.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative w-full h-[380px] sm:h-[420px] rounded-2xl bg-gradient-to-b from-[#F4F1EA] to-[#E6E0D4] border border-gray-300/80 overflow-hidden flex items-center justify-center">
        {scriptError ? (
          <div className="text-center p-6 max-w-sm">
            <p className="text-sm font-bold text-rose-600">Không tải được trình xem 3D</p>
            <p className="text-xs text-gray-600 mt-1">
              Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.
            </p>
          </div>
        ) : !scriptReady ? (
          <div className="text-center">
            <div className="w-8 h-8 border-2 border-[#E06D53] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs font-medium text-gray-600">Đang tải mô hình 3D...</p>
          </div>
        ) : (
          <model-viewer
            ref={viewerRef as React.RefObject<HTMLElement>}
            src={glbUrl || undefined}
            ios-src={usdzUrl || undefined}
            poster={posterImage || undefined}
            alt={`Mô hình 3D ${productTitle}`}
            ar
            ar-modes="webxr scene-viewer quick-look"
            camera-controls
            auto-rotate
            shadow-intensity="1"
            tone-mapping="neutral"
            interaction-prompt="auto"
            style={{ width: "100%", height: "100%", backgroundColor: "transparent" }}
          >
            <button
              slot="ar-button"
              type="button"
              className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1E2229] hover:bg-[#E06D53] text-white text-xs font-bold shadow-lg transition-colors cursor-pointer"
            >
              <FaMobileScreenButton className="text-[#E06D53]" />
              <span>Đặt vào không gian thật (AR)</span>
            </button>
          </model-viewer>
        )}

        <div className="absolute top-3 left-3 pointer-events-none">
          <span className="px-2.5 py-1 rounded-lg bg-white/90 border border-gray-200 text-[#1E2229] text-[11px] font-bold shadow-2xs">
            Kéo để xoay 360° • Cuộn để phóng to
          </span>
        </div>
      </div>

      {/* Compatibility notes */}
      <div className="bg-white p-3 rounded-xl border border-gray-200 text-[11px] text-gray-600 flex flex-wrap items-center justify-between gap-2">
        <span>
          {glbUrl && usdzUrl
            ? "Hỗ trợ đầy đủ: Web 3D, Android (Scene Viewer/WebXR) & iOS (Quick Look)."
            : usdzUrl
              ? "Đang có file .usdz (hỗ trợ iOS AR Quick Look trên iPhone/iPad)."
              : "Đang có file .glb (hỗ trợ xoay 3D trên web & AR trên Android)."}
        </span>
        {usdzUrl && (
          <a
            href={usdzUrl}
            rel="ar"
            onClick={() =>
              trackArEvent({
                type: "ar_launch",
                productId,
                variantId,
                meta: { trigger: "ios_quick_look_link" },
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FDF2EE] text-[#E06D53] font-bold hover:bg-[#E06D53] hover:text-white transition-colors"
          >
            <FaMobileScreenButton />
            <span>Mở AR Quick Look (iOS)</span>
          </a>
        )}
      </div>
    </div>
  );
};

export default Model3DArViewer;
