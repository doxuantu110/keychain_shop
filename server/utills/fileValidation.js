const path = require("path");
const { AppError } = require("./errorHandler");

const DEFAULT_MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_IMAGE_SPECS = {
  jpeg: {
    mimeType: "image/jpeg",
    extensions: [".jpg", ".jpeg"],
    defaultExtension: ".jpg",
  },
  png: {
    mimeType: "image/png",
    extensions: [".png"],
    defaultExtension: ".png",
  },
  webp: {
    mimeType: "image/webp",
    extensions: [".webp"],
    defaultExtension: ".webp",
  },
};

/**
 * Detect actual image format strictly from file signature (magic bytes).
 * Never trusts client-provided Content-Type or filename extension.
 */
function detectImageFormatFromBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 4) {
    return null;
  }

  // Reject text-based / SVG / HTML / XML payloads explicitly
  const headText = buffer.subarray(0, Math.min(256, buffer.length)).toString("utf8").trimStart().toLowerCase();
  if (
    headText.startsWith("<svg") ||
    headText.startsWith("<?xml") ||
    headText.startsWith("<!doctype html") ||
    headText.startsWith("<html") ||
    headText.startsWith("<script")
  ) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: "RIFF" at 0..3 and "WEBP" at 8..11
  if (
    buffer.length >= 12 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp";
  }

  return null;
}

function assertSafeOriginalFilename(filename) {
  if (!filename || typeof filename !== "string") {
    throw new AppError("Filename is required", 400);
  }
  if (filename.includes("\0")) {
    throw new AppError("Invalid filename (null byte detected)", 400);
  }
  if (filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    throw new AppError("Invalid filename (path traversal detected)", 400);
  }
}

/**
 * Validate an uploaded image file (supports express-fileupload shape or { buffer, data, mimetype, name, size }).
 */
function validateImageFile(file, options = {}) {
  const maxSizeBytes =
    typeof options.maxSizeBytes === "number" && options.maxSizeBytes > 0
      ? options.maxSizeBytes
      : DEFAULT_MAX_FILE_SIZE_BYTES;

  if (!file || typeof file !== "object") {
    throw new AppError("No image file provided", 400);
  }

  const buffer = Buffer.isBuffer(file.data)
    ? file.data
    : Buffer.isBuffer(file.buffer)
      ? file.buffer
      : null;

  if (!buffer || buffer.length === 0) {
    throw new AppError("Uploaded file is empty", 400);
  }

  if (buffer.length > maxSizeBytes) {
    throw new AppError(
      `File size exceeds maximum limit of ${Math.round(maxSizeBytes / (1024 * 1024))} MB`,
      413
    );
  }

  const originalName = file.name || file.originalname || "";
  assertSafeOriginalFilename(originalName);

  const ext = path.extname(originalName).toLowerCase();
  if (!ext) {
    throw new AppError("File must have a valid image extension (.jpg, .jpeg, .png, .webp)", 400);
  }

  const detectedFormat = detectImageFormatFromBytes(buffer);
  if (!detectedFormat) {
    throw new AppError("Unsupported or invalid image file signature (only JPEG, PNG, WebP allowed)", 400);
  }

  const spec = ALLOWED_IMAGE_SPECS[detectedFormat];

  if (!spec.extensions.includes(ext)) {
    throw new AppError(
      `File extension "${ext}" does not match actual image content (${detectedFormat.toUpperCase()})`,
      400
    );
  }

  const declaredMime = (file.mimetype || "").toLowerCase().split(";")[0].trim();
  if (declaredMime && declaredMime !== spec.mimeType) {
    throw new AppError(
      `Declared MIME type "${declaredMime}" does not match actual image content (${spec.mimeType})`,
      400
    );
  }

  return {
    format: detectedFormat,
    extension: ext === ".jpeg" ? ".jpg" : ext,
    mimeType: spec.mimeType,
    size: buffer.length,
    buffer,
  };
}

module.exports = {
  DEFAULT_MAX_FILE_SIZE_BYTES,
  ALLOWED_IMAGE_SPECS,
  detectImageFormatFromBytes,
  assertSafeOriginalFilename,
  validateImageFile,
};
