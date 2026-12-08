const prisma = require("../utills/db");
const { asyncHandler, AppError } = require("../utills/errorHandler");
const { checkIsAdmin } = require("../middleware/auth");

function normalizeKeyPart(val, fallback = "none") {
  if (!val || typeof val !== "string") return fallback;
  const cleaned = val
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || fallback;
}

async function syncProductPriceAndStock(productId) {
  const activeVariants = await prisma.productVariant.findMany({
    where: { productId, isActive: true },
    select: { price: true, stock: true, allowPreorder: true },
  });
  if (activeVariants.length === 0) return;

  const minPrice = Math.min(...activeVariants.map((v) => v.price));
  const hasStock = activeVariants.some((v) => v.stock > 0 || v.allowPreorder);

  await prisma.product.update({
    where: { id: productId },
    data: {
      price: minPrice,
      inStock: hasStock ? 1 : 0,
    },
  });
}

/**
 * GET /api/variants/product/:productId
 * Lấy danh sách các biến thể đang hoạt động của sản phẩm
 */
const getVariantsByProductId = asyncHandler(async (request, response) => {
  const { productId } = request.params;

  if (!productId) {
    throw new AppError("Product ID is required", 400);
  }

  // Kiểm tra sản phẩm có tồn tại và đang hoạt động không
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true, title: true, isActive: true }
  });

  if (!product || !product.isActive) {
    throw new AppError("Product not found or inactive", 404);
  }

  const variants = await prisma.productVariant.findMany({
    where: {
      productId: productId,
      isActive: true,
    },
    orderBy: {
      price: "asc",
    },
  });

  return response.status(200).json(variants);
});

/**
 * GET /api/variants/:id
 * Lấy chi tiết một biến thể theo ID
 */
const getVariantById = asyncHandler(async (request, response) => {
  const { id } = request.params;

  if (!id) {
    throw new AppError("Variant ID is required", 400);
  }

  const variant = await prisma.productVariant.findUnique({
    where: { id },
    include: {
      product: {
        select: {
          id: true,
          title: true,
          slug: true,
          mainImage: true,
          isActive: true,
          isCustomizable: true,
          maxCustomTextLength: true,
          arEnabled: true,
          glbUrl: true,
          usdzUrl: true,
        },
      },
    },
  });

  if (!variant || !variant.isActive || (variant.product && !variant.product.isActive)) {
    throw new AppError("Variant not found", 404);
  }

  return response.status(200).json(variant);
});

/**
 * POST /api/variants/check-stock
 * Kiểm tra tồn kho và tính khả dụng của một hoặc nhiều biến thể
 * Body hỗ trợ:
 * - { variantId: string, quantity: number }
 * - { items: [{ variantId: string, quantity: number }] }
 */
const checkVariantStock = asyncHandler(async (request, response) => {
  const { variantId, quantity, items } = request.body;

  let queryItems = [];

  if (Array.isArray(items) && items.length > 0) {
    queryItems = items;
  } else if (variantId) {
    queryItems = [{ variantId, quantity: quantity || 1 }];
  } else {
    throw new AppError("variantId or items array is required", 400);
  }

  const results = [];
  let allAvailable = true;

  for (const item of queryItems) {
    const vId = item.variantId;
    const qty = parseInt(item.quantity, 10) || 1;

    if (!vId) {
      results.push({
        variantId: null,
        available: false,
        reason: "Missing variantId"
      });
      allAvailable = false;
      continue;
    }

    const variant = await prisma.productVariant.findUnique({
      where: { id: vId },
      include: {
        product: {
          select: { id: true, title: true, isActive: true }
        }
      }
    });

    if (!variant || !variant.isActive || !variant.product?.isActive) {
      results.push({
        variantId: vId,
        available: false,
        reason: "Variant not found or inactive"
      });
      allAvailable = false;
      continue;
    }

    const isAvailable = variant.allowPreorder || variant.stock >= qty;
    if (!isAvailable) {
      allAvailable = false;
    }

    results.push({
      variantId: variant.id,
      productId: variant.productId,
      productTitle: variant.product.title,
      sizeLabel: variant.sizeLabel,
      price: variant.price,
      stock: variant.stock,
      allowPreorder: variant.allowPreorder,
      requestedQuantity: qty,
      available: isAvailable,
      reason: isAvailable ? "In stock" : `Only ${variant.stock} available in stock`
    });
  }

  return response.status(200).json({
    available: allAvailable,
    items: results
  });
});

/**
 * POST /api/variants (Admin)
 * Tạo mới một biến thể sản phẩm (Loại/Mẫu + Kích thước + Giá + Tồn kho)
 */
