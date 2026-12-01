/**
 * Phase 6B Customer Custom Images Private Storage Test Suite
 * Run with: node server/scripts/test-phase6-customer-images.js
 */
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PassThrough } = require("stream");

process.env.ADMIN_API_KEY = process.env.ADMIN_API_KEY || "test_internal_secret_key_123456";
const INTERNAL_SECRET = process.env.ADMIN_API_KEY;

const PNG_BUFFER = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]),
]);

function createMockRes() {
  const streamOut = new PassThrough();
  const chunks = [];
  streamOut.on("data", (c) => chunks.push(c));

  const res = Object.assign(streamOut, {
    statusCode: 200,
    headers: {},
    body: null,
    headersSent: false,
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      this.headersSent = true;
      return this;
    },
    send(data) {
      this.body = data;
      this.headersSent = true;
      return this;
    },
    getBufferedStream() {
      return Buffer.concat(chunks);
    },
  });
  return res;
}

async function runTests() {
  const tempRoot = await fs.promises.mkdtemp(path.join(os.tmpdir(), "craft3d-phase6-test-"));
  const publicRoot = path.join(tempRoot, "public", "uploads");
  const privateRoot = path.join(tempRoot, "uploads");

  const { createStorageService } = require("../services/storage");
  const testStorage = createStorageService({ provider: "local", publicRoot, privateRoot });

  const storageIndexPath = require.resolve("../services/storage");
  require.cache[storageIndexPath].exports.getStorageService = () => testStorage;

  const mockUsers = [
    { id: "user-A", email: "a@example.com", role: "user" },
    { id: "user-B", email: "b@example.com", role: "user" },
    { id: "admin-1", email: "admin@example.com", role: "admin" },
  ];

  const mockProducts = [
    {
      id: "prod-allow",
      title: "Custom Keychain",
      price: 59000,
      isActive: true,
      isCustomizable: true,
      maxCustomTextLength: 30,
      allowCustomImage: true,
      variants: [{ id: "var-allow-1", sizeLabel: "8cm", sku: "SKU-8CM", price: 59000, stock: 10, allowPreorder: false, isActive: true }],
    },
    {
      id: "prod-disallow",
      title: "Standard Keychain",
      price: 49000,
      isActive: true,
      isCustomizable: true,
      maxCustomTextLength: 30,
      allowCustomImage: false,
      variants: [{ id: "var-dis-1", sizeLabel: "6cm", sku: "SKU-6CM", price: 49000, stock: 10, allowPreorder: false, isActive: true }],
    },
  ];

  const dbPath = require.resolve("../utills/db");
  require.cache[dbPath] = {
    id: dbPath,
    filename: dbPath,
    loaded: true,
    exports: {
      user: {
        findUnique: async ({ where }) => mockUsers.find((u) => u.id === where.id) || null,
        findFirst: async ({ where }) =>
          mockUsers.find((u) => (where.email ? u.email === where.email : u.id === where.id)) || null,
      },
      product: {
        findUnique: async ({ where }) => mockProducts.find((p) => p.id === where.id) || null,
      },
    },
  };

  const { requireInternalUser } = require("../middleware/auth");
  const { uploadCustomerImage, streamCustomerImage } = require("../controllers/customerImages");
  const { orderValidation } = require("../utills/validation");

  try {
    // 1. requireInternalUser blocks missing secret or missing userId
    let res = createMockRes();
    let nextCalled = false;
    await requireInternalUser({ headers: { "x-user-id": "user-A" } }, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, false);
    assert.strictEqual(res.statusCode, 401);

    res = createMockRes();
    nextCalled = false;
    await requireInternalUser({ headers: { "x-internal-secret": INTERNAL_SECRET, "x-user-id": "user-A" } }, res, () => { nextCalled = true; });
    assert.strictEqual(nextCalled, true);

    // 2. Customer A uploads private image (even if body tries to spoof userId = "user-B")
    res = createMockRes();
    await uploadCustomerImage(
      {
        authenticatedUser: mockUsers[0],
        body: { productId: "prod-allow", userId: "user-B" },
        files: { uploadedFile: { name: "design.png", mimetype: "image/png", data: PNG_BUFFER } },
      },
      res
    );
    assert.strictEqual(res.statusCode, 201);
    assert.ok(res.body.key.startsWith("private/customer-custom/user-A/"));
    assert.strictEqual(res.body.visibility, "private");
    assert.ok(res.body.reference.startsWith("/api/customer-images?key="));

    const userARef = res.body.reference;
    const userAKey = res.body.key;

    // Confirm file is NOT inside publicRoot
    assert.strictEqual(fs.existsSync(path.join(publicRoot, userAKey)), false);

    // 3. Disallow upload when product.allowCustomImage === false
    res = createMockRes();
    await uploadCustomerImage(
      {
        authenticatedUser: mockUsers[0],
        body: { productId: "prod-disallow" },
        files: { uploadedFile: { name: "design.png", mimetype: "image/png", data: PNG_BUFFER } },
      },
      res
    );
    assert.strictEqual(res.statusCode, 403);

    // 4. Customer A can stream own private image
    res = createMockRes();
    await new Promise((resolve, reject) => {
      res.on("finish", resolve);
      res.on("error", reject);
      streamCustomerImage(
        { authenticatedUser: mockUsers[0], isAdmin: false, query: { key: userAKey } },
        res
      ).catch(reject);
    });
    assert.strictEqual(res.statusCode, 200);
    assert.strictEqual(res.headers["content-type"], "image/png");
    assert.deepStrictEqual(res.getBufferedStream(), PNG_BUFFER);

    // 5. Customer B CANNOT stream Customer A's private image (IDOR blocked)
    res = createMockRes();
    await streamCustomerImage(
      { authenticatedUser: mockUsers[1], isAdmin: false, query: { key: userAKey } },
      res
    );
    assert.strictEqual(res.statusCode, 403);

    // 6. Admin CAN stream Customer A's private image
    res = createMockRes();
    await new Promise((resolve, reject) => {
      res.on("finish", resolve);
      res.on("error", reject);
      streamCustomerImage(
        { authenticatedUser: mockUsers[2], isAdmin: true, query: { key: userAKey } },
        res
      ).catch(reject);
    });
    assert.strictEqual(res.statusCode, 200);
    assert.deepStrictEqual(res.getBufferedStream(), PNG_BUFFER);

    // 7. Dedicated private image reference validator (without loosening validateQrUrl)
    assert.strictEqual(orderValidation.validatePrivateImageReference(userARef), userARef);
    assert.throws(
      () => orderValidation.validatePrivateImageReference("https://evil.com/fake.png"),
      /tải lên hợp lệ/
    );
    assert.throws(
      () => orderValidation.validatePrivateImageReference("private/customer-custom/user-A/../../etc/passwd.png"),
      /tải lên hợp lệ/
    );
    assert.strictEqual(orderValidation.validateQrUrl("https://craft3d.vn"), "https://craft3d.vn");

    console.log("✅ All Phase 6B Customer Custom Images & IDOR Protection tests passed!");
  } finally {
    await fs.promises.rm(tempRoot, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error("❌ Phase 6B test failed:", err);
  process.exit(1);
});
