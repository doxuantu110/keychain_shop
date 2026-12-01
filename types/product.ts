export interface CustomFontOption {
  id: string;
  name: string;
  enabled: boolean;
}

export interface ProductImage {
  imageID: string;
  productID: string;
  variantId?: string | null;
  image: string;
  alt?: string | null;
  sortOrder?: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  variantKey: string;
  sizeLabel: string;
  color?: string | null;
  material?: string | null;
  sku: string;
  price: number;
  stock: number;
  isStockAudited?: boolean;
  allowPreorder: boolean;
  isActive: boolean;
  images?: ProductImage[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductCategory {
  id?: string;
  name: string;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  mainImage: string;
  price: number; // Giá khởi điểm "Từ..."
  rating?: number;
  description: string;
  manufacturer?: string;
  inStock: number; // 1 nếu còn hàng/preorder, 0 nếu hết
  isCustomizable: boolean;
  maxCustomTextLength: number;
  allowCustomQr?: boolean;
  allowCustomImage?: boolean;
  customFontOptions?: CustomFontOption[] | null;
  estimatedDays?: number;
  isActive: boolean;

  // AR & 3D Assets
  arEnabled?: boolean;
  glbUrl?: string | null;
  usdzUrl?: string | null;

  // Social links
  shopeeUrl?: string | null;
  tiktokUrl?: string | null;

  category?: ProductCategory;
  categoryId?: string;
  merchantId?: string;
  variants?: ProductVariant[];
  images?: ProductImage[];
}
