"use client";
import { DashboardSidebar } from "@/components";
import React, { useEffect, useState, use } from "react";
import toast from "react-hot-toast";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isValidEmailAddressFormat } from "@/lib/utils";
import apiClient from "@/lib/api";
import { FaArrowLeft, FaFloppyDisk, FaTrash } from "react-icons/fa6";

interface DashboardUserDetailsProps {
  params: Promise<{ id: string }>;
}

const DashboardSingleUserPage = ({ params }: DashboardUserDetailsProps) => {
  const resolvedParams = use(params);
  const id = resolvedParams.id;
  const router = useRouter();

  const [userInput, setUserInput] = useState({
    email: "",
    newPassword: "",
    role: "user",
    name: "",
    lastname: "",
    phone: "",
    address: "",
  });
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get(`/api/admin/users/${id}`, { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.details || data.error || "Không tìm thấy người dùng");
        }
        setUserInput({
          email: data?.email || "",
          newPassword: "",
          role: data?.role || "user",
          name: data?.name || "",
          lastname: data?.lastname || "",
          phone: data?.phone || "",
          address: data?.address || "",
        });
      })
      .catch((err) => {
        toast.error(err?.message || "Lỗi tải thông tin người dùng");
      })
      .finally(() => setLoading(false));
  }, [id]);

  const updateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = userInput.email.trim().toLowerCase();

    if (!isValidEmailAddressFormat(cleanEmail)) {
      toast.error("Địa chỉ email không hợp lệ");
      return;
    }

    if (userInput.newPassword && userInput.newPassword.length < 8) {
      toast.error("Mật khẩu mới phải có ít nhất 8 ký tự");
      return;
    }

    setIsSaving(true);
    try {
      const payload: Record<string, string> = {
        email: cleanEmail,
        role: userInput.role,
      };
      if (userInput.newPassword) {
        payload.password = userInput.newPassword;
      }

      const response = await apiClient.put(`/api/users/${id}`, payload);
      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        toast.success("Cập nhật thông tin người dùng thành công!");
        setUserInput((prev) => ({ ...prev, newPassword: "" }));
      } else {
        toast.error(data.error || data.details || "Không thể cập nhật người dùng");
      }
    } catch {
      toast.error("Lỗi kết nối khi cập nhật người dùng");
    } finally {
      setIsSaving(false);
    }
  };

  const deleteUser = async () => {
    setIsDeleting(true);
    try {
      const response = await apiClient.delete(`/api/users/${id}`);
      if (response.status === 204) {
        toast.success("Đã xóa tài khoản người dùng");
        router.push("/admin/users");
      } else {
        const err = await response.json().catch(() => ({}));
        toast.error(err.error || "Không thể xóa người dùng");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa người dùng");
    } finally {
      setIsDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-[#FAF9F6] min-h-screen flex flex-col xl:flex-row">
        <DashboardSidebar />
        <div className="flex-1 p-10 text-center text-sm text-gray-500">
          Đang tải thông tin người dùng...
        </div>
      </div>
    );
  }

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
            Chi Tiết &amp; Phân Quyền Người Dùng
          </h1>
        </div>

        <form
          onSubmit={updateUser}
          className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-5"
        >
          {(userInput.lastname || userInput.name || userInput.phone || userInput.address) && (
            <div className="p-4 rounded-2xl bg-[#FAF9F6] border border-gray-200 text-xs space-y-1">
              <div className="font-bold text-[#1E2229]">
                Hồ sơ khách hàng: {`${userInput.lastname} ${userInput.name}`.trim() || "—"}
              </div>
              {userInput.phone && <div className="text-gray-600">SĐT: {userInput.phone}</div>}
              {userInput.address && <div className="text-gray-600">Địa chỉ: {userInput.address}</div>}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Email <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              required
              className="input input-bordered w-full bg-[#FAF9F6]"
              value={userInput.email}
              onChange={(e) => setUserInput({ ...userInput, email: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Mật khẩu mới (để trống nếu không đổi)
            </label>
            <input
              type="password"
              placeholder="Nhập mật khẩu mới (tối thiểu 8 ký tự)"
              className="input input-bordered w-full bg-[#FAF9F6]"
              value={userInput.newPassword}
              onChange={(e) => setUserInput({ ...userInput, newPassword: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Vai trò (Role)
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

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors"
            >
              <FaTrash />
              <span>Xóa tài khoản</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-xs sm:text-sm font-bold transition-colors disabled:opacity-50"
            >
              <FaFloppyDisk />
              <span>{isSaving ? "Đang lưu..." : "Lưu thay đổi"}</span>
            </button>
          </div>
        </form>

        {confirmDeleteOpen && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
              <h3 className="text-lg font-extrabold text-[#1E2229]">Xác nhận xóa tài khoản</h3>
              <p className="text-xs sm:text-sm text-gray-600">
                Bạn có chắc muốn xóa tài khoản <strong>{userInput.email}</strong> không?
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={deleteUser}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  {isDeleting ? "Đang xóa..." : "Xác nhận xóa"}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default DashboardSingleUserPage;
