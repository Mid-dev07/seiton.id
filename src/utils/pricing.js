// Both pages read the same public feed. Never infer availability from a price alone.
export const pricingUrl = "https://admin.seiton.biz.id/api/pricing";

export function readPrice(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

export function productState(item) {
  if (item?.tersedia === false) return "unavailable";
  if (item?.tersedia === true && readPrice(item.harga) !== null) return "available";
  return "unknown";
}

export function validatePricing(data) {
  if (!Array.isArray(data?.produk) || !Array.isArray(data.tambahan) || !data.produk.length) {
    throw new Error("Format data harga tidak sesuai.");
  }
  const ids = new Set();
  for (const item of data.produk) {
    if (typeof item?.id !== "string" || !item.id.trim() || ids.has(item.id)) {
      throw new Error("Identitas layanan tidak sesuai.");
    }
    ids.add(item.id);
  }
  return data;
}