const createVariant = asyncHandler(async (request, response) => {
  const isAdmin = await checkIsAdmin(request);
  if (!isAdmin) {
    throw new AppError("Unauthorized", 401);
  }

  const {
    productId,
    sizeLabel,
    color,
    material,
    sku,
    price,
    stock,
    allowPreorder,
  } = request.body || {};

  if (!productId || !sizeLabel || typeof sizeLabel !== "string" || !sizeLabel.trim()) {
    throw new AppError("productId và sizeLabel là bắt buộc", 400);
  }

  const parsedPrice = parseInt(price, 10);
  if (isNaN(parsedPrice) || parsedPrice < 0) {
    throw new AppError("Giá bán biến thể không hợp lệ", 400);
  }

  const parsedStock = stock !== undefined ? parseInt(stock, 10) || 0 : 0;
  const cleanSize = sizeLabel.trim();
  const cleanColor = typeof color === "string" && color.trim() ? color.trim() : null;
  const cleanMaterial = typeof material === "string" && material.trim() ? material.trim() : null;

  const variantKey = `size:${normalizeKeyPart(cleanSize)}|color:${normalizeKeyPart(cleanColor)}|mat:${normalizeKeyPart(cleanMaterial)}`;
  const generatedSku =
    typeof sku === "string" && sku.trim()
      ? sku.trim()
      : `C3D-${normalizeKeyPart(cleanColor, "STD").toUpperCase().slice(0, 6)}-${normalizeKeyPart(cleanSize, "SZ").toUpperCase()}-${Date.now().toString(36).toUpperCase().slice(-4)}`;

  const created = await prisma.productVariant.create({
    data: {
      productId,
      variantKey,
      sizeLabel: cleanSize,
      color: cleanColor,
      material: cleanMaterial,
      sku: generatedSku,
      price: parsedPrice,
      stock: parsedStock,
      allowPreorder: Boolean(allowPreorder),
      isActive: true,
    },
  });

  await syncProductPriceAndStock(productId);
  return response.status(201).json(created);
});

/**
 * PUT /api/variants/:id (Admin)
 * Cập nhật thông tin biến thể (kích thước, loại/màu, chất liệu, SKU, giá, tồn kho, đặt trước)
 */
const updateVariant = asyncHandler(async (request, response) => {
  const isAdmin = await checkIsAdmin(request);
  if (!isAdmin) {
    throw new AppError("Unauthorized", 401);
  }

  const { id } = request.params;
  if (!id) {
    throw new AppError("Variant ID is required", 400);
  }

  const existing = await prisma.productVariant.findUnique({
    where: { id },
  });
  if (!existing) {
    throw new AppError("Variant not found", 404);
  }

  const { sizeLabel, color, material, sku, price, stock, allowPreorder, isActive } =
    request.body || {};

  const nextSize =
    sizeLabel !== undefined ? String(sizeLabel).trim() : existing.sizeLabel;
  if (!nextSize) {
    throw new AppError("Kích thước không được để trống", 400);
  }

  const nextColor =
    color !== undefined
      ? typeof color === "string" && color.trim()
        ? color.trim()
        : null
      : existing.color;

  const nextMaterial =
    material !== undefined
      ? typeof material === "string" && material.trim()
        ? material.trim()
        : null
      : existing.material;

  const nextPrice = price !== undefined ? parseInt(price, 10) : existing.price;
  if (isNaN(nextPrice) || nextPrice < 0) {
    throw new AppError("Giá bán biến thể không hợp lệ", 400);
  }

  const nextStock = stock !== undefined ? parseInt(stock, 10) || 0 : existing.stock;
  const nextSku =
    sku !== undefined && typeof sku === "string" && sku.trim()
      ? sku.trim()
      : existing.sku;

  const variantKey = `size:${normalizeKeyPart(nextSize)}|color:${normalizeKeyPart(nextColor)}|mat:${normalizeKeyPart(nextMaterial)}`;

  const updated = await prisma.productVariant.update({
    where: { id },
    data: {
      variantKey,
      sizeLabel: nextSize,
      color: nextColor,
      material: nextMaterial,
      sku: nextSku,
      price: nextPrice,
      stock: nextStock,
      allowPreorder:
        allowPreorder !== undefined ? Boolean(allowPreorder) : existing.allowPreorder,
      isActive: isActive !== undefined ? Boolean(isActive) : existing.isActive,
    },
  });

  await syncProductPriceAndStock(existing.productId);
  return response.status(200).json(updated);
});

/**
 * DELETE /api/variants/:id (Admin)
 */
const deleteVariant = asyncHandler(async (request, response) => {
  const isAdmin = await checkIsAdmin(request);
  if (!isAdmin) {
    throw new AppError("Unauthorized", 401);
  }

  const { id } = request.params;
  if (!id) {
    throw new AppError("Variant ID is required", 400);
  }

  const existing = await prisma.productVariant.findUnique({
    where: { id },
    select: { id: true, productId: true },
  });

  if (!existing) {
    throw new AppError("Variant not found", 404);
  }

  const orderCount = await prisma.customer_order_product.count({
    where: { variantId: id },
  });

  if (orderCount > 0) {
    await prisma.productVariant.update({
      where: { id },
      data: { isActive: false },
    });
  } else {
    await prisma.productVariant.delete({ where: { id } });
  }

  await syncProductPriceAndStock(existing.productId);
  return response.status(204).send();
});

module.exports = {
  getVariantsByProductId,
  getVariantById,
  checkVariantStock,
  createVariant,
  updateVariant,
  deleteVariant,
};

