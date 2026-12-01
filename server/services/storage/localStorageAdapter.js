const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { AppError } = require("../../utills/errorHandler");
const { validateImageFile } = require("../../utills/fileValidation");

const MANAGED_KEY_REGEX = /^(public|private)\/[a-zA-Z0-9/_-]+\.(jpg|jpeg|png|webp)$/;
const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9_-]+$/;

function isManagedStorageKey(key) {
  if (!key || typeof key !== "string") return false;
  if (key.includes("..") || key.includes("\\") || key.includes("\0")) return false;
  if (key.startsWith("/") || path.isAbsolute(key)) return false;
  return MANAGED_KEY_REGEX.test(key);
}

function sanitizeSegment(value, fallback = "general") {
  if (!value || typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (!SAFE_SEGMENT_REGEX.test(trimmed)) {
    throw new AppError("Invalid storage folder or user identifier", 400);
  }
  return trimmed;
}

class LocalStorageAdapter {
  constructor(options = {}) {
    const projectRoot = options.projectRoot || path.resolve(__dirname, "../../..");
    const localStoragePath = options.localStoragePath || process.env.LOCAL_STORAGE_PATH || "uploads";

    if (path.isAbsolute(localStoragePath) && !options.allowAbsoluteBase) {
      throw new AppError("LOCAL_STORAGE_PATH must be a relative directory name", 500);
    }

    this.localStoragePath = localStoragePath.replace(/^[/\\]+|[/\\]+$/g, "") || "uploads";
    this.publicRoot = options.publicRoot || path.resolve(projectRoot, "public", this.localStoragePath);
    this.privateRoot = options.privateRoot || path.resolve(projectRoot, this.localStoragePath);
  }

  resolveManagedPath(storageKey) {
    if (!isManagedStorageKey(storageKey)) {
      throw new AppError("Invalid or unmanaged storage key", 400);
    }

    const isPublic = storageKey.startsWith("public/");
    const targetRoot = isPublic ? this.publicRoot : this.privateRoot;
    const relativeWithinRoot = isPublic
      ? storageKey.slice("public/".length)
      : storageKey; // keeps "private/..." inside privateRoot

    const resolvedPath = path.resolve(targetRoot, relativeWithinRoot);
    const rootWithSep = targetRoot.endsWith(path.sep) ? targetRoot : targetRoot + path.sep;

    if (!resolvedPath.startsWith(rootWithSep)) {
      throw new AppError("Access denied: path traversal attempt", 400);
    }

    return { resolvedPath, targetRoot, isPublic };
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
      const ownerSegment = options.userId ? sanitizeSegment(String(options.userId), "anonymous") : "anonymous";
      storageKey = `private/${folder}/${ownerSegment}/${filename}`;
    }

    const { resolvedPath } = this.resolveManagedPath(storageKey);
    await fs.promises.mkdir(path.dirname(resolvedPath), { recursive: true });

    // Exclusive create ('wx') guarantees we never overwrite an existing file
    await fs.promises.writeFile(resolvedPath, validated.buffer, { flag: "wx" });

    return {
      key: storageKey,
      url: visibility === "public" ? this.getPublicUrl(storageKey) : null,
      storageDriver: "local",
      visibility,
      mimeType: validated.mimeType,
      size: validated.size,
    };
  }

  async deleteFile(storageKey) {
    const { resolvedPath } = this.resolveManagedPath(storageKey);

    try {
      await fs.promises.access(resolvedPath, fs.constants.F_OK);
    } catch {
      return {
        deleted: false,
        exists: false,
        key: storageKey,
        reason: "NOT_FOUND",
      };
    }

    await fs.promises.unlink(resolvedPath);
    return {
      deleted: true,
      exists: true,
      key: storageKey,
    };
  }

  getPublicUrl(storageKey) {
    if (!isManagedStorageKey(storageKey) || !storageKey.startsWith("public/")) {
      throw new AppError("Public URL is only available for managed public storage keys", 400);
    }
    const subPath = storageKey.slice("public/".length);
    return `/${this.localStoragePath}/${subPath}`.replace(/\/+/g, "/");
  }

  async fileExists(storageKey) {
    const { resolvedPath } = this.resolveManagedPath(storageKey);
    try {
      await fs.promises.access(resolvedPath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  async getPrivateFileStream(storageKey) {
    if (!isManagedStorageKey(storageKey) || !storageKey.startsWith("private/")) {
      throw new AppError("Private stream is only available for managed private storage keys", 400);
    }
    const { resolvedPath } = this.resolveManagedPath(storageKey);
    const exists = await this.fileExists(storageKey);
    if (!exists) {
      throw new AppError("Private file not found", 404);
    }
    return fs.createReadStream(resolvedPath);
  }
}

module.exports = {
  LocalStorageAdapter,
  isManagedStorageKey,
};
