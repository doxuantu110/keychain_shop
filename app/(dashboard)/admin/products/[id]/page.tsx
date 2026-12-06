"use client";
import { DashboardSidebar } from "@/components";
import AdminProductCustomizationFields, {
  ProductCustomizationConfig,
  validateCustomizationConfig,
} from "@/components/AdminProductCustomizationFields";
import AdminArModelFields from "@/components/AdminArModelFields";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState, use, useCallback } from "react";
import toast from "react-hot-toast";
import {
  convertCategoryNameToURLFriendly as convertSlugToURLFriendly,
  formatCategoryName,
} from "../../../../../utils/categoryFormating";
import apiClient from "@/lib/api";
import { Product as FullProduct, ProductImage, ProductVariant } from "@/types/product";
import { formatVND } from "@/types/cart";
import { FaArrowLeft, FaFloppyDisk, FaTrash } from "react-icons/fa6";

interface DashboardProductDetailsProps {
  params: Promise<{ id: string }>;
}

const DashboardProductDetails = ({ params }: DashboardProductDetailsProps) => {
  const resolvedParams = use(params);
  const id = resolvedParams.id;

  const [product, setProduct] = useState<FullProduct | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [otherImages, setOtherImages] = useState<ProductImage[]>([]);
  const [variants, setVariants] = useState<ProductVariant[]>([]);
  const [customization, setCustomization] = useState<ProductCustomizationConfig>({
    allowCustomQr: true,
    allowCustomImage: false,
    estimatedDays: 2,
    customFontOptions: null,
  });

  // Image management states
  const [selectedVariantFilter, setSelectedVariantFilter] = useState<string>("ALL");
  const [newImageFiles, setNewImageFiles] = useState<File[]>([]);
  const [newImagePath, setNewImagePath] = useState("");
  const [newImageAlt, setNewImageAlt] = useState("");
  const [newImageSortOrder, setNewImageSortOrder] = useState<number>(0);
  const [newImageVariantId, setNewImageVariantId] = useState<string>("");
  const [isUploadingMain, setIsUploadingMain] = useState(false);
  const [isUploadingGallery, setIsUploadingGallery] = useState(false);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [savingImageId, setSavingImageId] = useState<string | null>(null);

  // Variant creation states
  const [newVarColor, setNewVarColor] = useState("");
  const [newVarSize, setNewVarSize] = useState("8cm");
  const [newVarMaterial, setNewVarMaterial] = useState("PLA / Nhựa in 3D");
  const [newVarPrice, setNewVarPrice] = useState<number>(59000);
  const [newVarStock, setNewVarStock] = useState<number>(10);
  const [newVarPreorder, setNewVarPreorder] = useState<boolean>(true);
  const [isCreatingVariant, setIsCreatingVariant] = useState(false);
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);

  const router = useRouter();

  const fetchImages = useCallback(async () => {
    try {
      const imagesRes = await apiClient.get(`/api/images/${id}`, { cache: "no-store" });
      if (imagesRes.ok) {
        const images: ProductImage[] = await imagesRes.json();
        setOtherImages(Array.isArray(images) ? images : []);
      }
    } catch (err) {
      console.error("Failed to fetch images:", err);
    }
  }, [id]);

  const fetchProductData = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/admin/products/${id}?mode=admin`, { cache: "no-store" });
      if (!res.ok) {
        toast.error("Không tải được thông tin sản phẩm");
        return;
      }
      const data: FullProduct = await res.json();
      setProduct(data);
      setVariants(Array.isArray(data.variants) ? data.variants : []);
      setCustomization({
        allowCustomQr: data.allowCustomQr !== false,
        allowCustomImage: data.allowCustomImage === true,
        estimatedDays:
          typeof data.estimatedDays === "number" &&
          Number.isInteger(data.estimatedDays) &&
          data.estimatedDays >= 1
            ? data.estimatedDays
            : 2,
        customFontOptions: Array.isArray(data.customFontOptions) ? data.customFontOptions : null,
      });
    } catch (err) {
      console.error("Failed to fetch product:", err);
      toast.error("Lỗi kết nối khi tải sản phẩm");
    }

    await fetchImages();
  }, [id, fetchImages]);

  const fetchCategories = useCallback(async () => {
    try {
      const res = await apiClient.get(`/api/categories`);
      const data = await res.json();
      setCategories(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Không tải được danh mục");
    }
  }, []);

  useEffect(() => {
    fetchCategories();
    fetchProductData();
  }, [fetchCategories, fetchProductData]);

  const deleteProduct = async () => {
    try {
      const response = await apiClient.delete(`/api/products/${id}`);
      if (response.status !== 204) {
        const errData = await response.json().catch(() => ({}));
        toast.error(errData.error || "Không thể xóa sản phẩm (có thể đang gắn với đơn hàng)");
      } else {
        toast.success("Đã xóa sản phẩm");
        router.push("/admin/products");
      }
    } catch {
      toast.error("Lỗi khi xóa sản phẩm");
    }
  };

  const updateProduct = async () => {
    if (
      !product ||
      product.title.trim() === "" ||
      product.slug.trim() === "" ||
      product.price.toString() === "" ||
      product.description.trim() === ""
    ) {
      toast.error("Vui lòng nhập đầy đủ Tên, Slug, Giá và Mô tả sản phẩm");
      return;
    }

    const customError = validateCustomizationConfig(customization);
    if (customError) {
      toast.error(customError);
      return;
    }

    setIsSavingProduct(true);
    try {
      const payload = {
        merchantId: product.merchantId,
        title: product.title,
        slug: product.slug,
        price: product.price,
        manufacturer: product.manufacturer || "Craft3D Studio",
        description: product.description,
        mainImage: product.mainImage,
        inStock: product.inStock,
        isActive: product.isActive !== false,
        isCustomizable: product.isCustomizable,
        maxCustomTextLength: product.maxCustomTextLength,
        arEnabled: Boolean(product.arEnabled),
        glbUrl: product.glbUrl || null,
        usdzUrl: product.usdzUrl || null,
        shopeeUrl: product.shopeeUrl || null,
        tiktokUrl: product.tiktokUrl || null,
        categoryId: product.categoryId,
        allowCustomQr: customization.allowCustomQr,
        allowCustomImage: customization.allowCustomImage,
        estimatedDays: customization.estimatedDays,
        customFontOptions: customization.customFontOptions,
      };

      const response = await apiClient.put(`/api/products/${id}`, payload);

      if (response.status === 200) {
        const updated = await response.json();
        setProduct((prev) => (prev ? { ...prev, ...updated } : updated));
        toast.success("Cập nhật sản phẩm thành công!");
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || "Cập nhật sản phẩm thất bại");
      }
    } catch (error) {
      console.error("Error updating product:", error);
      toast.error("Lỗi kết nối khi cập nhật sản phẩm");
    } finally {
      setIsSavingProduct(false);
    }
  };

  const uploadMainImageFile = async (file: File) => {
    const formData = new FormData();
    formData.append("uploadedFile", file);
    setIsUploadingMain(true);

    try {
      const result = await apiClient.uploadFormData("/api/main-image", formData);
      const savedPath = result.url || result.key;
      if (!savedPath) {
        throw new Error("Server did not return uploaded image URL");
      }
      setProduct((prev) => (prev ? { ...prev, mainImage: savedPath } : prev));
      toast.success("Tải ảnh đại diện thành công");
    } catch (error: any) {
      console.error("Error uploading main image:", error);
      toast.error(error?.message || "Tải ảnh đại diện thất bại");
    } finally {
      setIsUploadingMain(false);
    }
  };

  const handleCreateVariant = async () => {
    if (!newVarSize.trim()) {
      toast.error("Vui lòng nhập kích thước biến thể (VD: 6cm, 8cm, 10cm)");
      return;
    }
    setIsCreatingVariant(true);
    try {
      const res = await apiClient.post("/api/variants", {
        productId: id,
        sizeLabel: newVarSize.trim(),
        color: newVarColor.trim() || null,
        material: newVarMaterial.trim() || null,
        price: newVarPrice,
        stock: newVarStock,
        allowPreorder: newVarPreorder,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Không thể tạo biến thể");
      }
      toast.success("Đã thêm biến thể mới!");
      setNewVarColor("");
      await fetchProductData();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi tạo biến thể");
    } finally {
      setIsCreatingVariant(false);
    }
  };

  const handleUpdateVariant = async (variant: ProductVariant) => {
    if (!variant.sizeLabel?.trim()) {
      toast.error("Kích thước không được để trống");
      return;
    }
    setSavingVariantId(variant.id);
    try {
      const res = await apiClient.put(`/api/variants/${variant.id}`, {
        sizeLabel: variant.sizeLabel.trim(),
        color: variant.color?.trim() || null,
        material: variant.material?.trim() || null,
        sku: variant.sku?.trim() || undefined,
        price: variant.price,
        stock: variant.stock,
        allowPreorder: variant.allowPreorder,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Không thể cập nhật biến thể");
      }
      toast.success(`Đã cập nhật biến thể ${variant.sizeLabel}`);
      await fetchProductData();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi cập nhật biến thể");
    } finally {
      setSavingVariantId(null);
    }
  };

  const handleDeleteVariant = async (variantId: string) => {
    if (!confirm("Xóa biến thể này?")) return;
    try {
      const res = await apiClient.delete(`/api/variants/${variantId}`);
      if (res.status !== 204 && !res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Không thể xóa biến thể");
      }
      toast.success("Đã xóa biến thể");
      await fetchProductData();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi xóa biến thể");
    }
  };

  const handleAddGalleryImage = async () => {
    if (isUploadingGallery) return;
    if (newImageFiles.length === 0 && !newImagePath.trim()) {
      toast.error("Vui lòng chọn ít nhất 1 file ảnh hoặc nhập đường dẫn ảnh");
      return;
    }

    setIsUploadingGallery(true);
    try {
      const pathsToSave: string[] = [];

      if (newImageFiles.length > 0) {
        for (const file of newImageFiles) {
          const formData = new FormData();
          formData.append("uploadedFile", file);
          const uploadRes = await apiClient.uploadFormData("/api/main-image", formData);
          const uploadedPath = uploadRes.url || uploadRes.key || "";
          if (!uploadedPath) {
            throw new Error(`Không nhận được URL cho ảnh ${file.name}`);
          }
          pathsToSave.push(uploadedPath);
        }
      } else if (newImagePath.trim()) {
        pathsToSave.push(newImagePath.trim());
      }

      const baseOrder = Number.isInteger(newImageSortOrder) && newImageSortOrder >= 0 ? newImageSortOrder : 0;
      for (let i = 0; i < pathsToSave.length; i++) {
        const createRes = await apiClient.post("/api/images", {
          productID: id,
          variantId: newImageVariantId || null,
          image: pathsToSave[i],
          alt: newImageAlt.trim() || null,
          sortOrder: baseOrder + i,
        });

        if (!createRes.ok) {
          const err = await createRes.json().catch(() => ({}));
          throw new Error(err.error || "Không thể lưu bản ghi ảnh");
        }
      }

      toast.success(`Đã thêm ${pathsToSave.length} ảnh vào thư viện!`);
      setNewImageFiles([]);
      setNewImagePath("");
      setNewImageAlt("");
      setNewImageSortOrder(0);
      await fetchImages();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi thêm ảnh");
    } finally {
      setIsUploadingGallery(false);
    }
  };

  const handleUpdateImageMeta = async (img: ProductImage) => {
    setSavingImageId(img.imageID);
    try {
      const res = await apiClient.put(`/api/images/${img.imageID}`, {
        variantId: img.variantId || null,
        alt: img.alt || null,
        sortOrder: typeof img.sortOrder === "number" ? img.sortOrder : 0,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Không thể cập nhật ảnh");
      }
      toast.success("Đã cập nhật thông tin ảnh");
      await fetchImages();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi cập nhật ảnh");
    } finally {
      setSavingImageId(null);
    }
  };

  const handleDeleteImage = async (imageID: string) => {
    setSavingImageId(imageID);
    try {
      const res = await apiClient.delete(`/api/images/${imageID}`);
      if (res.status !== 204 && !res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Không thể xóa ảnh");
      }
      toast.success("Đã xóa ảnh");
      await fetchImages();
    } catch (err: any) {
      toast.error(err?.message || "Lỗi xóa ảnh");
    } finally {
      setSavingImageId(null);
    }
  };

  const filteredImages = otherImages.filter((img) => {
    if (selectedVariantFilter === "ALL") return true;
    if (selectedVariantFilter === "GENERAL") return !img.variantId;
    return img.variantId === selectedVariantFilter || !img.variantId;
  });

  const resolvePreviewSrc = (raw?: string | null) => {
    if (!raw) return "/images/products/keychain-the-bai-front-back.jpg";
    if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("/")) return raw;
    return `/${raw}`;
  };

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
              Chỉnh Sửa Sản Phẩm
            </h1>
          </div>
          {product?.slug && (
            <Link
              href={`/product/${product.slug}`}
              target="_blank"
              className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 hover:border-[#E06D53] hover:text-[#E06D53]"
            >
              Xem trên cửa hàng ↗
            </Link>
          )}
        </div>

        {/* 1. Thông tin cơ bản */}
        <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-[#1E2229] border-b border-gray-100 pb-3">
            1. Thông tin sản phẩm
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Tên sản phẩm:</label>
              <input
                type="text"
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={product?.title || ""}
                onChange={(e) => setProduct(product ? { ...product, title: e.target.value } : null)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Slug URL:</label>
              <input
                type="text"
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={product?.slug ? convertSlugToURLFriendly(product.slug) : ""}
                onChange={(e) =>
                  setProduct(
                    product ? { ...product, slug: convertSlugToURLFriendly(e.target.value) } : null
                  )
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Giá từ (VND):</label>
              <input
                type="number"
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={product?.price ?? 0}
                onChange={(e) =>
                  setProduct(product ? { ...product, price: Number(e.target.value) } : null)
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Danh mục:</label>
              <select
                className="select select-bordered w-full bg-[#FAF9F6]"
                value={product?.categoryId || ""}
                onChange={(e) =>
                  setProduct(product ? { ...product, categoryId: e.target.value } : null)
                }
              >
                {categories.map((category: Category) => (
                  <option key={category.id} value={category.id}>
                    {formatCategoryName(category.name)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Xưởng / Dòng chế tác:</label>
              <input
                type="text"
                className="input input-bordered w-full bg-[#FAF9F6]"
                value={product?.manufacturer || ""}
                onChange={(e) =>
                  setProduct(product ? { ...product, manufacturer: e.target.value } : null)
                }
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Tình trạng kho:</label>
              <select
                className="select select-bordered w-full bg-[#FAF9F6]"
                value={product?.inStock ?? 1}
                onChange={(e) =>
                  setProduct(product ? { ...product, inStock: Number(e.target.value) } : null)
                }
              >
                <option value={1}>Còn hàng / Đặt trước</option>
                <option value={0}>Hết hàng</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              className="checkbox checkbox-sm"
              checked={product?.isActive !== false}
              onChange={(e) =>
                setProduct(product ? { ...product, isActive: e.target.checked } : null)
              }
            />
            <span className="text-sm font-medium text-gray-700">
              Hiển thị sản phẩm trên cửa hàng (isActive)
            </span>
          </label>

          {/* Main Image */}
          <div className="pt-3 border-t border-gray-100">
            <label className="block text-xs font-semibold text-gray-700 mb-2">
              Ảnh đại diện chính (mainImage):
            </label>
            <div className="flex flex-wrap items-center gap-4">
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                disabled={isUploadingMain}
                className="file-input file-input-bordered file-input-sm w-full max-w-sm bg-[#FAF9F6]"
                onChange={(e) => {
                  const selectedFile = e.target.files?.[0];
                  if (selectedFile) uploadMainImageFile(selectedFile);
                }}
              />
              {isUploadingMain && <span className="text-xs text-blue-600">Đang tải ảnh lên...</span>}
              {product?.mainImage && (
                <Image
                  src={resolvePreviewSrc(product.mainImage)}
                  alt={product?.title || "Product image"}
                  className="w-16 h-16 object-contain rounded-xl border bg-[#FAF9F6] p-1"
                  width={64}
                  height={64}
                />
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Mô tả chi tiết:</label>
            <textarea
              className="textarea textarea-bordered w-full h-28 bg-[#FAF9F6]"
              value={product?.description || ""}
              onChange={(e) =>
                setProduct(product ? { ...product, description: e.target.value } : null)
              }
            />
          </div>
        </div>

        {/* 2. Biến thể hiện có */}
        <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-[#1E2229] border-b border-gray-100 pb-3">
            2. Danh sách biến thể kích thước ({variants.length})
          </h2>
          {variants.length === 0 ? (
            <p className="text-xs text-gray-500 italic">Sản phẩm này chưa có biến thể.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table table-sm w-full">
                <thead>
                  <tr className="text-xs text-gray-500 uppercase">
                    <th>Kích thước</th>
                    <th>Loại / Màu</th>
                    <th>Chất liệu</th>
                    <th>SKU</th>
                    <th>Giá bán (VND)</th>
                    <th>Tồn kho</th>
                    <th>Đặt trước</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="text-xs">
                  {variants.map((v) => {
                    const isSavingVar = savingVariantId === v.id;
                    return (
                      <tr key={v.id}>
                        <td>
                          <input
                            type="text"
                            className="input input-bordered input-xs w-32 bg-[#FAF9F6] font-bold text-[#1E2229]"
                            value={v.sizeLabel}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.id === v.id ? { ...item, sizeLabel: val } : item
                                )
                              );
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            placeholder="Loại / Màu..."
                            className="input input-bordered input-xs w-36 bg-[#FAF9F6]"
                            value={v.color || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.id === v.id ? { ...item, color: val } : item
                                )
                              );
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            placeholder="Chất liệu..."
                            className="input input-bordered input-xs w-32 bg-[#FAF9F6]"
                            value={v.material || ""}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.id === v.id ? { ...item, material: val } : item
                                )
                              );
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="text"
                            className="input input-bordered input-xs w-36 bg-[#FAF9F6] font-mono text-[11px]"
                            value={v.sku}
                            onChange={(e) => {
                              const val = e.target.value;
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.id === v.id ? { ...item, sku: val } : item
                                )
                              );
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            className="input input-bordered input-xs w-24 bg-[#FAF9F6] font-bold text-[#E06D53]"
                            value={v.price}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10) || 0;
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.id === v.id ? { ...item, price: val } : item
                                )
                              );
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            className="input input-bordered input-xs w-16 bg-[#FAF9F6]"
                            value={v.stock}
                            onChange={(e) => {
                              const val = parseInt(e.target.value, 10) || 0;
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.id === v.id ? { ...item, stock: val } : item
                                )
                              );
                            }}
                          />
                        </td>
                        <td>
                          <input
                            type="checkbox"
                            className="checkbox checkbox-xs"
                            checked={Boolean(v.allowPreorder)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setVariants((prev) =>
                                prev.map((item) =>
                                  item.id === v.id ? { ...item, allowPreorder: checked } : item
                                )
                              );
                            }}
                          />
                        </td>
                        <td>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isSavingVar}
                              onClick={() => handleUpdateVariant(v)}
                              className="btn btn-xs btn-info text-white"
                            >
                              {isSavingVar ? "..." : "Lưu"}
                            </button>
                            <button
                              type="button"
                              disabled={isSavingVar}
                              onClick={() => handleDeleteVariant(v.id)}
                              className="btn btn-xs btn-ghost text-rose-600 hover:bg-rose-50"
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Form thêm biến thể mới */}
          <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-gray-200 space-y-3">
            <h3 className="text-xs font-bold text-[#1E2229]">
              + Thêm biến thể mới (Loại/Mẫu con &amp; Kích thước)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">
                  Loại / Mẫu (VD: Thanh Long)
                </label>
                <input
                  type="text"
                  placeholder="VD: Thanh Long"
                  className="input input-bordered input-xs w-full bg-white"
                  value={newVarColor}
                  onChange={(e) => setNewVarColor(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">Kích thước *</label>
                <input
                  type="text"
                  placeholder="VD: 8cm"
                  className="input input-bordered input-xs w-full bg-white"
                  value={newVarSize}
                  onChange={(e) => setNewVarSize(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">Chất liệu</label>
                <input
                  type="text"
                  placeholder="PLA / Mica"
                  className="input input-bordered input-xs w-full bg-white"
                  value={newVarMaterial}
                  onChange={(e) => setNewVarMaterial(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">Giá bán (VND) *</label>
                <input
                  type="number"
                  min={0}
                  className="input input-bordered input-xs w-full bg-white"
                  value={newVarPrice}
                  onChange={(e) => setNewVarPrice(parseInt(e.target.value, 10) || 0)}
                />
              </div>
              <div>
                <label className="block text-[11px] text-gray-600 mb-1">Tồn kho</label>
                <input
                  type="number"
                  min={0}
                  className="input input-bordered input-xs w-full bg-white"
                  value={newVarStock}
                  onChange={(e) => setNewVarStock(parseInt(e.target.value, 10) || 0)}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs text-gray-700">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs"
                  checked={newVarPreorder}
                  onChange={(e) => setNewVarPreorder(e.target.checked)}
                />
                <span>Cho phép đặt trước (Made-to-order)</span>
              </label>
              <button
                type="button"
                disabled={isCreatingVariant}
                onClick={handleCreateVariant}
                className="btn btn-xs btn-neutral"
              >
                {isCreatingVariant ? "Đang thêm..." : "+ Thêm biến thể"}
              </button>
            </div>
          </div>
        </div>

        {/* 3. Cấu hình tùy biến & 3D/AR */}
        <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-5">
          <h2 className="text-base font-bold text-[#1E2229] border-b border-gray-100 pb-3">
            3. Cấu hình khắc tên &amp; tùy biến
          </h2>
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={Boolean(product?.isCustomizable)}
                onChange={(e) =>
                  setProduct(product ? { ...product, isCustomizable: e.target.checked } : null)
                }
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
                value={product?.maxCustomTextLength ?? 30}
                onChange={(e) =>
                  setProduct(
                    product
                      ? { ...product, maxCustomTextLength: parseInt(e.target.value, 10) || 30 }
                      : null
                  )
                }
              />
            </div>
          </div>

          <AdminProductCustomizationFields value={customization} onChange={setCustomization} />
        </div>

        {/* 4. Thư viện ảnh chung & theo biến thể */}
        <div className="bg-white rounded-3xl border border-[#E7E5E4] p-6 sm:p-8 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
            <h2 className="text-base font-bold text-[#1E2229]">
              4. Quản lý thư viện ảnh chung &amp; ảnh theo biến thể ({otherImages.length})
            </h2>
            <select
              className="select select-bordered select-sm bg-[#FAF9F6]"
              value={selectedVariantFilter}
              onChange={(e) => setSelectedVariantFilter(e.target.value)}
            >
              <option value="ALL">Tất cả ảnh ({otherImages.length})</option>
              <option value="GENERAL">Chỉ ảnh chung (variantId = null)</option>
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  Biến thể: {v.sizeLabel} {v.color ? `(${v.color})` : ""} (+ ảnh chung)
                </option>
              ))}
            </select>
          </div>

          <div className="bg-[#FAF9F6] p-4 rounded-2xl border border-gray-200 space-y-3">
            <h3 className="text-sm font-bold text-[#1E2229]">+ Thêm ảnh mới</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-600 block mb-1">
                  Chọn 1 hoặc nhiều file ảnh (hỗ trợ chọn nhiều ảnh cùng lúc):
                </label>
                <input
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  disabled={isUploadingGallery}
                  className="file-input file-input-bordered file-input-sm w-full bg-white"
                  onChange={(e) => setNewImageFiles(Array.from(e.target.files || []))}
                />
                {newImageFiles.length > 0 && (
                  <span className="text-[11px] font-semibold text-[#E06D53] mt-1 block">
                    Đã chọn {newImageFiles.length} ảnh
                  </span>
                )}
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Hoặc nhập URL/Path ảnh:</label>
                <input
                  type="text"
                  placeholder="/images/products/..."
                  className="input input-bordered input-sm w-full bg-white"
                  value={newImagePath}
                  onChange={(e) => setNewImagePath(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs text-gray-600 block mb-1">Phân loại ảnh:</label>
                <select
                  className="select select-bordered select-sm w-full bg-white"
                  value={newImageVariantId}
                  onChange={(e) => setNewImageVariantId(e.target.value)}
                >
                  <option value="">Ảnh chung Product (variantId = null)</option>
                  {variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      Ảnh riêng biến thể: {v.sizeLabel} {v.color ? `- ${v.color}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-xs text-gray-600 block mb-1">Alt / Mô tả:</label>
                  <input
                    type="text"
                    placeholder="VD: Góc nghiêng mặt sau"
                    className="input input-bordered input-sm w-full bg-white"
                    value={newImageAlt}
                    onChange={(e) => setNewImageAlt(e.target.value)}
                  />
                </div>
                <div className="w-24">
                  <label className="text-xs text-gray-600 block mb-1">Thứ tự:</label>
                  <input
                    type="number"
                    min={0}
                    className="input input-bordered input-sm w-full bg-white"
                    value={newImageSortOrder}
                    onChange={(e) => setNewImageSortOrder(parseInt(e.target.value, 10) || 0)}
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={isUploadingGallery}
              onClick={handleAddGalleryImage}
              className="btn btn-sm btn-neutral"
            >
              {isUploadingGallery ? "Đang tải lên..." : "Tải lên & Lưu ảnh"}
            </button>
          </div>

          {filteredImages.length === 0 ? (
            <p className="text-xs text-gray-500 italic">Chưa có ảnh nào trong mục này.</p>
          ) : (
            <div className="space-y-2.5">
              {filteredImages.map((img) => {
                const isSaving = savingImageId === img.imageID;
                return (
                  <div
                    key={img.imageID}
                    className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-[#FAF9F6] p-3 rounded-xl border border-gray-200"
                  >
                    <Image
                      src={resolvePreviewSrc(img.image)}
                      alt={img.alt || "product image"}
                      width={64}
                      height={64}
                      className="w-16 h-16 object-contain rounded border bg-white flex-shrink-0"
                    />
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2 w-full">
                      <select
                        className="select select-bordered select-xs bg-white"
                        value={img.variantId || ""}
                        onChange={(e) => {
                          const val = e.target.value || null;
                          setOtherImages((prev) =>
                            prev.map((item) =>
                              item.imageID === img.imageID ? { ...item, variantId: val } : item
                            )
                          );
                        }}
                      >
                        <option value="">Ảnh chung (null)</option>
                        {variants.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.sizeLabel} {v.color ? `(${v.color})` : ""}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Alt text..."
                        className="input input-bordered input-xs bg-white"
                        value={img.alt || ""}
                        onChange={(e) => {
                          const val = e.target.value;
                          setOtherImages((prev) =>
                            prev.map((item) =>
                              item.imageID === img.imageID ? { ...item, alt: val } : item
                            )
                          );
                        }}
                      />
                      <input
                        type="number"
                        min={0}
                        className="input input-bordered input-xs w-24 bg-white"
                        value={img.sortOrder ?? 0}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10) || 0;
                          setOtherImages((prev) =>
                            prev.map((item) =>
                              item.imageID === img.imageID ? { ...item, sortOrder: val } : item
                            )
                          );
                        }}
                      />
                    </div>
                    <div className="flex gap-1.5 flex-shrink-0">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleUpdateImageMeta(img)}
                        className="btn btn-xs btn-info text-white"
                      >
                        Lưu
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleDeleteImage(img.imageID)}
                        className="btn btn-xs btn-error text-white"
                      >
                        Xóa
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AR & 3D Assets (.glb / .usdz) */}
        <AdminArModelFields
          arEnabled={Boolean(product?.arEnabled)}
          glbUrl={product?.glbUrl || ""}
          usdzUrl={product?.usdzUrl || ""}
          onChange={(next) =>
            setProduct((prev) => (prev ? { ...prev, ...next } : prev))
          }
        />

        {/* Nút lưu & xóa */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <button
            type="button"
            onClick={deleteProduct}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs sm:text-sm font-bold transition-colors"
          >
            <FaTrash />
            <span>Xóa sản phẩm</span>
          </button>

          <button
            type="button"
            disabled={isSavingProduct || isUploadingMain}
            onClick={updateProduct}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-[#1E2229] hover:bg-[#E06D53] text-white text-sm font-bold shadow-sm transition-colors disabled:opacity-50"
          >
            <FaFloppyDisk />
            <span>{isSavingProduct ? "Đang lưu..." : "Lưu thay đổi sản phẩm"}</span>
          </button>
        </div>
      </main>
    </div>
  );
};

export default DashboardProductDetails;
