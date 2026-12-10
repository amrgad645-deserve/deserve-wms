import db from "./db";
import {
  ShopifyCompareRow,
  ShopifyConfigPublic,
  ShopifyLocation,
  ShopifyOnlyRow,
} from "./types";

export interface ShopifyConfigInternal {
  storeDomain: string;
  authMode: "token" | "client_credentials";
  accessToken: string;
  clientId: string;
  clientSecret: string;
  locationId: string;
  locationName: string;
  apiVersion: string;
  lastSyncAt: string | null;
  source: "db" | "env" | "mixed" | "none";
}

interface TokenCacheEntry {
  token: string;
  expiresAt: number;
}

const tokenCache = new Map<string, TokenCacheEntry>();
const DEFAULT_API_VERSION = "2025-01";

export function normalizeStoreDomain(input: string): string {
  let clean = String(input || "").trim().toLowerCase();
  if (!clean) return "";
  clean = clean.replace(/^https?:\/\//, "");
  clean = clean.split("/")[0].split("?")[0].split("#")[0].trim();
  if (!clean) return "";
  if (!clean.includes(".")) {
    clean = `${clean}.myshopify.com`;
  }
  return clean;
}

export function normalizeLocationGid(id: string): string {
  const clean = String(id || "").trim();
  if (!clean) return "";
  if (clean.startsWith("gid://shopify/Location/")) return clean;
  if (/^\d+$/.test(clean)) return `gid://shopify/Location/${clean}`;
  return clean;
}

export function maskSecret(val: string): string {
  const s = String(val || "").trim();
  if (!s) return "";
  if (s.length <= 4) return "••••";
  const prefix = s.startsWith("shpat_")
    ? "shpat_"
    : s.startsWith("shpss_")
      ? "shpss_"
      : "";
  const tail = s.slice(-4);
  return `${prefix}••••${tail}`;
}

export function isMaskedValue(val: string | undefined | null): boolean {
  return Boolean(val && val.includes("••••"));
}

function getDbSettingsMap(): Record<string, string> {
  const rows = db
    .prepare("SELECT key, value FROM settings WHERE key LIKE 'shopify_%'")
    .all() as { key: string; value: string }[];
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

export function getShopifyConfig(): ShopifyConfigInternal {
  const dbMap = getDbSettingsMap();

  const pick = (dbKey: string, envKey: string): { value: string; from: "db" | "env" | "none" } => {
    const dbVal = (dbMap[dbKey] || "").trim();
    if (dbVal) return { value: dbVal, from: "db" };
    const envVal = (process.env[envKey] || "").trim();
    if (envVal) return { value: envVal, from: "env" };
    return { value: "", from: "none" };
  };

  const domain = pick("shopify_store_domain", "SHOPIFY_STORE_DOMAIN");
  const authModeRaw = pick("shopify_auth_mode", "SHOPIFY_AUTH_MODE");
  const accessToken = pick("shopify_access_token", "SHOPIFY_ACCESS_TOKEN");
  const clientId = pick("shopify_client_id", "SHOPIFY_CLIENT_ID");
  const clientSecret = pick("shopify_client_secret", "SHOPIFY_CLIENT_SECRET");
  const locationId = pick("shopify_location_id", "SHOPIFY_LOCATION_ID");
  const locationName = pick("shopify_location_name", "SHOPIFY_LOCATION_NAME");
  const apiVersion = pick("shopify_api_version", "SHOPIFY_API_VERSION");
  const lastSyncAt = (dbMap["shopify_last_sync_at"] || "").trim() || null;

  const sources = new Set(
    [domain, accessToken, clientId, clientSecret, locationId]
      .map((x) => x.from)
      .filter((x) => x !== "none")
  );

  let source: "db" | "env" | "mixed" | "none" = "none";
  if (sources.size === 1) {
    source = sources.has("db") ? "db" : "env";
  } else if (sources.size > 1) {
    source = "mixed";
  }

  let authMode: "token" | "client_credentials" = "token";
  if (authModeRaw.value === "client_credentials") {
    authMode = "client_credentials";
  } else if (!accessToken.value && clientId.value && clientSecret.value) {
    authMode = "client_credentials";
  }

  return {
    storeDomain: normalizeStoreDomain(domain.value),
    authMode,
    accessToken: accessToken.value,
    clientId: clientId.value,
    clientSecret: clientSecret.value,
    locationId: normalizeLocationGid(locationId.value),
    locationName: locationName.value,
    apiVersion: apiVersion.value || DEFAULT_API_VERSION,
    lastSyncAt,
    source,
  };
}

export function getShopifyConfigPublic(): ShopifyConfigPublic {
  const cfg = getShopifyConfig();
  const hasCreds =
    cfg.authMode === "client_credentials"
      ? Boolean(cfg.clientId && cfg.clientSecret)
      : Boolean(cfg.accessToken);

  return {
    storeDomain: cfg.storeDomain,
    authMode: cfg.authMode,
    hasAccessToken: Boolean(cfg.accessToken),
    accessTokenMasked: maskSecret(cfg.accessToken),
    clientId: cfg.clientId,
    hasClientSecret: Boolean(cfg.clientSecret),
    clientSecretMasked: maskSecret(cfg.clientSecret),
    locationId: cfg.locationId,
    locationName: cfg.locationName,
    apiVersion: cfg.apiVersion,
    isConfigured: Boolean(cfg.storeDomain && hasCreds && cfg.locationId),
    source: cfg.source,
    lastSyncAt: cfg.lastSyncAt,
  };
}

export interface SaveShopifyConfigInput {
  storeDomain?: string;
  authMode?: "token" | "client_credentials";
  accessToken?: string;
  clientId?: string;
  clientSecret?: string;
  locationId?: string;
  locationName?: string;
  apiVersion?: string;
}

export function saveShopifyConfig(input: SaveShopifyConfigInput) {
  const upsert = (key: string, value: string) => {
    db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(key, value);
  };

  const tx = db.transaction(() => {
    if (input.storeDomain !== undefined) {
      upsert("shopify_store_domain", normalizeStoreDomain(input.storeDomain));
    }
    if (input.authMode === "token" || input.authMode === "client_credentials") {
      upsert("shopify_auth_mode", input.authMode);
    }
    if (
      input.accessToken !== undefined &&
      input.accessToken.trim() !== "" &&
      !isMaskedValue(input.accessToken)
    ) {
      upsert("shopify_access_token", input.accessToken.trim());
    }
    if (input.clientId !== undefined) {
      upsert("shopify_client_id", input.clientId.trim());
    }
    if (
      input.clientSecret !== undefined &&
      input.clientSecret.trim() !== "" &&
      !isMaskedValue(input.clientSecret)
    ) {
      upsert("shopify_client_secret", input.clientSecret.trim());
    }
    if (input.locationId !== undefined) {
      upsert("shopify_location_id", normalizeLocationGid(input.locationId));
    }
    if (input.locationName !== undefined) {
      upsert("shopify_location_name", input.locationName.trim());
    }
    if (input.apiVersion !== undefined && input.apiVersion.trim() !== "") {
      upsert("shopify_api_version", input.apiVersion.trim());
    }
  });

  tx();
  tokenCache.clear();
}

export function mergeWithSavedConfig(input: SaveShopifyConfigInput): ShopifyConfigInternal {
  const saved = getShopifyConfig();
  const authMode =
    input.authMode === "token" || input.authMode === "client_credentials"
      ? input.authMode
      : saved.authMode;

  const accessToken =
    input.accessToken && input.accessToken.trim() !== "" && !isMaskedValue(input.accessToken)
      ? input.accessToken.trim()
      : saved.accessToken;

  const clientId =
    input.clientId !== undefined && input.clientId.trim() !== ""
      ? input.clientId.trim()
      : saved.clientId;

  const clientSecret =
    input.clientSecret && input.clientSecret.trim() !== "" && !isMaskedValue(input.clientSecret)
      ? input.clientSecret.trim()
      : saved.clientSecret;

  return {
    storeDomain:
      input.storeDomain !== undefined && input.storeDomain.trim() !== ""
        ? normalizeStoreDomain(input.storeDomain)
        : saved.storeDomain,
    authMode,
    accessToken,
    clientId,
    clientSecret,
    locationId:
      input.locationId !== undefined && input.locationId.trim() !== ""
        ? normalizeLocationGid(input.locationId)
        : saved.locationId,
    locationName:
      input.locationName !== undefined && input.locationName.trim() !== ""
        ? input.locationName.trim()
        : saved.locationName,
    apiVersion:
      input.apiVersion !== undefined && input.apiVersion.trim() !== ""
        ? input.apiVersion.trim()
        : saved.apiVersion,
    lastSyncAt: saved.lastSyncAt,
    source: saved.source,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function resolveAccessToken(config: ShopifyConfigInternal): Promise<string> {
  if (!config.storeDomain) {
    throw new Error("يرجى إدخال رابط متجر شوبيفاي (مثال: deserve-eg.myshopify.com)");
  }

  const useClientCredentials =
    config.authMode === "client_credentials" ||
    Boolean(config.clientId && config.clientSecret && !config.accessToken);

  if (!useClientCredentials) {
    if (!config.accessToken) {
      throw new Error("يرجى إدخال رمز الوصول Admin API Access Token الخاص بشوبيفاي");
    }
    return config.accessToken;
  }

  if (!config.clientId || !config.clientSecret) {
    throw new Error("يرجى إدخال Client ID و Client Secret لربط شوبيفاي");
  }

  const cacheKey = `${config.storeDomain}:${config.clientId}`;
  const cached = tokenCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt - 5 * 60 * 1000) {
    return cached.token;
  }

  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: config.clientId,
    client_secret: config.clientSecret,
  });

  const res = await fetch(`https://${config.storeDomain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }

  if (!res.ok || !json?.access_token) {
    const errMsg = json?.error_description || json?.error || text || `HTTP ${res.status}`;
    throw new Error(`فشل الحصول على توكن شوبيفاي عبر Client Credentials: ${errMsg}`);
  }

  const expiresInSec = Number(json.expires_in || 3600);
  tokenCache.set(cacheKey, {
    token: json.access_token,
    expiresAt: Date.now() + expiresInSec * 1000,
  });

  return json.access_token;
}

export async function shopifyGraphQL<T = any>(
  config: ShopifyConfigInternal,
  query: string,
  variables?: Record<string, any>
): Promise<T> {
  const token = await resolveAccessToken(config);
  const url = `https://${config.storeDomain}/admin/api/${config.apiVersion || DEFAULT_API_VERSION}/graphql.json`;

  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": token,
      },
      body: JSON.stringify({ query, variables }),
    });

    if (res.status === 429 && attempt < maxAttempts) {
      await sleep(1000 * Math.pow(2, attempt - 1));
      continue;
    }

    const raw = await res.text();
    let parsed: any = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }

    if (res.status === 401 || res.status === 403) {
      throw new Error(
        `فشل صلاحية الدخول على شوبيفاي (HTTP ${res.status}). تأكد من Access Token ومن صلاحيات read_products, read_inventory, write_inventory, read_locations.`
      );
    }

    if (res.status === 404) {
      throw new Error(
        `متجر شوبيفاي (${config.storeDomain}) أو إصدار الـ API (${config.apiVersion}) غير موجود.`
      );
    }

    if (!res.ok) {
      const detail = parsed?.errors ? JSON.stringify(parsed.errors) : raw;
      throw new Error(`خطأ من خادم شوبيفاي (HTTP ${res.status}): ${detail}`);
    }

    if (parsed?.errors && Array.isArray(parsed.errors) && parsed.errors.length > 0) {
      const throttled = parsed.errors.some(
        (e: any) => e?.extensions?.code === "THROTTLED"
      );
      if (throttled && attempt < maxAttempts) {
        await sleep(1000 * Math.pow(2, attempt - 1));
        continue;
      }
      const messages = parsed.errors.map((e: any) => e.message).join(" | ");
      throw new Error(`خطأ Shopify GraphQL: ${messages}`);
    }

    return parsed.data as T;
  }

  throw new Error("تجاوزت المحاولات الحد المسموح بسبب ضغط الطلبات على شوبيفاي (Throttled)");
}

