import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/authOptions";

const BACKEND_BASE = process.env.INTERNAL_API_BASE_URL || "http://localhost:3001";
const ADMIN_API_KEY = process.env.ADMIN_API_KEY || "";

/**
 * Dedicated Server-Side Multipart Upload Proxy for Admin Product Images
 * - Enforces NextAuth session + admin role
 * - Enforces CSRF origin/host check
 * - Injects ADMIN_API_KEY strictly server-to-server
 * - Forwards raw multipart/form-data bytes & boundary without JSON parsing
 */
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized", details: "Yêu cầu đăng nhập tài khoản để thực hiện thao tác này." },
      { status: 401 }
    );
  }

  if ((session as any)?.user?.role !== "admin") {
    return NextResponse.json(
      { error: "Forbidden", details: "Tài khoản của bạn không có quyền quản trị viên (Admin)." },
      { status: 403 }
    );
  }

  if (!ADMIN_API_KEY || ADMIN_API_KEY.length < 16) {
    console.error("[AdminUploadProxy] Missing or weak ADMIN_API_KEY configuration on server");
    return NextResponse.json(
      { error: "Internal Server Error", details: "Cấu hình bảo mật hệ thống quản trị chưa hoàn thiện." },
      { status: 500 }
    );
  }

  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host !== host) {
        return NextResponse.json(
          { error: "Forbidden", details: "Cross-Site Request Forgery (CSRF) validation failed" },
          { status: 403 }
        );
      }
    } catch {
      return NextResponse.json(
        { error: "Forbidden", details: "Invalid request origin" },
        { status: 403 }
      );
    }
  }

  const contentType = req.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) {
    return NextResponse.json(
      { error: "Bad Request", details: "Content-Type must be multipart/form-data" },
      { status: 400 }
    );
  }

  try {
    const rawBody = await req.arrayBuffer();
    const backendRes = await fetch(`${BACKEND_BASE}/api/main-image`, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
        "x-admin-key": ADMIN_API_KEY,
        "x-user-email": (session as any)?.user?.email || "",
        "x-user-id": (session as any)?.user?.id || "",
      },
      body: rawBody,
    });

    const resContentType = backendRes.headers.get("content-type") || "";
    if (resContentType.includes("application/json")) {
      const data = await backendRes.json();
      return NextResponse.json(data, { status: backendRes.status });
    }
    const text = await backendRes.text();
    return new NextResponse(text, {
      status: backendRes.status,
      headers: { "Content-Type": resContentType || "text/plain" },
    });
  } catch (err: any) {
    console.error("[AdminUploadProxy] Error forwarding multipart upload:", err.message);
    return NextResponse.json(
      { error: "Bad Gateway", details: "Không thể kết nối tới dịch vụ upload backend" },
      { status: 502 }
    );
  }
}
