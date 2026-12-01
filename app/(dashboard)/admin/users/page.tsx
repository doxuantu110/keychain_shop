"use client";
import { DashboardSidebar } from "@/components";
import apiClient from "@/lib/api";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FaPlus,
  FaMagnifyingGlass,
  FaTrash,
  FaUserShield,
  FaRegUser,
} from "react-icons/fa6";

interface AdminUserRow {
  id: string;
  email: string;
  role?: string | null;
  name?: string | null;
  lastname?: string | null;
  phone?: string | null;
  address?: string | null;
}

const DashboardUsers = () => {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "admin" | "user">("ALL");
  const [deleteTarget, setDeleteTarget] = useState<AdminUserRow | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/api/admin/users", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.details || err.error || "Không thể tải danh sách người dùng");
        setUsers([]);
        return;
      }
      const data = await res.json();
      setUsers(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Lỗi kết nối khi tải danh sách người dùng");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const filteredUsers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return users.filter((u) => {
      const normalizedRole = (u.role || "user").toLowerCase();
      if (roleFilter !== "ALL" && normalizedRole !== roleFilter) return false;
      if (!q) return true;
      const fullName = `${u.lastname || ""} ${u.name || ""}`.trim().toLowerCase();
      return (
        (u.email || "").toLowerCase().includes(q) ||
        fullName.includes(q) ||
        (u.phone || "").toLowerCase().includes(q)
      );
    });
  }, [users, searchTerm, roleFilter]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      const res = await apiClient.delete(`/api/users/${deleteTarget.id}`);
      if (res.status === 204 || res.status === 404) {
        setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
        toast.success(`Đã xóa tài khoản "${deleteTarget.email}"`);
        setDeleteTarget(null);
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || "Không thể xóa người dùng");
      }
    } catch {
      toast.error("Lỗi kết nối khi xóa người dùng");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="bg-[#FAF9F6] min-h-screen flex flex-col xl:flex-row">
      <DashboardSidebar />
      <main className="flex-1 p-6 sm:p-10">
        <div className="w-full bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-5 border-b border-gray-100">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#E06D53]">
                Phân Quyền &amp; Tài Khoản
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E2229] mt-0.5">
                Quản Lý Người Dùng
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                Xem danh sách khách hàng, quản trị viên, phân quyền và cập nhật tài khoản.
              </p>
            </div>
            <Link
              href="/admin/users/new"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-xs font-semibold transition-colors shadow-sm"
            >
              <FaPlus className="text-[10px]" />
              <span>Thêm người dùng mới</span>
            </Link>
          </div>

          {/* Tìm kiếm & Lọc vai trò */}
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <FaMagnifyingGlass className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-xs" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm theo email, họ tên hoặc số điện thoại..."
                className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-gray-200 text-xs sm:text-sm bg-[#FAF9F6] focus:bg-white focus:outline-none focus:border-[#E06D53]"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as "ALL" | "admin" | "user")}
              className="select select-bordered select-sm rounded-xl bg-[#FAF9F6] text-xs"
            >
              <option value="ALL">Tất cả vai trò ({users.length})</option>
              <option value="admin">Quản trị viên (Admin)</option>
              <option value="user">Khách hàng (User)</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="table table-md w-full">
              <thead>
                <tr className="border-b border-gray-200 text-xs text-gray-500 uppercase tracking-wider">
                  <th>Tài khoản / Họ tên</th>
                  <th>Số điện thoại</th>
                  <th>Vai trò</th>
                  <th className="text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {loading ? (
                  <tr>
                    <td colSpan={4} className="text-center py-10 text-xs text-gray-400">
                      Đang tải danh sách người dùng...
                    </td>
                  </tr>
                ) : filteredUsers.length > 0 ? (
                  filteredUsers.map((user) => {
                    const isAdmin = (user.role || "").toLowerCase() === "admin";
                    const fullName = `${user.lastname || ""} ${user.name || ""}`.trim();
                    return (
                      <tr key={user.id} className="hover:bg-gray-50/60 transition-colors">
                        <td>
                          <div className="font-bold text-[#1E2229]">
                            {fullName || "Chưa cập nhật tên"}
                          </div>
                          <div className="text-xs text-gray-500">{user.email}</div>
                        </td>
                        <td className="text-xs text-gray-600 font-mono">
                          {user.phone || "—"}
                        </td>
                        <td>
                          {isAdmin ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FDF2EE] text-[#E06D53] border border-[#E06D53]/20">
                              <FaUserShield className="text-[10px]" /> Admin
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700">
                              <FaRegUser className="text-[10px]" /> Khách hàng
                            </span>
                          )}
                        </td>
                        <td className="text-right">
                          <div className="inline-flex items-center gap-2 justify-end">
                            <Link
                              href={`/admin/users/${user.id}`}
                              className="inline-block px-3.5 py-1.5 rounded-xl border border-gray-200 bg-white hover:bg-[#1E2229] hover:text-white hover:border-[#1E2229] text-xs font-semibold transition-all shadow-xs"
                            >
                              Chỉnh sửa
                            </Link>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(user)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 text-xs font-semibold transition-all"
                            >
                              <FaTrash className="text-[10px]" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="text-center py-10 text-xs text-gray-400">
                      Không tìm thấy người dùng nào phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal xác nhận xóa người dùng */}
        {deleteTarget && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-gray-100 space-y-4">
              <h3 className="text-lg font-extrabold text-[#1E2229]">
                Xác nhận xóa tài khoản
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                Bạn có chắc chắn muốn xóa tài khoản{" "}
                <strong className="text-[#1E2229]">{deleteTarget.email}</strong> không?
                Lịch sử đơn hàng vẫn được bảo toàn, nhưng tài khoản này sẽ không thể đăng nhập lại.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setDeleteTarget(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={handleConfirmDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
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

export default DashboardUsers;