export async function fetchShopifyLocations(
  config: ShopifyConfigInternal
): Promise<ShopifyLocation[]> {
  const data = await shopifyGraphQL<{
    locations: {
      edges: { node: { id: string; name: string; isActive: boolean } }[];
    };
  }>(
    config,
    `
      query GetLocations {
        locations(first: 25) {
          edges {
            node {
              id
              name
              isActive
            }
          }
        }
      }
    `
  );

  return (data.locations?.edges || []).map((e) => ({
    id: e.node.id,
    name: e.node.name,
    isActive: Boolean(e.node.isActive),
  }));
}

interface ShopifyVariantSnapshot {
  variantId: string;
  sku: string;
  variantTitle: string;
  productTitle: string;
  inventoryItemId: string;
  tracked: boolean;
  hasInventoryLevel: boolean;
  availableQty: number | null;
}

export async function fetchAllShopifyVariants(
  config: ShopifyConfigInternal,
  locationId: string
): Promise<{
  bySku: Map<string, ShopifyVariantSnapshot>;
  duplicateSkus: Set<string>;
}> {
  const bySku = new Map<string, ShopifyVariantSnapshot>();
  const duplicateSkus = new Set<string>();

  let cursor: string | null = null;
  let hasNextPage = true;
  let pageCount = 0;

  const query = `
    query FetchVariants($cursor: String, $locationId: ID!) {
      productVariants(first: 100, after: $cursor) {
        pageInfo {
          hasNextPage
          endCursor
        }
        edges {
          node {
            id
            sku
            title
            product {
              title
              status
            }
            inventoryItem {
              id
              tracked
              inventoryLevel(locationId: $locationId) {
                id
                quantities(names: ["available"]) {
                  name
                  quantity
                }
              }
            }
          }
        }
      }
    }
  `;

  while (hasNextPage && pageCount < 100) {
    pageCount++;
    const data: {
      productVariants: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        edges: { node: any }[];
      };
    } = await shopifyGraphQL(config, query, { cursor, locationId });

    const edges = data.productVariants?.edges || [];
    for (const edge of edges) {
      const node = edge.node;
      const normalizedSku = String(node.sku || "").trim().toUpperCase();
      if (!normalizedSku) continue;

      if (bySku.has(normalizedSku)) {
        duplicateSkus.add(normalizedSku);
        continue;
      }

      const invItem = node.inventoryItem;
      const invLevel = invItem?.inventoryLevel;
      const availEntry = invLevel?.quantities?.find((q: any) => q.name === "available");

      bySku.set(normalizedSku, {
        variantId: node.id,
        sku: normalizedSku,
        variantTitle: node.title || "",
        productTitle: node.product?.title || "",
        inventoryItemId: invItem?.id || "",
        tracked: Boolean(invItem?.tracked),
        hasInventoryLevel: Boolean(invLevel),
        availableQty: availEntry ? Number(availEntry.quantity) : invLevel ? 0 : null,
      });
    }

    hasNextPage = Boolean(data.productVariants?.pageInfo?.hasNextPage);
    cursor = data.productVariants?.pageInfo?.endCursor || null;
  }

  return { bySku, duplicateSkus };
}

