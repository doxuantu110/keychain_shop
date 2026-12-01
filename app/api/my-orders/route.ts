import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/utils/authOptions";

const BACKEND_BASE = process.env.INTERNAL_API_BASE_URL || "http://localhost:3001";
const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET || process.env.ADMIN_API_KEY || "";

export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = (session as any)?.user?.id;

  if (!session || !userId) {
    return NextResponse.json(
      { error: "Unauthorized", details: "Vui lòng đăng nhập để xem đơn hàng của bạn." },
      { status: 401 }
    );
  }

  if (!INTERNAL_SECRET || INTERNAL_SECRET.length < 16) {
    return NextResponse.json(
      { error: "Internal Server Error", details: "Cấu hình bảo mật máy chủ chưa hoàn thiện." },
      { status: 500 }
    );
  }

  try {
    const backendRes = await fetch(`${BACKEND_BASE}/api/orders/my-orders`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "x-internal-secret": INTERNAL_SECRET,
        "x-user-id": String(userId),
      },
      cache: "no-store",
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (err: any) {
    console.error("[MyOrdersProxy] Error:", err.message);
    return NextResponse.json(
      { error: "Bad Gateway", details: "Không thể kết nối tới dịch vụ đơn hàng." },
      { status: 502 }
    );
  }
}
