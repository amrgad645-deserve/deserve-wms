export interface Product {
  sku: string;
  model: string;
  color: string;
  size: string;
  barcode: string;
  good_stock: number;
  defective_stock: number;
  bin_location?: string;
  created_at?: string;
  updated_at?: string;
}

export interface Movement {
  id: number;
  mov_id: string;
  date: string;
  time: string;
  ref_order: string;
  sku: string;
  model: string;
  color: string;
  size: string;
  qty: number;
  type: "DISPATCH" | "RECEIVE" | "RETURN_GOOD" | "RETURN_DEFECTIVE" | "PICKING_DEFECT" | "PHYSICAL_AUDIT" | "ADJUSTMENT" | "MANUAL_ADJUSTMENT" | "INITIAL_STOCK" | "SKU_RENAME" | "BUNDLE_ASSEMBLE" | "BUNDLE_DISASSEMBLE" | "REPAIR_IN" | "REPAIR_OUT" | "FACTORY_SEND" | "FACTORY_RETURN";
  operator: string;
  notes: string;
  created_at: string;
}

export interface KPIStats {
  totalSellable: number;
  totalDefective: number;
  totalPhysical: number;
  totalSkus: number;
  lowStockSkus: number;
  outOfStockSkus: number;
  todayDispatchedUnits: number;
  todayDispatchedOrders: number;
  todayReceivedUnits: number;
  todayReturnedGoodUnits: number;
  todayDefectiveUnits: number;
}

export interface RepairItem {
  id: number;
  repair_id: string;
  sku: string;
  model: string;
  color: string;
  size: string;
  qty: number;
  defect_reason: string;
  spare_parts?: string;
  status: "IN_PROGRESS" | "AT_FACTORY" | "COMPLETED" | "SCRAPPED" | "CREDITED" | "REJECTED";
  repair_type: "INTERNAL" | "FACTORY";
  factory_name?: string;
  factory_ref?: string;
  sent_to_factory_at?: string;
  outcome?: "REPAIRED" | "REPLACED" | "CREDIT" | "REJECTED";
  operator: string;
  started_at: string;
  completed_at?: string;
  notes?: string;
  created_at: string;
}

export interface ShipmentManifest {
  id: number;
  manifest_id: string;
  courier: string;
  driver_name?: string;
  driver_phone?: string;
  car_number?: string;
  orders_json: string;
  total_orders: number;
  operator: string;
  created_at: string;
}

export interface BundleDefinition {
  setSku: string;
  setName: string;
  model: string;
  color: string;
  items: {
    sku: string;
    size: string;
    qty: number;
  }[];
}

export interface Employee {
  id: number;
  name: string;
  role: string;
  active: number;
  created_at?: string;
}

export interface ShopifyConfigPublic {
  storeDomain: string;
  authMode: "token" | "client_credentials";
  hasAccessToken: boolean;
  accessTokenMasked: string;
  clientId: string;
  hasClientSecret: boolean;
  clientSecretMasked: string;
  locationId: string;
  locationName: string;
  apiVersion: string;
  isConfigured: boolean;
  source: "db" | "env" | "mixed" | "none";
  lastSyncAt: string | null;
}

export interface ShopifyLocation {
  id: string;
  name: string;
  isActive: boolean;
}

export interface ShopifyCompareRow {
  sku: string;
  model: string;
  color: string;
  size: string;
  wmsQty: number;
  shopifyQty: number | null;
  diff: number | null;
  status: "MATCH" | "NEEDS_SYNC" | "NOT_ON_SHOPIFY" | "NOT_TRACKED" | "DUPLICATE_ON_SHOPIFY";
  shopifyProductTitle?: string;
  shopifyVariantTitle?: string;
  inventoryItemId?: string;
  hasInventoryLevel?: boolean;
}

export interface ShopifyOnlyRow {
  sku: string;
  productTitle: string;
  variantTitle: string;
  shopifyQty: number | null;
  tracked: boolean;
}

export interface ShopifySyncLog {
  id: number;
  sync_id: string;
  operator: string;
  mode: string;
  total_wms_skus: number;
  matched_count: number;
  updated_count: number;
  already_synced_count: number;
  not_on_shopify_count: number;
  failed_count: number;
  details_json: string | null;
  error_message: string | null;
  created_at: string;
}