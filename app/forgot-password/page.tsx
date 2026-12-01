"use client";

import React, { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { CustomButton, SectionTitle } from "@/components";
import apiClient from "@/lib/api";
import { isValidEmailAddressFormat } from "@/lib/utils";
import { FaArrowLeft, FaEnvelopeCircleCheck } from "react-icons/fa6";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmailAddressFormat(cleanEmail)) {
      setError("Địa chỉ email không hợp lệ");
      toast.error("Địa chỉ email không hợp lệ");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await apiClient.post("/api/users/forgot-password", { email: cleanEmail });
      const data = await res.json();

      if (!res.ok) {
        const msg = data?.error || data?.message || "Không thể gửi yêu cầu. Vui lòng thử lại.";
        setError(msg);
        toast.error(msg);
        return;
      }

      setSubmitted(true);
      toast.success("Đã gửi hướng dẫn đặt lại mật khẩu!");
    } catch {
      setError("Lỗi kết nối máy chủ. Vui lòng thử lại sau.");
      toast.error("Lỗi kết nối máy chủ");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF9F6] min-h-screen pb-16">
      <SectionTitle title="Quên Mật Khẩu" path="Trang chủ / Đăng nhập / Quên mật khẩu" />

      <div className="max-w-md mx-auto px-4 sm:px-6">
        <div className="bg-white px-6 py-10 shadow-sm border border-[#E7E5E4] rounded-3xl sm:px-10">
          {submitted ? (
            <div className="text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-3xl mx-auto">
                <FaEnvelopeCircleCheck />
              </div>
              <h2 className="text-xl font-extrabold text-[#1E2229]">
                Kiểm tra hộp thư của bạn
              </h2>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Nếu email <strong>{email.trim().toLowerCase()}</strong> tồn tại trong hệ thống Craft3D, chúng tôi đã gửi liên kết đặt lại mật khẩu (có hiệu lực trong 15 phút).
              </p>
              <div className="pt-4">
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#1E2229] text-white text-xs sm:text-sm font-semibold hover:bg-[#E06D53] transition-colors"
                >
                  <FaArrowLeft className="text-xs" />
                  <span>Quay lại trang đăng nhập</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#1E2229]">
                  Khôi phục mật khẩu
                </h2>
                <p className="text-xs sm:text-sm text-gray-500 mt-1">
                  Nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu mới.
                </p>
              </div>

              <form className="space-y-5" onSubmit={handleSubmit}>
                <div>
                  <label htmlFor="email" className="block text-xs font-semibold text-gray-700 mb-1">
                    Địa chỉ Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="VD: email@example.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-[#E06D53] focus:ring-2 focus:ring-[#E06D53]/20 transition-all"
                  />
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 text-center">
                    {error}
                  </div>
                )}

                <CustomButton
                  buttonType="submit"
                  text={isSubmitting ? "Đang gửi..." : "Gửi liên kết đặt lại mật khẩu"}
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
          )}
        </div>
      </div>
    </div>
  );
}
