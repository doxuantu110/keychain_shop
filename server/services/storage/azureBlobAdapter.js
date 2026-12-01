const crypto = require("crypto");
const { AppError } = require("../../utills/errorHandler");
const { validateImageFile } = require("../../utills/fileValidation");
const { isManagedStorageKey } = require("./localStorageAdapter");

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9_-]+$/;

function sanitizeSegment(value, fallback = "general") {
  if (!value || typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!SAFE_SEGMENT_REGEX.test(trimmed)) {
    throw new AppError("Invalid storage folder or user identifier", 400);
  }
  return trimmed;
}

function loadAzureSdk() {
  try {
    const storageBlob = require("@azure/storage-blob");
    const identity = require("@azure/identity");
    return {
      BlobServiceClient: storageBlob.BlobServiceClient,
      DefaultAzureCredential: identity.DefaultAzureCredential,
    };
  } catch (err) {
    throw new AppError(
      "Azure Storage dependencies (@azure/storage-blob, @azure/identity) are not installed in server/",
      500
    );
  }
}

class AzureBlobAdapter {
  constructor(options = {}) {
    this.accountName = (
      options.accountName ?? process.env.AZURE_STORAGE_ACCOUNT_NAME ?? ""
    ).trim();
    this.publicContainer = (
      options.publicContainer ?? process.env.AZURE_STORAGE_CONTAINER_PUBLIC ?? ""
    ).trim();
    this.privateContainer = (
      options.privateContainer ?? process.env.AZURE_STORAGE_CONTAINER_PRIVATE ?? ""
    ).trim();
    this.connectionString = (
      options.connectionString ?? process.env.AZURE_STORAGE_CONNECTION_STRING ?? ""
    ).trim();

    if (!this.publicContainer || !this.privateContainer) {
      throw new AppError(
        "Missing Azure container configuration (AZURE_STORAGE_CONTAINER_PUBLIC and AZURE_STORAGE_CONTAINER_PRIVATE are required)",
        500
      );
    }

    if (this.publicContainer === this.privateContainer) {
      throw new AppError(
        "AZURE_STORAGE_CONTAINER_PUBLIC and AZURE_STORAGE_CONTAINER_PRIVATE must be distinct containers",
        500
      );
    }

    if (options.blobServiceClient) {
      this.blobServiceClient = options.blobServiceClient;
      this.authMode = "injected";
      return;
    }

    if (!this.accountName && !this.connectionString) {
      throw new AppError(
        "Missing Azure Storage credentials configuration (AZURE_STORAGE_ACCOUNT_NAME for Managed Identity/DefaultAzureCredential or AZURE_STORAGE_CONNECTION_STRING)",
        500
      );
    }

    const { BlobServiceClient, DefaultAzureCredential } = loadAzureSdk();

    // Priority 1 & 2: Managed Identity / DefaultAzureCredential via accountName
    if (this.accountName && !options.preferConnectionString) {
      try {
        const credential = options.credential || new DefaultAzureCredential();
        const accountUrl = `https://${this.accountName}.blob.core.windows.net`;
        this.blobServiceClient = new BlobServiceClient(accountUrl, credential);
        this.authMode = "default_azure_credential";
        return;
      } catch (err) {
        if (!this.connectionString) {
          throw new AppError(
            `Failed to initialize Azure DefaultAzureCredential: ${err.message}`,
            500
          );
        }
      }
    }

    // Priority 3: Connection string from environment when explicitly provided
    if (this.connectionString) {
      try {
        this.blobServiceClient = BlobServiceClient.fromConnectionString(this.connectionString);
        this.authMode = "connection_string";
        return;
      } catch (err) {
        throw new AppError("Failed to initialize Azure BlobServiceClient from connection string", 500);
      }
    }

    throw new AppError("Unable to initialize Azure Blob Storage client", 500);
  }

  resolveContainerAndBlob(storageKey, expectedVisibility = null) {
    if (!isManagedStorageKey(storageKey)) {
      throw new AppError("Invalid or unmanaged storage key", 400);
    }

    const isPublic = storageKey.startsWith("public/");
    const visibility = isPublic ? "public" : "private";

    if (expectedVisibility && visibility !== expectedVisibility) {
      throw new AppError(
        `Storage key visibility mismatch: expected ${expectedVisibility}, got ${visibility}`,
        400
      );
    }

    const containerName = isPublic ? this.publicContainer : this.privateContainer;
    return {
      containerName,
      blobName: storageKey,
      visibility,
      isPublic,
    };
  }

