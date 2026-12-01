/**
 * Unit & Controller Mock Tests for Phase 2 (Giai đoạn 2):
 * - Product customization validation (allowCustomQr, allowCustomImage, estimatedDays, customFontOptions)
 * - productImages.js CRUD by imageID & variantId ownership validation
 *
 * Run with: node server/scripts/test-phase2-product-images.js
 */
const assert = require("assert");
const path = require("path");

const {
  validateCustomFontOptions,
  validateCustomizationFields,
} = require("../controllers/products");

// Mock Prisma client in require cache for isolated productImages controller testing
const dbPath = require.resolve("../utills/db");
const mockImages = [];
const mockProducts = [
  { id: "prod-1", title: "Keychain 1" },
  { id: "prod-2", title: "Keychain 2" },
];
const mockVariants = [
  { id: "var-1a", productId: "prod-1" },
  { id: "var-2a", productId: "prod-2" },
];

require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    product: {
      findUnique: async ({ where }) => mockProducts.find((p) => p.id === where.id) || null,
    },
    productVariant: {
      findUnique: async ({ where }) => mockVariants.find((v) => v.id === where.id) || null,
    },
    image: {
      findMany: async ({ where }) =>
        mockImages
          .filter((img) => img.productID === where.productID)
          .sort((a, b) => a.sortOrder - b.sortOrder || a.imageID.localeCompare(b.imageID)),
      findUnique: async ({ where }) => mockImages.find((img) => img.imageID === where.imageID) || null,
      create: async ({ data }) => {
        const record = { imageID: `img-${mockImages.length + 1}`, ...data };
        mockImages.push(record);
        return record;
      },
      update: async ({ where, data }) => {
        const idx = mockImages.findIndex((img) => img.imageID === where.imageID);
        if (idx === -1) throw new Error("Not found");
        mockImages[idx] = { ...mockImages[idx], ...data };
        return mockImages[idx];
      },
      delete: async ({ where }) => {
        const idx = mockImages.findIndex((img) => img.imageID === where.imageID);
        if (idx === -1) throw new Error("Not found");
        const [removed] = mockImages.splice(idx, 1);
        return removed;
      },
    },
  },
};

const {
  getSingleProductImages,
  createImage,
  updateImage,
  deleteImage,
} = require("../controllers/productImages");

function createRes() {
  const res = {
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
  return res;
}

async function runTests() {
  // 1. Product customization validation
  const validFonts = [
    { id: "font-1", name: "Playfair Display", enabled: true },
    { id: "font-2", name: "Roboto", enabled: false },
  ];
  const parsed = validateCustomizationFields({
    allowCustomQr: false,
    allowCustomImage: true,
    estimatedDays: 3,
    customFontOptions: validFonts,
  });
  assert.strictEqual(parsed.allowCustomQr, false);
  assert.strictEqual(parsed.allowCustomImage, true);
  assert.strictEqual(parsed.estimatedDays, 3);
  assert.strictEqual(parsed.customFontOptions.length, 2);

  assert.throws(() => validateCustomizationFields({ estimatedDays: 0 }), /estimatedDays/);
  assert.throws(() => validateCustomizationFields({ estimatedDays: 1.5 }), /estimatedDays/);
  assert.throws(() => validateCustomizationFields({ allowCustomQr: "yes" }), /boolean/);
  assert.throws(
    () => validateCustomFontOptions([{ id: "", name: "Arial", enabled: true }]),
    /non-empty string/
  );
  assert.throws(
    () => validateCustomFontOptions([{ id: "f1", name: "Arial", enabled: "true" }]),
    /boolean/
  );
  assert.throws(
    () => validateCustomFontOptions([{ id: "f1", name: "Arial", enabled: true, extra: 1 }]),
    /unsupported fields/
  );

  // 2. Create general product image & variant image
  let res = createRes();
  await createImage({ body: { productID: "prod-1", image: "/images/general.jpg", sortOrder: 2, alt: "General" } }, res);
  assert.strictEqual(res.statusCode, 201);
  assert.strictEqual(res.body.variantId, null);

  res = createRes();
  await createImage({ body: { productID: "prod-1", variantId: "var-1a", image: "/images/var1a.jpg", sortOrder: 1 } }, res);
  assert.strictEqual(res.statusCode, 201);
  assert.strictEqual(res.body.variantId, "var-1a");

  // 3. Reject attaching variant from another product
  res = createRes();
  await createImage({ body: { productID: "prod-1", variantId: "var-2a", image: "/images/bad.jpg" } }, res);
  assert.strictEqual(res.statusCode, 400);

  // 4. Verify ordering by sortOrder asc
  res = createRes();
  await getSingleProductImages({ params: { id: "prod-1" } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.body.length, 2);
  assert.strictEqual(res.body[0].image, "/images/var1a.jpg");
  assert.strictEqual(res.body[1].image, "/images/general.jpg");

  // 5. Update specific image by imageID (and allow setting variantId = null)
  const targetImageId = res.body[0].imageID;
  res = createRes();
  await updateImage({ params: { id: targetImageId }, body: { alt: "Updated alt", sortOrder: 5, variantId: null } }, res);
  assert.strictEqual(res.statusCode, 200);
  assert.strictEqual(res.body.alt, "Updated alt");
  assert.strictEqual(res.body.sortOrder, 5);
  assert.strictEqual(res.body.variantId, null);

  // 6. Delete only the specified imageID (do not delete all images of product)
  res = createRes();
  await deleteImage({ params: { id: targetImageId } }, res);
  assert.strictEqual(res.statusCode, 204);
  assert.strictEqual(mockImages.length, 1);

  console.log("✅ All Phase 2 (Giai đoạn 2) unit/mock tests passed!");
}

runTests().catch((err) => {
  console.error("❌ Test failed:", err);
  process.exit(1);
});
