const path = require("path");
const { AppError } = require("./errorHandler");

const MAX_MODEL_FILE_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

function assertSafeFilename(filename) {
  if (!filename || typeof filename !== "string") {
    throw new AppError("Filename is required", 400);
  }
  if (filename.includes("\0") || filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
    throw new AppError("Invalid filename", 400);
  }
}

/**
 * Validate .glb (binary glTF) or .usdz (ZIP-based USDZ) by magic bytes & extension.
 */
function validateModelAssetFile(file) {
  if (!file || typeof file !== "object") {
    throw new AppError("No 3D model file provided", 400);
  }

  const buffer = Buffer.isBuffer(file.data)
    ? file.data
    : Buffer.isBuffer(file.buffer)
      ? file.buffer
      : null;

  if (!buffer || buffer.length < 4) {
    throw new AppError("Uploaded 3D model file is empty or invalid", 400);
  }

  if (buffer.length > MAX_MODEL_FILE_SIZE_BYTES) {
    throw new AppError("3D model file exceeds maximum limit of 20 MB", 400);
  }

  const originalName = file.name || file.originalname || "";
  assertSafeFilename(originalName);
  const ext = path.extname(originalName).toLowerCase();

  // .glb magic bytes: "glTF" (0x67, 0x6C, 0x54, 0x46)
  const isGlbMagic =
    buffer[0] === 0x67 &&
    buffer[1] === 0x6c &&
    buffer[2] === 0x54 &&
    buffer[3] === 0x46;

  // .usdz magic bytes: ZIP header "PK\x03\x04" (0x50, 0x4B, 0x03, 0x04)
  const isZipMagic =
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04;

  if (ext === ".glb" && isGlbMagic) {
    return {
      format: "glb",
      extension: ".glb",
      mimeType: "model/gltf-binary",
      buffer,
    };
  }

  if (ext === ".usdz" && isZipMagic) {
    return {
      format: "usdz",
      extension: ".usdz",
      mimeType: "model/vnd.usdz+zip",
      buffer,
    };
  }

  throw new AppError("Invalid 3D model file. Only valid .glb or .usdz files are supported.", 400);
}

module.exports = {
  validateModelAssetFile,
  MAX_MODEL_FILE_SIZE_BYTES,
};