export interface ComparisonSummary {
  totalWms: number;
  matched: number;
  needsSync: number;
  notOnShopify: number;
  notTracked: number;
  duplicateOnShopify: number;
  onlyOnShopifyCount: number;
}

export async function compareWmsWithShopify(config?: ShopifyConfigInternal): Promise<{
  rows: ShopifyCompareRow[];
  onlyOnShopify: ShopifyOnlyRow[];
  summary: ComparisonSummary;
}> {
  const activeConfig = config || getShopifyConfig();
  if (!activeConfig.locationId) {
    throw new Error("يرجى اختيار موقع المخزن (Shopify Location) من إعدادات الربط أولاً");
  }

  const wmsProducts = db
    .prepare("SELECT sku, model, color, size, good_stock FROM products ORDER BY model ASC, color ASC, size ASC")
    .all() as { sku: string; model: string; color: string; size: string; good_stock: number }[];

  const { bySku, duplicateSkus } = await fetchAllShopifyVariants(
    activeConfig,
    activeConfig.locationId
  );

  const wmsSkuSet = new Set<string>();
  const rows: ShopifyCompareRow[] = [];

  let matched = 0;
  let needsSync = 0;
  let notOnShopify = 0;
  let notTracked = 0;
  let duplicateOnShopify = 0;

  for (const p of wmsProducts) {
    const skuKey = String(p.sku || "").trim().toUpperCase();
    wmsSkuSet.add(skuKey);
    const wmsQty = Math.max(0, Number(p.good_stock || 0));

    if (duplicateSkus.has(skuKey)) {
      duplicateOnShopify++;
      const snap = bySku.get(skuKey);
      rows.push({
        sku: p.sku,
        model: p.model,
        color: p.color,
        size: p.size,
        wmsQty,
        shopifyQty: snap?.availableQty ?? null,
        diff: snap?.availableQty !== null && snap?.availableQty !== undefined ? wmsQty - snap.availableQty : null,
        status: "DUPLICATE_ON_SHOPIFY",
        shopifyProductTitle: snap?.productTitle,
        shopifyVariantTitle: snap?.variantTitle,
        inventoryItemId: snap?.inventoryItemId,
        hasInventoryLevel: snap?.hasInventoryLevel,
      });
      continue;
    }

    const snap = bySku.get(skuKey);
    if (!snap) {
      notOnShopify++;
      rows.push({
        sku: p.sku,
        model: p.model,
        color: p.color,
        size: p.size,
        wmsQty,
        shopifyQty: null,
        diff: null,
        status: "NOT_ON_SHOPIFY",
      });
      continue;
    }

    if (!snap.tracked) {
      notTracked++;
      rows.push({
        sku: p.sku,
        model: p.model,
        color: p.color,
        size: p.size,
        wmsQty,
        shopifyQty: snap.availableQty,
        diff: snap.availableQty !== null ? wmsQty - snap.availableQty : null,
        status: "NOT_TRACKED",
        shopifyProductTitle: snap.productTitle,
        shopifyVariantTitle: snap.variantTitle,
        inventoryItemId: snap.inventoryItemId,
        hasInventoryLevel: snap.hasInventoryLevel,
      });
      continue;
    }

    const shopifyQty = snap.availableQty ?? 0;
    const diff = wmsQty - shopifyQty;

    if (snap.hasInventoryLevel && diff === 0) {
      matched++;
      rows.push({
        sku: p.sku,
        model: p.model,
        color: p.color,
        size: p.size,
        wmsQty,
        shopifyQty,
        diff: 0,
        status: "MATCH",
        shopifyProductTitle: snap.productTitle,
        shopifyVariantTitle: snap.variantTitle,
        inventoryItemId: snap.inventoryItemId,
        hasInventoryLevel: snap.hasInventoryLevel,
      });
    } else {
      needsSync++;
      rows.push({
        sku: p.sku,
        model: p.model,
        color: p.color,
        size: p.size,
        wmsQty,
        shopifyQty: snap.hasInventoryLevel ? shopifyQty : null,
        diff: snap.hasInventoryLevel ? diff : wmsQty,
        status: "NEEDS_SYNC",
        shopifyProductTitle: snap.productTitle,
        shopifyVariantTitle: snap.variantTitle,
        inventoryItemId: snap.inventoryItemId,
        hasInventoryLevel: snap.hasInventoryLevel,
      });
    }
  }

  const onlyOnShopify: ShopifyOnlyRow[] = [];
  for (const [skuKey, snap] of Array.from(bySku.entries())) {
    if (!wmsSkuSet.has(skuKey)) {
      onlyOnShopify.push({
        sku: snap.sku,
        productTitle: snap.productTitle,
        variantTitle: snap.variantTitle,
        shopifyQty: snap.availableQty,
        tracked: snap.tracked,
      });
    }
  }

  return {
    rows,
    onlyOnShopify,
    summary: {
      totalWms: wmsProducts.length,
      matched,
      needsSync,
      notOnShopify,
      notTracked,
      duplicateOnShopify,
      onlyOnShopifyCount: onlyOnShopify.length,
    },
  };
}

