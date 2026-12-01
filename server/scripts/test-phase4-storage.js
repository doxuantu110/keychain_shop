/**
 * Phase 2 & Phase 3 Storage Abstraction + Local Storage Adapter Test Suite
 * Run with: node server/scripts/test-phase4-storage.js
 */
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const {
  createStorageService,
  LocalStorageAdapter,
  isManagedStorageKey,
  isLegacyImageReference,
} = require("../services/storage");
const {
  DEFAULT_MAX_FILE_SIZE_BYTES,
  validateImageFile,
} = require("../utills/fileValidation");

// Minimal valid magic-byte buffers for JPEG, PNG, WebP
const JPEG_BUFFER = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from("00104a4649460001", "hex"),
  Buffer.from([0xff, 0xd9]),
]);

const PNG_BUFFER = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]),
]);

const WEBP_BUFFER = Buffer.concat([
  Buffer.from("RIFF", "ascii"),
  Buffer.from([0x1a, 0x00, 0x00, 0x00]),
  Buffer.from("WEBP", "ascii"),
  Buffer.from("VP8 ", "ascii"),
]);

async function runTests() {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "craft3d-storage-test-"));
  const publicRoot = path.join(tempRoot, "public", "uploads");
  const privateRoot = path.join(tempRoot, "uploads");
  const outsideFile = path.join(tempRoot, "outside-secret.jpg");
  await fs.promises.writeFile(outsideFile, JPEG_BUFFER);

  try {
    // 1. Storage Abstraction provider selection
    const defaultService = createStorageService({
      provider: undefined,
      publicRoot,
      privateRoot,
    });
    assert.strictEqual(defaultService.provider, "local");

    const localService = createStorageService({
      provider: "local",
      publicRoot,
      privateRoot,
    });
    assert.strictEqual(localService.provider, "local");

    assert.throws(
      () => createStorageService({ provider: "invalid_provider" }),
      /Unsupported STORAGE_PROVIDER/
    );
    assert.throws(
      () => createStorageService({ provider: "azure" }),
      /Missing Azure container configuration/
    );

    // 2. Local Upload (JPEG, PNG, WebP) + UUID naming + public/private separation
    const jpegRes = await localService.uploadFile(
      { name: "my-custom-name.jpg", mimetype: "image/jpeg", data: JPEG_BUFFER },
      { visibility: "public", folder: "products" }
    );
    assert.ok(jpegRes.key.startsWith("public/products/"));
    assert.ok(jpegRes.key.endsWith(".jpg"));
    assert.ok(!jpegRes.key.includes("my-custom-name"));
    assert.strictEqual(jpegRes.storageDriver, "local");
    assert.strictEqual(jpegRes.visibility, "public");
    assert.ok(jpegRes.url.startsWith("/uploads/products/"));
    assert.strictEqual(await localService.fileExists(jpegRes.key), true);

    const pngRes = await localService.uploadFile(
      { name: "photo.png", mimetype: "image/png", data: PNG_BUFFER },
      { visibility: "public", folder: "products" }
    );
    assert.ok(pngRes.key.endsWith(".png"));
    assert.notStrictEqual(pngRes.key, jpegRes.key);

    const webpRes = await localService.uploadFile(
      { name: "photo.webp", mimetype: "image/webp", data: WEBP_BUFFER },
      { visibility: "public", folder: "products" }
    );
    assert.ok(webpRes.key.endsWith(".webp"));

    // Private upload isolation
    const privateRes = await localService.uploadFile(
      { name: "avatar.png", mimetype: "image/png", data: PNG_BUFFER },
      { visibility: "private", folder: "customer-custom", userId: "user-123" }
    );
    assert.ok(privateRes.key.startsWith("private/customer-custom/user-123/"));
    assert.strictEqual(privateRes.url, null);
    assert.strictEqual(privateRes.visibility, "private");
    assert.strictEqual(await localService.fileExists(privateRes.key), true);
    assert.throws(() => localService.getPublicUrl(privateRes.key), /Public URL is only available/);

    const privateStream = await localService.getPrivateFileStream(privateRes.key);
    assert.ok(privateStream);
    privateStream.destroy();

    // 3. File Validation checks
    assert.throws(
      () => validateImageFile({ name: "empty.jpg", mimetype: "image/jpeg", data: Buffer.alloc(0) }),
      /empty/i
    );
    assert.throws(
      () =>
        validateImageFile({
          name: "huge.jpg",
          mimetype: "image/jpeg",
          data: Buffer.concat([JPEG_BUFFER, Buffer.alloc(DEFAULT_MAX_FILE_SIZE_BYTES + 10)]),
        }),
      /exceeds maximum limit/i
    );
    assert.throws(
      () => validateImageFile({ name: "fake-mime.jpg", mimetype: "image/png", data: JPEG_BUFFER }),
      /does not match actual image content/i
    );
    assert.throws(
      () => validateImageFile({ name: "fake-ext.png", mimetype: "image/jpeg", data: JPEG_BUFFER }),
      /does not match actual image content/i
    );
    assert.throws(
      () => validateImageFile({ name: "bad.jpg", mimetype: "image/jpeg", data: Buffer.from("NOT_AN_IMAGE_123456") }),
      /Unsupported or invalid image file signature/i
    );
    assert.throws(
      () =>
        validateImageFile({
          name: "xss.svg",
          mimetype: "image/svg+xml",
          data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
        }),
      /Unsupported or invalid image file signature/i
    );
    assert.throws(
      () => validateImageFile({ name: "../traversal.jpg", mimetype: "image/jpeg", data: JPEG_BUFFER }),
      /path traversal/i
    );

    // 4. Safe Delete checks
    const delOk = await localService.deleteFile(jpegRes.key);
    assert.strictEqual(delOk.deleted, true);
    assert.strictEqual(await localService.fileExists(jpegRes.key), false);

    const delMissing = await localService.deleteFile(jpegRes.key);
    assert.strictEqual(delMissing.deleted, false);
    assert.strictEqual(delMissing.reason, "NOT_FOUND");

    await assert.rejects(
      () => localService.deleteFile("../outside-secret.jpg"),
      /Invalid or unmanaged storage key/
    );
    await assert.rejects(
      () => localService.deleteFile("/images/products/keychain-the-bai-front-back.jpg"),
      /Invalid or unmanaged storage key/
    );
    await assert.rejects(
      () => localService.deleteFile("example.jpg"),
      /Invalid or unmanaged storage key/
    );
    // Confirm outside file still exists untouched
    assert.strictEqual(fs.existsSync(outsideFile), true);

    // 5. Legacy Compatibility helpers
    assert.strictEqual(isLegacyImageReference("/images/products/keychain-the-bai-front-back.jpg"), true);
    assert.strictEqual(isLegacyImageReference("example.jpg"), true);
    assert.strictEqual(isLegacyImageReference(pngRes.key), false);
    assert.strictEqual(isManagedStorageKey(pngRes.key), true);
    assert.strictEqual(isManagedStorageKey("/images/products/keychain-the-bai-front-back.jpg"), false);

    console.log("✅ All Phase 2 & Phase 3 Storage Abstraction & Local Adapter tests passed!");
  } finally {
    await fs.promises.rm(tempRoot, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error("❌ Storage test failed:", err);
  process.exit(1);
});
