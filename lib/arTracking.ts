import apiClient from "@/lib/api";

export type ArEventType = "ar_open" | "ar_camera_open" | "ar_launch" | "ar_snapshot";

function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr-session";
  try {
    const key = "craft3d_ar_session_id";
    let existing = window.sessionStorage.getItem(key);
    if (!existing) {
      existing =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      window.sessionStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `sess_${Date.now()}`;
  }
}

export async function trackArEvent(params: {
  type: ArEventType;
  productId?: string;
  variantId?: string | null;
  meta?: Record<string, unknown>;
}): Promise<void> {
  try {
    const sessionId = getOrCreateSessionId();
    await apiClient.post("/api/events", {
      sessionId,
      productId: params.productId || null,
      variantId: params.variantId || null,
      type: params.type,
      meta: {
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
        ...(params.meta || {}),
      },
    });
  } catch {
    // Analytics must never interrupt the user experience
  }
}
