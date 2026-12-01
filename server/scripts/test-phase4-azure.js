/**
 * Phase 4: Azure Blob Storage Adapter Mock Unit Tests
 * Run with: node server/scripts/test-phase4-azure.js
 */
const assert = require("assert");
const { Readable } = require("stream");
const {
  createStorageService,
  AzureBlobAdapter,
} = require("../services/storage");

const JPEG_BUFFER = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from("00104a4649460001", "hex"),
  Buffer.from([0xff, 0xd9]),
]);

const PNG_BUFFER = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.from([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52]),
]);

function createMockBlobServiceClient(accountName = "craft3dtest") {
  const containers = new Map();

  return {
    containers,
    getContainerClient(containerName) {
      if (!containers.has(containerName)) {
        containers.set(containerName, new Map());
      }
      const blobs = containers.get(containerName);
      return {
        getBlockBlobClient(blobName) {
          return {
            url: `https://${accountName}.blob.core.windows.net/${containerName}/${blobName}`,
            async uploadData(buffer, opts) {
              blobs.set(blobName, { buffer: Buffer.from(buffer), opts });
            },
            async exists() {
              return blobs.has(blobName);
            },
            async deleteIfExists() {
              const existed = blobs.delete(blobName);
              return { succeeded: existed };
            },
            async download() {
              const entry = blobs.get(blobName);
              if (!entry) throw new Error("BlobNotFound");
              return {
                readableStreamBody: Readable.from([entry.buffer]),
              };
            },
          };
        },
      };
    },
  };
}

async function runTests() {
  // 1. Missing environment configuration & credential errors
  assert.throws(
    () =>
      createStorageService({
        provider: "azure",
        accountName: "",
        publicContainer: "",
        privateContainer: "",
      }),
    /Missing Azure container configuration/
  );

  assert.throws(
    () =>
      new AzureBlobAdapter({
        accountName: "craft3dtest",
        publicContainer: "same-container",
        privateContainer: "same-container",
        blobServiceClient: createMockBlobServiceClient(),
      }),
    /must be distinct containers/
  );

  assert.throws(
    () =>
      new AzureBlobAdapter({
        accountName: "",
        connectionString: "",
        publicContainer: "craft3d-public",
        privateContainer: "craft3d-private",
      }),
    /Missing Azure Storage credentials configuration/
  );

  // 2. Initialize Azure Storage Service with mock client
  const mockClient = createMockBlobServiceClient("craft3dtest");
  const azureService = createStorageService({
    provider: "azure",
    accountName: "craft3dtest",
    publicContainer: "craft3d-public",
    privateContainer: "craft3d-private",
    blobServiceClient: mockClient,
  });
  assert.strictEqual(azureService.provider, "azure");

  // 3. Upload public product image -> goes ONLY to public container
  const pubRes = await azureService.uploadFile(
    { name: "keychain.jpg", mimetype: "image/jpeg", data: JPEG_BUFFER },
    { visibility: "public", folder: "products" }
  );
  assert.ok(pubRes.key.startsWith("public/products/"));
  assert.strictEqual(pubRes.storageDriver, "azure");
  assert.strictEqual(pubRes.visibility, "public");
  assert.strictEqual(
    pubRes.url,
    `https://craft3dtest.blob.core.windows.net/craft3d-public/${pubRes.key}`
  );
  assert.strictEqual(mockClient.containers.get("craft3d-public").has(pubRes.key), true);
  assert.strictEqual(
    Boolean(mockClient.containers.get("craft3d-private")?.has(pubRes.key)),
    false
  );

  // 4. Upload private customer image -> goes ONLY to private container, no public URL
  const privRes = await azureService.uploadFile(
    { name: "custom.png", mimetype: "image/png", data: PNG_BUFFER },
    { visibility: "private", folder: "customer-custom", userId: "cust-42" }
  );
  assert.ok(privRes.key.startsWith("private/customer-custom/cust-42/"));
  assert.strictEqual(privRes.storageDriver, "azure");
  assert.strictEqual(privRes.visibility, "private");
  assert.strictEqual(privRes.url, null);
  assert.strictEqual(mockClient.containers.get("craft3d-private").has(privRes.key), true);
  assert.strictEqual(mockClient.containers.get("craft3d-public").has(privRes.key), false);

  // 5. Public/Private isolation guards
  assert.throws(
    () => azureService.getPublicUrl(privRes.key),
    /visibility mismatch/
  );
  await assert.rejects(
    () => azureService.getPrivateFileStream(pubRes.key),
    /visibility mismatch/
  );

  // 6. fileExists & getPrivateFileStream
  assert.strictEqual(await azureService.fileExists(pubRes.key), true);
  assert.strictEqual(await azureService.fileExists(privRes.key), true);

  const stream = await azureService.getPrivateFileStream(privRes.key);
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  assert.deepStrictEqual(Buffer.concat(chunks), PNG_BUFFER);

  await assert.rejects(
    () => azureService.getPrivateFileStream("private/customer-custom/cust-42/00000000-0000-0000-0000-000000000000.png"),
    /Private file not found/
  );

  // 7. Invalid storage key / traversal / legacy URL rejected
  await assert.rejects(
    () => azureService.deleteFile("../secret.jpg"),
    /Invalid or unmanaged storage key/
  );
  await assert.rejects(
    () => azureService.deleteFile("/images/products/keychain-the-bai-front-back.jpg"),
    /Invalid or unmanaged storage key/
  );

  // 8. Delete existing & non-existing
  const delOk = await azureService.deleteFile(pubRes.key);
  assert.strictEqual(delOk.deleted, true);
  assert.strictEqual(await azureService.fileExists(pubRes.key), false);

  const delMissing = await azureService.deleteFile(pubRes.key);
  assert.strictEqual(delMissing.deleted, false);
  assert.strictEqual(delMissing.reason, "NOT_FOUND");

  console.log("✅ All Phase 4 Azure Blob Adapter mock tests passed!");
}

runTests().catch((err) => {
  console.error("❌ Azure mock test failed:", err);
  process.exit(1);
});
