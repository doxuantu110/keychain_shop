const { AppError } = require("../../utills/errorHandler");
const { LocalStorageAdapter, isManagedStorageKey } = require("./localStorageAdapter");
const { AzureBlobAdapter } = require("./azureBlobAdapter");

const SUPPORTED_PROVIDERS = ["local", "azure"];

function isLegacyImageReference(imageRef) {
  if (!imageRef || typeof imageRef !== "string") return false;
  const trimmed = imageRef.trim();
  if (!trimmed) return false;
  if (isManagedStorageKey(trimmed)) return false;
  return (
    trimmed.startsWith("/images/") ||
    trimmed.startsWith("images/") ||
    !trimmed.includes("/")
  );
}

/**
 * Extract a managed public storage key ("public/...") from a stored Image.image value.
 * Returns null for legacy URLs/filenames or unmanaged external URLs so legacy files are never deleted.
 */
function extractManagedPublicKey(imageRef, localStoragePath = process.env.LOCAL_STORAGE_PATH || "uploads") {
  if (!imageRef || typeof imageRef !== "string") return null;
  const trimmed = imageRef.trim();
  if (!trimmed) return null;

  if (isManagedStorageKey(trimmed) && trimmed.startsWith("public/")) {
    return trimmed;
  }

  const cleanLocalDir = String(localStoragePath).replace(/^\/+|\/+$/g, "") || "uploads";
  const localPrefix = `/${cleanLocalDir}/`;
  if (trimmed.startsWith(localPrefix)) {
    const candidate = `public/${trimmed.slice(localPrefix.length)}`;
    return isManagedStorageKey(candidate) ? candidate : null;
  }

  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      const marker = "/public/";
      const idx = parsed.pathname.indexOf(marker);
      if (idx !== -1) {
        const candidate = parsed.pathname.slice(idx + 1); // starts with "public/..."
        return isManagedStorageKey(candidate) ? candidate : null;
      }
    } catch {
      return null;
    }
  }

  return null;
}

const PRIVATE_CUSTOMER_KEY_REGEX =
  /^private\/customer-custom\/([a-zA-Z0-9_-]+)\/[0-9a-fA-F-]+\.(jpg|jpeg|png|webp)$/;

/**
 * Parse and validate a private customer custom image key or reference URL.
 * Supports either raw key "private/customer-custom/{ownerId}/{uuid}.{ext}"
 * or proxy reference "/api/customer-images?key=...".
 */
function parsePrivateCustomerImageKey(refOrKey) {
  if (!refOrKey || typeof refOrKey !== "string") return null;
  let candidate = refOrKey.trim();
  if (!candidate) return null;

  if (candidate.startsWith("/api/customer-images")) {
    try {
      const url = new URL(candidate, "http://localhost");
      const keyParam = url.searchParams.get("key");
      if (!keyParam) return null;
      candidate = keyParam.trim();
    } catch {
      return null;
    }
  }

  if (!isManagedStorageKey(candidate)) return null;
  const match = PRIVATE_CUSTOMER_KEY_REGEX.exec(candidate);
  if (!match) return null;

  return {
    key: candidate,
    ownerId: match[1],
    extension: `.${match[2].toLowerCase()}`,
    reference: `/api/customer-images?key=${encodeURIComponent(candidate)}`,
  };
}

class StorageService {
  constructor(adapter, providerName) {
    if (!adapter) {
      throw new AppError("Storage adapter instance is required", 500);
    }
    this.adapter = adapter;
    this.provider = providerName;
  }

  async uploadFile(file, options = {}) {
    return this.adapter.uploadFile(file, options);
  }

  async deleteFile(storageKey, options = {}) {
    return this.adapter.deleteFile(storageKey, options);
  }

  getPublicUrl(storageKey) {
    return this.adapter.getPublicUrl(storageKey);
  }

  async getPrivateFileStream(storageKey, options = {}) {
    return this.adapter.getPrivateFileStream(storageKey, options);
  }

  async fileExists(storageKey, options = {}) {
    return this.adapter.fileExists(storageKey, options);
  }
}

function createStorageService(options = {}) {
  const rawProvider =
    options.provider !== undefined
      ? options.provider
      : process.env.STORAGE_PROVIDER;

  const provider =
    rawProvider === undefined || rawProvider === null || String(rawProvider).trim() === ""
      ? "local"
      : String(rawProvider).trim().toLowerCase();

  if (!SUPPORTED_PROVIDERS.includes(provider)) {
    throw new AppError(`Unsupported STORAGE_PROVIDER: "${provider}"`, 500);
  }

  if (provider === "azure") {
    const adapter = options.adapter || new AzureBlobAdapter(options);
    return new StorageService(adapter, provider);
  }

  const adapter = options.adapter || new LocalStorageAdapter(options);
  return new StorageService(adapter, provider);
}

module.exports = {
  StorageService,
  createStorageService,
  isManagedStorageKey,
  isLegacyImageReference,
  extractManagedPublicKey,
  parsePrivateCustomerImageKey,
  SUPPORTED_PROVIDERS,
};
