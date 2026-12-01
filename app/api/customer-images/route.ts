import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/authOptions";

const BACKEND_BASE = process.env.INTERNAL_API_BASE_URL || "http://localhost:3001";
const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || process.env.ADMIN_API_KEY || "";

function verifyCsrf(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return true;
  try {
    const originUrl = new URL(origin);
    return originUrl.host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id;

  if (!session || !userId) {
    return NextResponse.json(
      { error: "Unauthorized", details: "Vui lòng đăng nhập để tải ảnh tùy chỉnh." },
      { status: 401 }
    );
  }

  if (!INTERNAL_SECRET || INTERNAL_SECRET.length < 16) {
    console.error("[CustomerImageProxy] Missing or weak INTERNAL_API_SECRET/ADMIN_API_KEY");
    return NextResponse.json(
      { error: "Internal Server Error", details: "Cấu hình bảo mật máy chủ chưa hoàn thiện." },
      { status: 500 }
    );
  }

  if (!verifyCsrf(req)) {
    return NextResponse.json(
      { error: "Forbidden", details: "Cross-Site Request Forgery (CSRF) validation failed" },
      { status: 403 }
    );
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
    const backendRes = await fetch(`${BACKEND_BASE}/api/customer-images`, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
        "x-internal-secret": INTERNAL_SECRET,
        "x-user-id": String(userId),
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
    console.error("[CustomerImageProxy] Upload error:", err.message);
    return NextResponse.json(
      { error: "Bad Gateway", details: "Không thể kết nối tới dịch vụ tải ảnh." },
      { status: 502 }
    );
  }
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id;

  if (!session || !userId) {
    return NextResponse.json(
      { error: "Unauthorized", details: "Vui lòng đăng nhập để xem ảnh tùy chỉnh." },
      { status: 401 }
    );
  }

  if (!INTERNAL_SECRET || INTERNAL_SECRET.length < 16) {
    return NextResponse.json(
      { error: "Internal Server Error", details: "Cấu hình bảo mật máy chủ chưa hoàn thiện." },
      { status: 500 }
    );
  }

  const key = req.nextUrl.searchParams.get("key");
  if (!key) {
    return NextResponse.json({ error: "Missing key parameter" }, { status: 400 });
  }

  try {
    const backendRes = await fetch(
      `${BACKEND_BASE}/api/customer-images/stream?key=${encodeURIComponent(key)}`,
      {
        method: "GET",
        headers: {
          "x-internal-secret": INTERNAL_SECRET,
          "x-user-id": String(userId),
        },
        cache: "no-store",
      }
    );

    if (!backendRes.ok) {
      const resContentType = backendRes.headers.get("content-type") || "";
      if (resContentType.includes("application/json")) {
        const errData = await backendRes.json();
        return NextResponse.json(errData, { status: backendRes.status });
      }
      return new NextResponse(await backendRes.text(), { status: backendRes.status });
    }

    const buffer = await backendRes.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": backendRes.headers.get("content-type") || "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err: any) {
    console.error("[CustomerImageProxy] Stream error:", err.message);
    return NextResponse.json(
      { error: "Bad Gateway", details: "Không thể tải ảnh tùy chỉnh." },
      { status: 502 }
    );
  }
}
