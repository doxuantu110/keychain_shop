const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { checkIsAdmin } = require("../middleware/auth");
const { AppError } = require("../utills/errorHandler");
const { validateModelAssetFile } = require("../utills/modelFileValidation");

async function uploadModelAsset(req, res) {
  try {
    const isAdmin = await checkIsAdmin(req);
    if (!isAdmin) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const uploadedFile = req.files.uploadedFile;
    if (!uploadedFile || Array.isArray(uploadedFile)) {
      return res.status(400).json({ error: "Exactly one file in field 'uploadedFile' is required" });
    }

    const validated = validateModelAssetFile(uploadedFile);
    const filename = `${crypto.randomUUID()}${validated.extension}`;
    const storageProvider = (process.env.STORAGE_PROVIDER || "local").trim().toLowerCase();

    if (storageProvider === "azure") {
      const { BlobServiceClient } = require("@azure/storage-blob");
      const { DefaultAzureCredential } = require("@azure/identity");
      const publicContainer = (process.env.AZURE_STORAGE_CONTAINER_PUBLIC || "").trim();
      const accountName = (process.env.AZURE_STORAGE_ACCOUNT_NAME || "").trim();
      const connectionString = (process.env.AZURE_STORAGE_CONNECTION_STRING || "").trim();

      if (!publicContainer || (!accountName && !connectionString)) {
        throw new AppError("Azure Blob Storage is not configured for 3D models", 500);
      }

      const client = connectionString
        ? BlobServiceClient.fromConnectionString(connectionString)
        : new BlobServiceClient(
            `https://${accountName}.blob.core.windows.net`,
            new DefaultAzureCredential()
          );

      const containerClient = client.getContainerClient(publicContainer);
      const blobKey = `public/models/${filename}`;
      const blockBlobClient = containerClient.getBlockBlobClient(blobKey);
      await blockBlobClient.uploadData(validated.buffer, {
        blobHTTPHeaders: {
          blobContentType: validated.mimeType,
          blobCacheControl: "public, max-age=31536000, immutable",
        },
      });

      return res.status(200).json({
        message: `Upload ${validated.extension} thành công`,
        format: validated.format,
        url: blockBlobClient.url,
        key: blobKey,
        mimeType: validated.mimeType,
        size: validated.buffer.length,
      });
    }

    // Local storage: save directly under public/models/ so Next.js serves /models/<filename>
    const projectRoot = path.resolve(__dirname, "../..");
    const modelsDir = path.join(projectRoot, "public", "models");
    await fs.promises.mkdir(modelsDir, { recursive: true });
    const destPath = path.join(modelsDir, filename);
    await fs.promises.writeFile(destPath, validated.buffer);

    return res.status(200).json({
      message: `Upload ${validated.extension} thành công`,
      format: validated.format,
      url: `/models/${filename}`,
      key: `models/${filename}`,
      mimeType: validated.mimeType,
      size: validated.buffer.length,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return res.status(error.statusCode).json({ error: error.message });
    }
    console.error("Error uploading 3D model asset:", error);
    return res.status(500).json({ error: "Failed to upload 3D model asset" });
  }
}

module.exports = {
  uploadModelAsset,
};
