"use client";
import { DashboardSidebar } from "@/components";
import AdminProductCustomizationFields, {
  ProductCustomizationConfig,
  validateCustomizationConfig,
} from "@/components/AdminProductCustomizationFields";
import apiClient from "@/lib/api";
import { convertCategoryNameToURLFriendly as convertSlugToURLFriendly } from "@/utils/categoryFormating";
import { sanitizeFormData } from "@/lib/form-sanitize";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FaArrowLeft, FaPlus } from "react-icons/fa6";

const AddNewProduct = () => {
  const router = useRouter();
  const [product, setProduct] = useState({
    merchantId: "",
    title: "",
    price: 0,
    manufacturer: "Craft3D Studio",
    inStock: 1,
    isActive: true,
    isCustomizable: true,
    maxCustomTextLength: 30,
    arEnabled: false,
    glbUrl: "",
    usdzUrl: "",
    shopeeUrl: "",
    tiktokUrl: "",
    mainImage: "",
    description: "",
    slug: "",
    categoryId: "",
  });

  const [customization, setCustomization] = useState<ProductCustomizationConfig>({
    allowCustomQr: true,
    allowCustomImage: false,
    estimatedDays: 2,
    customFontOptions: null,
  });

  const [categories, setCategories] = useState<Category[]>([]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [isUploadingMain, setIsUploadingMain] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const addProduct = async () => {
    if (
      !product.merchantId ||
      !product.categoryId ||
      product.title.trim() === "" ||
      product.description.trim() === "" ||
      product.slug.trim() === ""
    ) {
      toast.error("Vui lòng nhập đầy đủ Tên sản phẩm, Slug, Danh mục, Xưởng và Mô tả");
      return;
    }

    const customError = validateCustomizationConfig(customization);
    if (customError) {
      toast.error(customError);
      return;
    }

    setIsSubmitting(true);
    try {
      const sanitizedBase = sanitizeFormData(product);
      const payload = {
        ...sanitizedBase,
        isActive: product.isActive,
        isCustomizable: product.isCustomizable,
        maxCustomTextLength: product.maxCustomTextLength,
        arEnabled: product.arEnabled,
        glbUrl: product.glbUrl.trim() || null,
        usdzUrl: product.usdzUrl.trim() || null,
        shopeeUrl: product.shopeeUrl.trim() || null,
        tiktokUrl: product.tiktokUrl.trim() || null,
        allowCustomQr: customization.allowCustomQr,
        allowCustomImage: customization.allowCustomImage,
        estimatedDays: customization.estimatedDays,
        customFontOptions: customization.customFontOptions,
      };

      const response = await apiClient.post(`/api/products`, payload);

      if (response.status === 201) {
        const created = await response.json();
        toast.success("Đã tạo sản phẩm mới thành công!");
        if (created?.id) {
          router.push(`/admin/products/${created.id}`);
          return;
        }
        router.push("/admin/products");
      } else {
        const errorData = await response.json().catch(() => ({}));
        toast.error(errorData.error || errorData.message || "Không thể tạo sản phẩm");
      }
    } catch (error) {
      console.error("Error adding product:", error);
      toast.error("Lỗi kết nối máy chủ. Vui lòng thử lại.");
    } finally {
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    apiClient
      .get(`/api/categories`)
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setCategories(list);
        setProduct((prev) => ({ ...prev, categoryId: prev.categoryId || list[0]?.id || "" }));
      })
      .catch(() => toast.error("Không tải được danh mục"));

    apiClient
      .get("/api/merchants")
      .then((res) => res.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        setMerchants(list);
        setProduct((prev) => ({ ...prev, merchantId: prev.merchantId || list[0]?.id || "" }));
      })
      .catch(() => toast.error("Không tải được danh sách xưởng"));
  }, []);

  const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append("uploadedFile", file);
    setIsUploadingMain(true);

    try {
      const result = await apiClient.uploadFormData("/api/main-image", formData);
      const savedPath = result.url || result.key;
      if (!savedPath) {
        throw new Error("Server did not return uploaded image URL");
      }
      setProduct((prev) => ({ ...prev, mainImage: savedPath }));
      toast.success("Tải ảnh đại diện thành công");
    } catch (error: any) {
      console.error("Error uploading main image:", error);
      toast.error(error?.message || "Tải ảnh thất bại");
    } finally {
      setIsUploadingMain(false);
    }
  };

  const previewSrc = product.mainImage
    ? product.mainImage.startsWith("/") || product.mainImage.startsWith("http")
      ? product.mainImage
      : `/${product.mainImage}`
    : "";

  return (
    <div className="bg-[#FAF9F6] min-h-screen flex flex-col xl:flex-row">
      <DashboardSidebar />
      <main className="flex-1 p-6 sm:p-10 space-y-6 max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-[#E06D53] mb-2"
            >
              <FaArrowLeft /> Quay lại danh sách sản phẩm
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1E2229]">
              Thêm Sản Phẩm Mới
            </h1>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-6">
          <h2 className="text-base font-bold text-[#1E2229] border-b border-gray-100 pb-3">
            1. Thông tin cơ bản
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Tên sản phẩm <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="VD: Móc khóa 3D thẻ bài"
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={product.title}
                onChange={(e) => {
                  const title = e.target.value;
                  setProduct((prev) => ({
                    ...prev,
                    title,
                    slug: prev.slug ? prev.slug : convertSlugToURLFriendly(title),
                  }));
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Đường dẫn (Slug) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                placeholder="moc-khoa-3d-the-bai"
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={convertSlugToURLFriendly(product.slug)}
                onChange={(e) =>
                  setProduct({ ...product, slug: convertSlugToURLFriendly(e.target.value) })
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Danh mục <span className="text-rose-500">*</span>
              </label>
              <select
                className="select select-bordered w-full bg-[#FAF9F6]"
                value={product.categoryId}
                onChange={(e) => setProduct({ ...product, categoryId: e.target.value })}
              >
                {categories.map((category: Category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Xưởng sản xuất (Merchant) <span className="text-rose-500">*</span>
              </label>
              <select
                className="select select-bordered w-full bg-[#FAF9F6]"
                value={product.merchantId}
                onChange={(e) => setProduct({ ...product, merchantId: e.target.value })}
              >
                {merchants.map((merchant) => (
                  <option key={merchant.id} value={merchant.id}>
                    {merchant.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Giá hiển thị cơ bản (VND)
              </label>
              <input
                type="number"
                min={0}
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={product.price}
                onChange={(e) =>
                  setProduct({ ...product, price: parseInt(e.target.value, 10) || 0 })
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Thương hiệu / Dòng chế tác
              </label>
              <input
                type="text"
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={product.manufacturer}
                onChange={(e) => setProduct({ ...product, manufacturer: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Tình trạng kho ban đầu
              </label>
              <select
                className="select select-bordered w-full bg-[#FAF9F6]"
                value={product.inStock}
                onChange={(e) => setProduct({ ...product, inStock: Number(e.target.value) })}
              >
                <option value={1}>Còn hàng / Nhận đặt trước</option>
                <option value={0}>Hết hàng</option>
              </select>
            </div>

            <div className="flex items-center pt-5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  className="checkbox checkbox-sm"
                  checked={product.isActive}
                  onChange={(e) => setProduct({ ...product, isActive: e.target.checked })}
                />
                <span className="text-sm font-medium text-gray-700">
                  Hiển thị sản phẩm trên cửa hàng (isActive)
                </span>
              </label>
            </div>
          </div>

          {/* Main Image */}
          <div className="pt-2 border-t border-gray-100">
            <label className="block text-xs font-semibold text-gray-700 mb-2">
              Ảnh đại diện chính (mainImage)
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                disabled={isUploadingMain}
                className="file-input file-input-bordered file-input-sm w-full max-w-sm bg-[#FAF9F6]"
                onChange={(e) => {
                  const selectedFile = e.target.files?.[0];
                  if (selectedFile) uploadFile(selectedFile);
                }}
              />
              {isUploadingMain && <span className="text-xs text-blue-600">Đang tải ảnh lên...</span>}
              {previewSrc && (
                <Image
                  src={previewSrc}
                  alt={product.title || "Product preview"}
                  className="w-16 h-16 object-contain rounded-xl border bg-[#FAF9F6] p-1"
                  width={64}
                  height={64}
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">
              Mô tả chi tiết sản phẩm <span className="text-rose-500">*</span>
            </label>
            <textarea
              className="textarea textarea-bordered w-full h-28 bg-[#FAF9F6]"
              placeholder="Mô tả chất liệu, công nghệ in 3D, kích thước..."
              value={product.description}
              onChange={(e) => setProduct({ ...product, description: e.target.value })}
            />
          </div>
        </div>

        {/* Cá nhân hóa & Khắc tên */}
        <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-[#1E2229] border-b border-gray-100 pb-3">
            2. Cấu hình khắc tên &amp; cá nhân hóa
          </h2>
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={product.isCustomizable}
                onChange={(e) => setProduct({ ...product, isCustomizable: e.target.checked })}
              />
              <span className="text-sm font-medium">Cho phép khắc tên / chữ tùy biến</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-gray-700">Số ký tự khắc tối đa:</span>
              <input
                type="number"
                min={5}
                max={100}
                className="input input-bordered input-xs w-20 bg-[#FAF9F6]"
                value={product.maxCustomTextLength}
                onChange={(e) =>
                  setProduct({
                    ...product,
                    maxCustomTextLength: parseInt(e.target.value, 10) || 30,
                  })
                }
              />
            </div>
          </div>

          <AdminProductCustomizationFields value={customization} onChange={setCustomization} />
        </div>

        {/* 3D / AR & Sàn TMĐT */}
        <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#1E2229] border-b border-gray-100 pb-3">
            3. Mô hình 3D / AR &amp; Liên kết ngoài
          </h2>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              className="checkbox checkbox-sm"
              checked={product.arEnabled}
              onChange={(e) => setProduct({ ...product, arEnabled: e.target.checked })}
            />
            <span className="text-sm font-medium">Bật trải nghiệm 3D / AR trên trang sản phẩm</span>
          </label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Đường dẫn mô hình .GLB (Android / Web)
              </label>
              <input
                type="text"
                placeholder="/models/keychain.glb"
                className="input input-bordered input-sm w-full bg-[#FAF9F6]"
                value={product.glbUrl}
                onChange={(e) => setProduct({ ...product, glbUrl: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Đường dẫn mô hình .USDZ (iOS Quick Look)
              </label>
              <input
                type="text"
                placeholder="/models/keychain.usdz"
                className="input input-bordered input-sm w-full bg-[#FAF9F6]"
                value={product.usdzUrl}
                onChange={(e) => setProduct({ ...product, usdzUrl: e.target.value })}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={addProduct}
            type="button"
            disabled={isUploadingMain || isSubmitting}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white font-bold text-sm shadow-sm transition-colors disabled:opacity-50"
          >
            <FaPlus className="text-xs" />
            <span>{isSubmitting ? "Đang tạo..." : "Tạo sản phẩm mới"}</span>
          </button>
        </div>
      </main>
    </div>
  );
};

export default AddNewProduct;
