const prisma = require("../utills/db");

let defaultShippingConfig = {
  standardFee: 30000,
  freeShippingThreshold: 300000,
  useProvinceRates: false,
  innerCityFee: 20000,
  innerCityProvinces: ["Hà Nội", "Hồ Chí Minh", "TP. Hồ Chí Minh"],
};
try {
  defaultShippingConfig = {
    ...defaultShippingConfig,
    ...require("../../config/shipping.json"),
  };
} catch {
  // Use inline defaults if config/shipping.json is not present in deployment
}

const CACHE_TTL_MS = 5000;
let cachedConfig = null;
let cachedAt = 0;
let tableEnsured = false;

function normalizeShippingConfig(raw = {}) {
  const standardFee = Math.max(
    0,
    Number.isFinite(Number(raw.standardFee))
      ? Math.round(Number(raw.standardFee))
      : Number(defaultShippingConfig.standardFee) || 30000
  );
  const freeShippingThreshold = Math.max(
    0,
    Number.isFinite(Number(raw.freeShippingThreshold))
      ? Math.round(Number(raw.freeShippingThreshold))
      : Number(defaultShippingConfig.freeShippingThreshold) || 300000
  );
  const useProvinceRates =
    raw.useProvinceRates !== undefined
      ? Boolean(raw.useProvinceRates)
      : Boolean(defaultShippingConfig.useProvinceRates);
  const innerCityFee = Math.max(
    0,
    Number.isFinite(Number(raw.innerCityFee))
      ? Math.round(Number(raw.innerCityFee))
      : Number(defaultShippingConfig.innerCityFee) || 20000
  );
  const innerCityProvinces = Array.isArray(raw.innerCityProvinces)
    ? raw.innerCityProvinces.map((p) => String(p).trim()).filter(Boolean)
    : Array.isArray(defaultShippingConfig.innerCityProvinces)
      ? defaultShippingConfig.innerCityProvinces
      : [];

  return {
    standardFee,
    freeShippingThreshold,
    useProvinceRates,
    innerCityFee,
    innerCityProvinces,
  };
}

async function ensureShippingSettingsTable() {
  if (tableEnsured) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS shipping_settings (
      id INT PRIMARY KEY,
      config_json TEXT NOT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  tableEnsured = true;
}

async function getShippingConfig() {
  const now = Date.now();
  if (cachedConfig && now - cachedAt < CACHE_TTL_MS) {
    return cachedConfig;
  }

  try {
    await ensureShippingSettingsTable();
    const rows = await prisma.$queryRawUnsafe(
      "SELECT config_json FROM shipping_settings WHERE id = 1 LIMIT 1"
    );
    if (Array.isArray(rows) && rows.length > 0 && rows[0]?.config_json) {
      const parsed = JSON.parse(rows[0].config_json);
      cachedConfig = normalizeShippingConfig(parsed);
      cachedAt = now;
      return cachedConfig;
    }
  } catch (err) {
    console.warn("[ShippingSettings] Fallback to config/shipping.json:", err.message);
  }

  cachedConfig = normalizeShippingConfig(defaultShippingConfig);
  cachedAt = now;
  return cachedConfig;
}

async function updateShippingConfig(nextInput) {
  const normalized = normalizeShippingConfig(nextInput);
  await ensureShippingSettingsTable();
  const jsonStr = JSON.stringify(normalized);

  await prisma.$executeRawUnsafe(
    `INSERT INTO shipping_settings (id, config_json, updated_at)
     VALUES (1, ?, NOW())
     ON DUPLICATE KEY UPDATE config_json = VALUES(config_json), updated_at = NOW()`,
    jsonStr
  );

  cachedConfig = normalized;
  cachedAt = Date.now();
  return normalized;
}

module.exports = {
  getShippingConfig,
  updateShippingConfig,
  normalizeShippingConfig,
};
