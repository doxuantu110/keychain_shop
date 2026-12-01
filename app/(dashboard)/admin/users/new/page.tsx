"use client";
import { DashboardSidebar } from "@/components";
import apiClient from "@/lib/api";
import { isValidEmailAddressFormat } from "@/lib/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaPlus } from "react-icons/fa6";

const DashboardCreateNewUser = () => {
  const router = useRouter();
  const [userInput, setUserInput] = useState({
    email: "",
    password: "",
    role: "user",
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const addNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = userInput.email.trim().toLowerCase();

    if (!cleanEmail || !userInput.password) {
      toast.error("Vui lòng nhập đầy đủ Email và Mật khẩu");
      return;
    }

    if (!isValidEmailAddressFormat(cleanEmail)) {
      toast.error("Địa chỉ email không hợp lệ");
      return;
    }

    if (userInput.password.length < 8) {
      toast.error("Mật khẩu phải có ít nhất 8 ký tự");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiClient.post("/api/users", {
        email: cleanEmail,
        password: userInput.password,
        role: userInput.role,
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 201) {
        toast.success("Đã tạo tài khoản người dùng thành công!");
        router.push("/admin/users");
      } else {
        toast.error(data.error || data.details || "Không thể tạo người dùng");
      }
    } catch {
      toast.error("Lỗi kết nối máy chủ khi tạo người dùng");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#FAF9F6] min-h-screen flex flex-col xl:flex-row">
      <DashboardSidebar />
      <main className="flex-1 p-6 sm:p-10 max-w-2xl space-y-6">
        <div>
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#E06D53] mb-2"
          >
            <FaArrowLeft /> Quay lại danh sách người dùng
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E2229]">
            Thêm Người Dùng Mới
          </h1>
        </div>

        <form
          onSubmit={addNewUser}
          className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Địa chỉ Email <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              placeholder="VD: staff@craft3d.vn"
              className="input input-bordered w-full bg-[#FAF9F6]"
              value={userInput.email}
              onChange={(e) => setUserInput({ ...userInput, email: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Mật khẩu (tối thiểu 8 ký tự) <span className="text-rose-500">*</span>
            </label>
            <input
              type="password"
              required
              placeholder="Nhập mật khẩu"
              className="input input-bordered w-full bg-[#FAF9F6]"
              value={userInput.password}
              onChange={(e) => setUserInput({ ...userInput, password: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Vai trò tài khoản
            </label>
            <select
              className="select select-bordered w-full bg-[#FAF9F6]"
              value={userInput.role}
              onChange={(e) => setUserInput({ ...userInput, role: e.target.value })}
            >
              <option value="user">Khách hàng (user)</option>
              <option value="admin">Quản trị viên (admin)</option>
            </select>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-xs sm:text-sm font-bold transition-colors disabled:opacity-50"
            >
              <FaPlus className="text-xs" />
              <span>{isSubmitting ? "Đang tạo..." : "Tạo người dùng"}</span>
            </button>
          </div>
        </form>
      </main>
    </div>
  );
};

export default DashboardCreateNewUser;
