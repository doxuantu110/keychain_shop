import shippingConfig from "@/config/shipping.json";

export interface ShippingConfig {
  standardFee: number;
  freeShippingThreshold: number;
  useProvinceRates: boolean;
  innerCityFee: number;
  innerCityProvinces: string[];
}

export const SHIPPING_CONFIG: ShippingConfig = {
  standardFee: Number(process.env.NEXT_PUBLIC_SHIPPING_STANDARD_FEE ?? shippingConfig.standardFee) || 30000,
  freeShippingThreshold:
    Number(process.env.NEXT_PUBLIC_SHIPPING_FREE_THRESHOLD ?? shippingConfig.freeShippingThreshold) || 300000,
  useProvinceRates: Boolean(shippingConfig.useProvinceRates),
  innerCityFee: Number(shippingConfig.innerCityFee) || 20000,
  innerCityProvinces: Array.isArray(shippingConfig.innerCityProvinces)
    ? shippingConfig.innerCityProvinces
    : [],
};

export function calculateShippingFee(
  subtotal: number,
  province?: string,
  config: ShippingConfig = SHIPPING_CONFIG
): number {
  const numericSubtotal = Math.max(0, Math.round(Number(subtotal) || 0));
  if (numericSubtotal === 0) {
    return 0;
  }
  if (config.freeShippingThreshold > 0 && numericSubtotal >= config.freeShippingThreshold) {
    return 0;
  }

  if (config.useProvinceRates && province) {
    const normalized = province.trim().toLowerCase();
    const isInnerCity = config.innerCityProvinces.some(
      (p) => p.trim().toLowerCase() === normalized
    );
    if (isInnerCity) {
      return config.innerCityFee;
    }
  }

  return config.standardFee;
}
