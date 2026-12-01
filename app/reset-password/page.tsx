"use client";

import React, { useState, useMemo, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { CustomButton, SectionTitle } from "@/components";
import apiClient from "@/lib/api";
import { FaCheck, FaXmark, FaEye, FaEyeSlash, FaArrowLeft } from "react-icons/fa6";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const passwordCriteria = useMemo(() => {
    return {
      minLength: newPassword.length >= 8,
      hasUpper: /[A-Z]/.test(newPassword),
      hasLower: /[a-z]/.test(newPassword),
      hasNumber: /\d/.test(newPassword),
      hasSpecial: /[^A-Za-z0-9]/.test(newPassword),
    };
  }, [newPassword]);

  const isPasswordValid = Object.values(passwordCriteria).every(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!token) {
      setError("Liên kết đặt lại mật khẩu không hợp lệ hoặc bị thiếu mã xác thực.");
      return;
    }

    if (!isPasswordValid) {
      setError("Mật khẩu mới chưa đáp ứng đủ tiêu chuẩn bảo mật.");
      toast.error("Mật khẩu mới chưa đủ mạnh");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp.");
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await apiClient.post("/api/users/reset-password", {
        token,
        newPassword,
      });
      const data = await res.json();

      if (!res.ok) {
        const msg = data?.error || data?.message || "Không thể đặt lại mật khẩu.";
        setError(msg);
        toast.error(msg);
        return;
      }

      toast.success("Đặt lại mật khẩu thành công! Vui lòng đăng nhập lại.");
      router.replace("/login");
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại.");
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!token) {
    return (
      <div className="text-center space-y-4">
        <h2 className="text-lg font-extrabold text-rose-700">Liên kết không hợp lệ</h2>
        <p className="text-xs sm:text-sm text-gray-600">
          Liên kết đặt lại mật khẩu thiếu mã xác thực hoặc đã hết hạn. Vui lòng gửi lại yêu cầu mới.
        </p>
        <Link
          href="/forgot-password"
          className="inline-flex items-center justify-center w-full py-3 rounded-xl bg-[#1E2229] text-white text-xs sm:text-sm font-semibold hover:bg-[#E06D53] transition-colors"
        >
          Yêu cầu liên kết mới
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="text-center mb-6">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#1E2229]">
          Tạo mật khẩu mới
        </h2>
        <p className="text-xs sm:text-sm text-gray-500 mt-1">
          Nhập mật khẩu mới cho tài khoản Craft3D của bạn.
        </p>
      </div>

      <form className="space-y-4" onSubmit={handleSubmit}>
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Mật khẩu mới <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showPassword ? "text" : "password"}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Nhập mật khẩu mới"
              className="w-full pr-10 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#E06D53] focus:ring-2 focus:ring-[#E06D53]/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>
        </div>

        {/* Password criteria */}
        <div className="p-3 rounded-xl bg-[#FAF9F6] border border-gray-200 text-[11px] space-y-1">
          {[
            { ok: passwordCriteria.minLength, text: "Tối thiểu 8 ký tự" },
            { ok: passwordCriteria.hasUpper, text: "Ít nhất 1 chữ cái viết hoa (A-Z)" },
            { ok: passwordCriteria.hasLower, text: "Ít nhất 1 chữ cái viết thường (a-z)" },
            { ok: passwordCriteria.hasNumber, text: "Ít nhất 1 chữ số (0-9)" },
            { ok: passwordCriteria.hasSpecial, text: "Ít nhất 1 ký tự đặc biệt (!@#$...)" },
          ].map((c, idx) => (
            <div key={idx} className={`flex items-center gap-1.5 ${c.ok ? "text-emerald-600 font-medium" : "text-gray-500"}`}>
              {c.ok ? <FaCheck className="text-[10px]" /> : <FaXmark className="text-[10px]" />}
              <span>{c.text}</span>
            </div>
          ))}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Xác nhận mật khẩu mới <span className="text-rose-500">*</span>
          </label>
          <div className="relative">
            <input
              type={showConfirmPassword ? "text" : "password"}
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className="w-full pr-10 px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#E06D53] focus:ring-2 focus:ring-[#E06D53]/20"
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showConfirmPassword ? <FaEyeSlash /> : <FaEye />}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 text-center">
            {error}
          </div>
        )}

        <CustomButton
          buttonType="submit"
          text={isSubmitting ? "Đang cập nhật..." : "Xác nhận đổi mật khẩu"}
          customWidth="full"
          disabled={isSubmitting}
        />
      </form>

      <div className="mt-6 pt-5 border-t border-gray-100 text-center text-xs text-gray-500">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-semibold text-[#E06D53] hover:underline">
          <FaArrowLeft className="text-[11px]" />
          <span>Quay lại đăng nhập</span>
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="bg-[#FAF9F6] min-h-screen pb-16">
      <SectionTitle title="Đặt Lại Mật Khẩu" path="Trang chủ / Đặt lại mật khẩu" />
      <div className="max-w-md mx-auto px-4 sm:px-6">
        <div className="bg-white px-6 py-10 shadow-sm border border-[#E7E5E4] rounded-3xl sm:px-10">
          <Suspense fallback={<div className="text-center text-xs text-gray-500 py-8">Đang tải...</div>}>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
