const { getStorageService } = require("../services/storage");
const { AppError } = require("../utills/errorHandler");

async function uploadMainImage(req, res) {
  try {
    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const uploadedFile = req.files.uploadedFile;
    if (!uploadedFile || Array.isArray(uploadedFile)) {
      return res.status(400).json({ error: "Exactly one file in field 'uploadedFile' is required" });
    }

    const storage = getStorageService();
    const result = await storage.uploadFile(uploadedFile, {
      visibility: "public",
      folder: "products",
    });

    return res.status(200).json({
      message: "Upload ảnh thành công",
      url: result.url,
      key: result.key,
      storageDriver: result.storageDriver,
      visibility: result.visibility,
      mimeType: result.mimeType,
      size: result.size,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error uploading product image:", error);
    return res.status(500).json({ error: "Failed to upload product image" });
  }
}

module.exports = {
  uploadMainImage,
};