export async function syncWmsToShopify(
  config: ShopifyConfigInternal,
  operator: string,
  selectedSkus?: string[]
) {
  const comparison = await compareWmsWithShopify(config);
  const selectedSet =
    selectedSkus && selectedSkus.length > 0
      ? new Set(selectedSkus.map((s) => s.trim().toUpperCase()))
      : null;

  const targets = comparison.rows.filter((r) => {
    if (r.status !== "NEEDS_SYNC" || !r.inventoryItemId) return false;
    if (selectedSet && !selectedSet.has(r.sku.trim().toUpperCase())) return false;
    return true;
  });

  const updatedItems: { sku: string; fromQty: number | null; toQty: number }[] = [];
  const errors: string[] = [];

  const needActivation = targets.filter((t) => t.hasInventoryLevel === false);
  const batchSetTargets = targets.filter((t) => t.hasInventoryLevel !== false);

  for (const item of needActivation) {
    try {
      const res = await shopifyGraphQL<{
        inventoryActivate: {
          inventoryLevel: { id: string } | null;
          userErrors: { field: string[]; message: string }[];
        };
      }>(
        config,
        `
          mutation ActivateInventory($inventoryItemId: ID!, $locationId: ID!, $available: Int!) {
            inventoryActivate(
              inventoryItemId: $inventoryItemId
              locationId: $locationId
              available: $available
            ) {
              inventoryLevel {
                id
              }
              userErrors {
                field
                message
              }
            }
          }
        `,
        {
          inventoryItemId: item.inventoryItemId,
          locationId: config.locationId,
          available: item.wmsQty,
        }
      );

      const uErrors = res.inventoryActivate?.userErrors || [];
      if (uErrors.length > 0) {
        errors.push(`${item.sku}: ${uErrors.map((e) => e.message).join(", ")}`);
      } else {
        updatedItems.push({ sku: item.sku, fromQty: item.shopifyQty, toQty: item.wmsQty });
      }
    } catch (err: any) {
      errors.push(`${item.sku}: ${err.message}`);
    }
  }

  const chunkSize = 50;
  for (let i = 0; i < batchSetTargets.length; i += chunkSize) {
    const chunk = batchSetTargets.slice(i, i + chunkSize);
    try {
      const res = await shopifyGraphQL<{
        inventorySetQuantities: {
          inventoryAdjustmentGroup: { createdAt: string; reason: string } | null;
          userErrors: { field: string[]; message: string; code?: string }[];
        };
      }>(
        config,
        `
          mutation SetInventoryQuantities($input: InventorySetQuantitiesInput!) {
            inventorySetQuantities(input: $input) {
              inventoryAdjustmentGroup {
                createdAt
                reason
              }
              userErrors {
                field
                message
                code
              }
            }
          }
        `,
        {
          input: {
            name: "available",
            reason: "correction",
            ignoreCompareQuantity: true,
            quantities: chunk.map((row) => ({
              inventoryItemId: row.inventoryItemId,
              locationId: config.locationId,
              quantity: row.wmsQty,
            })),
          },
        }
      );

      const uErrors = res.inventorySetQuantities?.userErrors || [];
      if (uErrors.length > 0) {
        errors.push(...uErrors.map((e) => e.message));
      } else {
        for (const row of chunk) {
          updatedItems.push({ sku: row.sku, fromQty: row.shopifyQty, toQty: row.wmsQty });
        }
      }
    } catch (err: any) {
      errors.push(err.message);
    }
  }

  const nowIso = new Date().toISOString();
  const countRes = db.prepare("SELECT COUNT(*) as count FROM shopify_sync_logs").get() as any;
  const syncId = "SYNC-" + ("0000" + (Number(countRes?.count || 0) + 1)).slice(-4);
  const failedCount = Math.max(0, targets.length - updatedItems.length);

  db.prepare(`
    INSERT INTO shopify_sync_logs (
      sync_id, operator, mode, total_wms_skus, matched_count, updated_count,
      already_synced_count, not_on_shopify_count, failed_count, details_json, error_message
    )
    VALUES (?, ?, 'MANUAL', ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    syncId,
    operator || "مشرف المخزن",
    comparison.summary.totalWms,
    comparison.summary.matched + updatedItems.length,
    updatedItems.length,
    comparison.summary.matched,
    comparison.summary.notOnShopify,
    failedCount,
    JSON.stringify(updatedItems),
    errors.length > 0 ? errors.join(" | ") : null
  );

  db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)").run(
    "shopify_last_sync_at",
    nowIso
  );

  return {
    success: true,
    syncId,
    timestamp: nowIso,
    summary: {
      ...comparison.summary,
      updated: updatedItems.length,
      failed: failedCount,
    },
    updatedItems,
    errors,
  };
}
