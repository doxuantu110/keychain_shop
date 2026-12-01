/**
 * Phase 5 Integration Tests (with isolated temp storage & mocked Prisma):
 * - mainImages.js uploadMainImage via StorageService
 * - productImages.js CRUD + reference-counted safe delete + legacy protection
 * - extractManagedPublicKey URL parsing
 *
 * Run with: node server/scripts/test-phase5-product-images-storage.js
 */
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");

const storageModule = require("../services/storage");
const { extractManagedPublicKey, createStorageService } = storageModule;

const JPEG_BUFFER = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from("00104a4649460001", "hex"),
  Buffer.from([0xff, 0xd9]),
]);

const PNG_BUFFER = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]),
]);

function createRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      return this;
    },
    send(data) {
      this.body = data;
      return this;
    },
  };
}

async function runTests() {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "craft3d-phase5-test-"));
  const publicRoot = path.join(tempRoot, "public", "uploads");
  const privateRoot = path.join(tempRoot, "uploads");
  const legacyDir = path.join(tempRoot, "public", "images", "products");
  await fs.promises.mkdir(legacyDir, { recursive: true });
  const legacyFile = path.join(legacyDir, "legacy-card.jpg");
  await fs.promises.writeFile(legacyFile, JPEG_BUFFER);

  const testStorage = createStorageService({
    provider: "local",
    publicRoot,
    privateRoot,
  });

  // Override getStorageService in cache so controllers use isolated temp storage
  const storageIndexPath = require.resolve("../services/storage");
  require.cache[storageIndexPath].exports.getStorageService = () => testStorage;

  const mockProducts = [
    { id: "prod-1", mainImage: "/images/products/legacy-card.jpg" },
  ];
  const mockVariants = [
    { id: "var-1", productId: "prod-1" },
  ];
  const mockImages = [];

  const dbPath = require.resolve("../utills/db");
  require.cache[dbPath] = {
    id: dbPath,
    filename: dbPath,
    loaded: true,
    exports: {
      product: {
        findUnique: async ({ where }) => mockProducts.find((p) => p.id === where.id) || null,
        count: async ({ where }) =>
          mockProducts.filter((p) =>
            where.OR.some((cond) => cond.mainImage === p.mainImage)
          ).length,
      },
      productVariant: {
        findUnique: async ({ where }) => mockVariants.find((v) => v.id === where.id) || null,
      },
      image: {
        findMany: async ({ where }) =>
          mockImages
            .filter((i) => i.productID === where.productID)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.imageID.localeCompare(b.imageID)),
        findUnique: async ({ where }) => mockImages.find((i) => i.imageID === where.imageID) || null,
        count: async ({ where }) =>
          mockImages.filter((i) =>
            where.OR.some((cond) => cond.image === i.image)
          ).length,
        create: async ({ data }) => {
          const rec = { imageID: `img-${mockImages.length + 1}`, ...data };
          mockImages.push(rec);
          return rec;
        },
        update: async ({ where, data }) => {
          const idx = mockImages.findIndex((i) => i.imageID === where.imageID);
          mockImages[idx] = { ...mockImages[idx], ...data };
          return mockImages[idx];
        },
        delete: async ({ where }) => {
          const idx = mockImages.findIndex((i) => i.imageID === where.imageID);
          const [removed] = mockImages.splice(idx, 1);
          return removed;
        },
      },
    },
  };

  const { uploadMainImage } = require("../controllers/mainImages");
  const { createImage, updateImage, deleteImage } = require("../controllers/productImages");

  try {
    // 1. extractManagedPublicKey checks
    assert.strictEqual(extractManagedPublicKey("/images/products/legacy-card.jpg"), null);
    assert.strictEqual(extractManagedPublicKey("example.jpg"), null);
    assert.strictEqual(
      extractManagedPublicKey("/uploads/products/550e8400-e29b-41d4-a716-446655440000.jpg"),
      "public/products/550e8400-e29b-41d4-a716-446655440000.jpg"
    );
    assert.strictEqual(
      extractManagedPublicKey("https://acc.blob.core.windows.net/pub/public/products/550e8400-e29b-41d4-a716-446655440000.png"),
      "public/products/550e8400-e29b-41d4-a716-446655440000.png"
    );

    // 2. uploadMainImage valid & invalid
    let res = createRes();
    await uploadMainImage(
      { files: { uploadedFile: { name: "user-photo.jpg", mimetype: "image/jpeg", data: JPEG_BUFFER } } },
      res
    );
    assert.strictEqual(res.statusCode, 200);
    assert.ok(res.body.url.startsWith("/uploads/products/"));
    assert.ok(res.body.key.startsWith("public/products/"));
    assert.ok(!res.body.key.includes("user-photo"));
    assert.strictEqual(res.body.storageDriver, "local");
    assert.strictEqual(await testStorage.fileExists(res.body.key), true);

    const uploadedKey1 = res.body.key;
    const uploadedUrl1 = res.body.url;

    // Invalid file (> 5MB / SVG / empty)
    res = createRes();
    await uploadMainImage(
      {
        files: {
          uploadedFile: {
            name: "xss.svg",
            mimetype: "image/svg+xml",
            data: Buffer.from("<svg></svg>"),
          },
        },
      },
      res
    );
    assert.strictEqual(res.statusCode, 400);

    // 3. Create general & variant gallery images referencing uploadedUrl1
    res = createRes();
    await createImage(
      { body: { productID: "prod-1", variantId: null, image: uploadedUrl1, sortOrder: 1, alt: "General" } },
      res
    );
    assert.strictEqual(res.statusCode, 201);
    const imgGeneralId = res.body.imageID;

    res = createRes();
    await createImage(
      { body: { productID: "prod-1", variantId: "var-1", image: uploadedUrl1, sortOrder: 2, alt: "Variant 1" } },
      res
    );
    assert.strictEqual(res.statusCode, 201);
    const imgVariantId = res.body.imageID;

    // 4. Delete imgGeneralId -> file MUST remain on disk because imgVariantId still references uploadedUrl1!
    res = createRes();
    await deleteImage({ params: { id: imgGeneralId } }, res);
    assert.strictEqual(res.statusCode, 204);
    assert.strictEqual(await testStorage.fileExists(uploadedKey1), true);

    // 5. Delete imgVariantId -> refCount is now 0 -> physical file MUST be deleted safely!
    res = createRes();
    await deleteImage({ params: { id: imgVariantId } }, res);
    assert.strictEqual(res.statusCode, 204);
    assert.strictEqual(await testStorage.fileExists(uploadedKey1), false);

    // 6. Create & delete legacy image record -> legacy physical file MUST NEVER be deleted!
    res = createRes();
    await createImage(
      { body: { productID: "prod-1", image: "/images/products/legacy-card.jpg", sortOrder: 0 } },
      res
    );
    assert.strictEqual(res.statusCode, 201);
    const legacyRecordId = res.body.imageID;

    res = createRes();
    await deleteImage({ params: { id: legacyRecordId } }, res);
    assert.strictEqual(res.statusCode, 204);
    assert.strictEqual(fs.existsSync(legacyFile), true);

    // 7. Update image replaces managed URL and cleans up old unreferenced file
    res = createRes();
    await uploadMainImage(
      { files: { uploadedFile: { name: "v2.png", mimetype: "image/png", data: PNG_BUFFER } } },
      res
    );
    const oldKey = res.body.key;
    const oldUrl = res.body.url;

    res = createRes();
    await createImage({ body: { productID: "prod-1", image: oldUrl } }, res);
    const updId = res.body.imageID;

    res = createRes();
    await uploadMainImage(
      { files: { uploadedFile: { name: "v3.png", mimetype: "image/png", data: PNG_BUFFER } } },
      res
    );
    const newUrl = res.body.url;

    res = createRes();
    await updateImage({ params: { id: updId }, body: { image: newUrl, alt: "Replaced" } }, res);
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(await testStorage.fileExists(oldKey), false);

    console.log("✅ All Phase 5 Product Images Storage Integration tests passed!");
  } finally {
    await fs.promises.rm(tempRoot, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error("❌ Phase 5 test failed:", err);
  process.exit(1);
});