  getBlockBlobClient(storageKey, expectedVisibility = null) {
    const { containerName, blobName, visibility, isPublic } = this.resolveContainerAndBlob(
      storageKey,
      expectedVisibility
    );
    const containerClient = this.blobServiceClient.getContainerClient(containerName);
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    return { blockBlobClient, containerName, blobName, visibility, isPublic };
  }

  async uploadFile(file, options = {}) {
    const validated = validateImageFile(file, {
      maxSizeBytes: options.maxSizeBytes,
    });

    const visibility = options.visibility === "private" ? "private" : "public";
    const fileUuid = crypto.randomUUID();
    const filename = `${fileUuid}${validated.extension}`;

    let storageKey;
    if (visibility === "public") {
      const folder = sanitizeSegment(options.folder || "products", "products");
      storageKey = `public/${folder}/${filename}`;
    } else {
      const folder = sanitizeSegment(options.folder || "customer-custom", "customer-custom");
      const ownerSegment = options.userId
        ? sanitizeSegment(String(options.userId), "anonymous")
        : "anonymous";
      storageKey = `private/${folder}/${ownerSegment}/${filename}`;
    }

    const { blockBlobClient } = this.getBlockBlobClient(storageKey, visibility);

    try {
      await blockBlobClient.uploadData(validated.buffer, {
        blobHTTPHeaders: {
          blobContentType: validated.mimeType,
        },
      });
    } catch (err) {
      throw new AppError(`Azure Blob upload failed: ${err.message}`, 502);
    }

    return {
      key: storageKey,
      url: visibility === "public" ? this.getPublicUrl(storageKey) : null,
      storageDriver: "azure",
      visibility,
      mimeType: validated.mimeType,
      size: validated.size,
    };
  }

  async deleteFile(storageKey) {
    const { blockBlobClient } = this.getBlockBlobClient(storageKey);

    try {
      const result = await blockBlobClient.deleteIfExists();
      if (!result || result.succeeded === false) {
        return {
          deleted: false,
          exists: false,
          key: storageKey,
          reason: "NOT_FOUND",
        };
      }
      return {
        deleted: true,
        exists: true,
        key: storageKey,
      };
    } catch (err) {
      throw new AppError(`Azure Blob delete failed: ${err.message}`, 502);
    }
  }

  getPublicUrl(storageKey) {
    const { blockBlobClient, containerName, blobName } = this.getBlockBlobClient(
      storageKey,
      "public"
    );

    if (this.accountName) {
      return `https://${this.accountName}.blob.core.windows.net/${containerName}/${blobName}`;
    }

    if (blockBlobClient && typeof blockBlobClient.url === "string" && blockBlobClient.url) {
      return blockBlobClient.url;
    }

    throw new AppError("Cannot resolve public URL without AZURE_STORAGE_ACCOUNT_NAME", 500);
  }

  async fileExists(storageKey) {
    const { blockBlobClient } = this.getBlockBlobClient(storageKey);
    try {
      return Boolean(await blockBlobClient.exists());
    } catch (err) {
      throw new AppError(`Azure Blob exists check failed: ${err.message}`, 502);
    }
  }

  async getPrivateFileStream(storageKey) {
    const { blockBlobClient } = this.getBlockBlobClient(storageKey, "private");

    let exists = false;
    try {
      exists = Boolean(await blockBlobClient.exists());
    } catch (err) {
      throw new AppError(`Azure Blob private lookup failed: ${err.message}`, 502);
    }

    if (!exists) {
      throw new AppError("Private file not found", 404);
    }

    try {
      const downloadResponse = await blockBlobClient.download(0);
      if (!downloadResponse || !downloadResponse.readableStreamBody) {
        throw new AppError("Azure Blob returned an empty stream", 502);
      }
      return downloadResponse.readableStreamBody;
    } catch (err) {
      if (err instanceof AppError) throw err;
      throw new AppError(`Azure Blob download failed: ${err.message}`, 502);
    }
  }
}

module.exports = {
  AzureBlobAdapter,
};
