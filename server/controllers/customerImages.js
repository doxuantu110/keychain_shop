const prisma = require("../utills/db");
const { getStorageService, parsePrivateCustomerImageKey } = require("../services/storage");
const { AppError } = require("../utills/errorHandler");

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

/**
 * POST /api/customer-images
 * Protected by requireInternalUser (authenticated NextAuth user forwarded server-to-server).
 * - Never trusts userId from req.body/query/params. Always uses req.authenticatedUser.id.
 * - Verifies Product exists, isActive === true, and allowCustomImage === true.
 * - Stores file in private storage (private/customer-custom/{userId}/{uuid}.{ext}).
 */
async function uploadCustomerImage(req, res) {
  try {
    const userId = req.authenticatedUser?.id;
    if (!userId) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const productId = req.body?.productId;
    if (!productId || typeof productId !== "string" || !productId.trim()) {
      return res.status(400).json({ error: "productId is required" });
    }

    const product = await prisma.product.findUnique({
      where: { id: productId.trim() },
      select: { id: true, title: true, isActive: true, allowCustomImage: true },
    });

    if (!product || !product.isActive) {
      return res.status(404).json({ error: "Product not found or inactive" });
    }

    if (product.allowCustomImage !== true) {
      return res.status(403).json({
        error: "Sản phẩm này không hỗ trợ tải ảnh tùy chỉnh cá nhân hóa",
      });
    }

    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const uploadedFile = req.files.uploadedFile;
    if (!uploadedFile || Array.isArray(uploadedFile)) {
      return res.status(400).json({ error: "Exactly one file in field 'uploadedFile' is required" });
    }

    const storage = getStorageService();
    const result = await storage.uploadFile(uploadedFile, {
      visibility: "private",
      folder: "customer-custom",
      userId,
    });

    const reference = `/api/customer-images?key=${encodeURIComponent(result.key)}`;

    return res.status(201).json({
      message: "Tải ảnh tùy chỉnh thành công",
      key: result.key,
      reference,
      storageDriver: result.storageDriver,
      visibility: result.visibility,
      mimeType: result.mimeType,
      size: result.size,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error uploading customer custom image:", error);
    return res.status(500).json({ error: "Failed to upload customer custom image" });
  }
}

/**
 * GET /api/customer-images/stream?key=...
 * Protected by requireInternalUser.
 * - Verifies storage key format.
 * - Strictly enforces ownership: req.authenticatedUser.id === ownerId OR req.isAdmin === true.
 * - Knowing the storage key does NOT grant access.
 */
async function streamCustomerImage(req, res) {
  try {
    const rawKey = req.query?.key || req.query?.reference;
    const parsed = parsePrivateCustomerImageKey(rawKey);

    if (!parsed) {
      return res.status(400).json({ error: "Invalid private image key" });
    }

    const isOwner = req.authenticatedUser?.id === parsed.ownerId;
    if (!isOwner && !req.isAdmin) {
      return res.status(403).json({
        error: "Forbidden: Bạn không có quyền truy cập ảnh tùy chỉnh này",
      });
    }

    const storage = getStorageService();
    const stream = await storage.getPrivateFileStream(parsed.key);

    res.setHeader("Content-Type", MIME_BY_EXT[parsed.extension] || "application/octet-stream");
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");

    stream.on("error", (streamErr) => {
      console.error("Private image stream error:", streamErr.message);
      if (!res.headersSent) {
        res.status(500).json({ error: "Error streaming private image" });
      } else {
        res.end();
      }
    });

    return stream.pipe(res);
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error streaming customer custom image:", error);
    return res.status(500).json({ error: "Failed to read customer custom image" });
  }
}

module.exports = {
  uploadCustomerImage,
  streamCustomerImage,
};
