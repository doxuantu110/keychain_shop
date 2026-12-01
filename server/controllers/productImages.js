const prisma = require("../utills/db");
const { getStorageService, extractManagedPublicKey } = require("../services/storage");

const IMAGE_ORDER_BY = [
  { sortOrder: "asc" },
  { imageID: "asc" },
];

async function cleanupUnreferencedManagedFile(imageRef) {
  const managedKey = extractManagedPublicKey(imageRef);
  if (!managedKey) {
    return { cleaned: false, reason: "LEGACY_OR_UNMANAGED" };
  }

  const [imageRefCount, productMainRefCount] = await Promise.all([
    prisma.image.count({
      where: {
        OR: [{ image: imageRef }, { image: managedKey }],
      },
    }),
    prisma.product.count({
      where: {
        OR: [{ mainImage: imageRef }, { mainImage: managedKey }],
      },
    }),
  ]);

  if (imageRefCount > 0 || productMainRefCount > 0) {
    return {
      cleaned: false,
      reason: "STILL_REFERENCED",
      refs: imageRefCount + productMainRefCount,
    };
  }

  try {
    const storage = getStorageService();
    const result = await storage.deleteFile(managedKey);
    return { cleaned: Boolean(result.deleted), key: managedKey, result };
  } catch (err) {
    console.warn(`[productImages] Cleanup deferred for "${managedKey}":`, err.message);
    return { cleaned: false, reason: "CLEANUP_FAILED", key: managedKey };
  }
}

async function validateVariantOwnership(variantId, productID) {
  if (variantId === undefined) return undefined;
  if (variantId === null || variantId === "") return null;

  if (typeof variantId !== "string") {
    const err = new Error("variantId must be a valid string or null");
    err.statusCode = 400;
    throw err;
  }

  const variant = await prisma.productVariant.findUnique({
    where: { id: variantId.trim() },
    select: { id: true, productId: true },
  });

  if (!variant) {
    const err = new Error("ProductVariant not found");
    err.statusCode = 404;
    throw err;
  }

  if (variant.productId !== productID) {
    const err = new Error("Variant does not belong to the specified product");
    err.statusCode = 400;
    throw err;
  }

  return variant.id;
}

function parseSortOrder(sortOrder) {
  if (sortOrder === undefined || sortOrder === null || sortOrder === "") {
    return undefined;
  }
  const parsed = typeof sortOrder === "number" ? sortOrder : Number(sortOrder);
  if (!Number.isInteger(parsed) || parsed < 0) {
    const err = new Error("sortOrder must be a non-negative integer");
    err.statusCode = 400;
    throw err;
  }
  return parsed;
}

function parseAlt(alt) {
  if (alt === undefined) return undefined;
  if (alt === null || alt === "") return null;
  if (typeof alt !== "string") {
    const err = new Error("alt must be a string or null");
    err.statusCode = 400;
    throw err;
  }
  return alt.trim().slice(0, 255);
}

async function getSingleProductImages(request, response) {
  try {
    const { id } = request.params;
    if (!id) {
      return response.status(400).json({ error: "Product ID is required" });
    }

    const images = await prisma.image.findMany({
      where: { productID: String(id) },
      orderBy: IMAGE_ORDER_BY,
    });

    return response.status(200).json(images);
  } catch (error) {
    console.error("Error fetching product images:", error);
    return response.status(500).json({ error: "Error fetching product images" });
  }
}

async function createImage(request, response) {
  try {
    const { productID, image, variantId, alt, sortOrder } = request.body || {};

    if (!productID || typeof productID !== "string" || !productID.trim()) {
      return response.status(400).json({ error: "productID is required" });
    }
    if (!image || typeof image !== "string" || !image.trim()) {
      return response.status(400).json({ error: "image URL/path is required" });
    }

    const cleanProductId = productID.trim();
    const product = await prisma.product.findUnique({
      where: { id: cleanProductId },
      select: { id: true },
    });

    if (!product) {
      return response.status(404).json({ error: "Product not found" });
    }

    const resolvedVariantId = await validateVariantOwnership(variantId, cleanProductId);
    const parsedSortOrder = parseSortOrder(sortOrder);
    const parsedAlt = parseAlt(alt);

    const createdImage = await prisma.image.create({
      data: {
        productID: cleanProductId,
        image: image.trim(),
        variantId: resolvedVariantId ?? null,
        alt: parsedAlt ?? null,
        sortOrder: parsedSortOrder ?? 0,
      },
    });

    return response.status(201).json(createdImage);
  } catch (error) {
    if (error.statusCode) {
      return response.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error creating image:", error);
    return response.status(500).json({ error: "Error creating image" });
  }
}

async function updateImage(request, response) {
  try {
    const { id } = request.params; // imageID
    const { productID, image, variantId, alt, sortOrder } = request.body || {};

    if (!id || typeof id !== "string") {
      return response.status(400).json({ error: "imageID is required" });
    }

    const existingImage = await prisma.image.findUnique({
      where: { imageID: id },
    });

    if (!existingImage) {
      return response.status(404).json({ error: "Image not found for the provided imageID" });
    }

    if (productID !== undefined && productID !== existingImage.productID) {
      return response.status(400).json({ error: "Cannot reassign image to a different product" });
    }

    const updateData = {};
    if (image !== undefined) {
      if (typeof image !== "string" || !image.trim()) {
        return response.status(400).json({ error: "image must be a non-empty string" });
      }
      updateData.image = image.trim();
    }

    if (variantId !== undefined) {
      updateData.variantId = await validateVariantOwnership(variantId, existingImage.productID);
    }

    const parsedAlt = parseAlt(alt);
    if (parsedAlt !== undefined) {
      updateData.alt = parsedAlt;
    }

    const parsedSortOrder = parseSortOrder(sortOrder);
    if (parsedSortOrder !== undefined) {
      updateData.sortOrder = parsedSortOrder;
    }

    const updatedImage = await prisma.image.update({
      where: { imageID: existingImage.imageID },
      data: updateData,
    });

    if (updateData.image && updateData.image !== existingImage.image) {
      await cleanupUnreferencedManagedFile(existingImage.image);
    }

    return response.status(200).json(updatedImage);
  } catch (error) {
    if (error.statusCode) {
      return response.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error updating image:", error);
    return response.status(500).json({ error: "Error updating image" });
  }
}

async function deleteImage(request, response) {
  try {
    const { id } = request.params; // imageID
    if (!id || typeof id !== "string") {
      return response.status(400).json({ error: "imageID is required" });
    }

    const existingImage = await prisma.image.findUnique({
      where: { imageID: id },
    });

    if (!existingImage) {
      return response.status(404).json({ error: "Image not found for the provided imageID" });
    }

    await prisma.image.delete({
      where: { imageID: existingImage.imageID },
    });

    await cleanupUnreferencedManagedFile(existingImage.image);

    return response.status(204).send();
  } catch (error) {
    console.error("Error deleting image:", error);
    return response.status(500).json({ error: "Error deleting image" });
  }
}

module.exports = {
  getSingleProductImages,
  createImage,
  updateImage,
  deleteImage,
};
