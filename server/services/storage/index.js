const {
  StorageService,
  createStorageService,
  isManagedStorageKey,
  isLegacyImageReference,
  extractManagedPublicKey,
  parsePrivateCustomerImageKey,
  SUPPORTED_PROVIDERS,
} = require("./storageService");
const { LocalStorageAdapter } = require("./localStorageAdapter");
const { AzureBlobAdapter } = require("./azureBlobAdapter");

let defaultStorageInstance = null;

function getStorageService(options = {}) {
  if (Object.keys(options).length > 0) {
    return createStorageService(options);
  }
  if (!defaultStorageInstance) {
    defaultStorageInstance = createStorageService();
  }
  return defaultStorageInstance;
}

function resetStorageServiceCache() {
  defaultStorageInstance = null;
}

module.exports = {
  getStorageService,
  createStorageService,
  resetStorageServiceCache,
  StorageService,
  LocalStorageAdapter,
  AzureBlobAdapter,
  isManagedStorageKey,
  isLegacyImageReference,
  extractManagedPublicKey,
  parsePrivateCustomerImageKey,
  SUPPORTED_PROVIDERS,
};
