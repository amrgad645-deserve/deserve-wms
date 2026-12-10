"use client";

import React, { useState, useEffect } from "react";
import {
  Globe,
  Copy,
  Check,
  Send,
  ShoppingCart,
  RefreshCw,
  AlertCircle,
  CheckCircle,
  Settings,
  ArrowUpDown,
  History,
  Search,
  AlertTriangle,
} from "lucide-react";
import {
  Product,
  ShopifyCompareRow,
  ShopifyConfigPublic,
  ShopifyLocation,
  ShopifyOnlyRow,
  ShopifySyncLog,
} from "@/lib/types";
import OperatorSelect from "@/components/OperatorSelect";

interface ComparisonSummary {
  totalWms: number;
  matched: number;
  needsSync: number;
  notOnShopify: number;
  notTracked: number;
  duplicateOnShopify: number;
  onlyOnShopifyCount: number;
}

export default function IntegrationsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Shopify Config state
  const [config, setConfig] = useState<ShopifyConfigPublic | null>(null);
  const [storeDomain, setStoreDomain] = useState("");
  const [authMode, setAuthMode] = useState<"token" | "client_credentials">("token");
  const [accessToken, setAccessToken] = useState("");
  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [locationId, setLocationId] = useState("");
  const [locationName, setLocationName] = useState("");
  const [locations, setLocations] = useState<ShopifyLocation[]>([]);
  const [testingConn, setTestingConn] = useState(false);
  const [savingCfg, setSavingCfg] = useState(false);
  const [cfgMsg, setCfgMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // Shopify Daily Stock Sync state
  const [operator, setOperator] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [compareRows, setCompareRows] = useState<ShopifyCompareRow[]>([]);
  const [onlyOnShopify, setOnlyOnShopify] = useState<ShopifyOnlyRow[]>([]);
  const [summary, setSummary] = useState<ComparisonSummary | null>(null);
  const [filterTab, setFilterTab] = useState<
    "ALL" | "NEEDS_SYNC" | "MATCH" | "NOT_ON_SHOPIFY" | "ONLY_ON_SHOPIFY"
  >("NEEDS_SYNC");
  const [searchQuery, setSearchQuery] = useState("");
  const [syncLogs, setSyncLogs] = useState<ShopifySyncLog[]>([]);

  // Simulator state
  const [testSku, setTestSku] = useState("");
  const [testOrder, setTestOrder] = useState("SHOPIFY-8921");
  const [testCustomer, setTestCustomer] = useState("عميل المتجر الإلكتروني");
  const [testQty, setTestQty] = useState(1);
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState<{ text: string; isError?: boolean } | null>(null);

  const loadConfigAndLogs = async () => {
    try {
      const [cfgRes, logsRes] = await Promise.all([
        fetch("/api/shopify/config"),
        fetch("/api/shopify/sync?action=logs"),
      ]);
      const cfgData = await cfgRes.json();
      if (cfgData.success && cfgData.config) {
        const c: ShopifyConfigPublic = cfgData.config;
        setConfig(c);
        setStoreDomain(c.storeDomain || "");
        setAuthMode(c.authMode || "token");
        setClientId(c.clientId || "");
        setLocationId(c.locationId || "");
        setLocationName(c.locationName || "");
      }
      const logsData = await logsRes.json();
      if (logsData.success && Array.isArray(logsData.logs)) {
        setSyncLogs(logsData.logs);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetch("/api/products")
      .then((res) => res.json())
      .then((data) => {
        if (data.products) {
          setProducts(data.products);
          if (data.products.length > 0) setTestSku(data.products[0].sku);
        }
      });
    loadConfigAndLogs();
  }, []);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleTestConnection = async () => {
    try {
      setTestingConn(true);
      setCfgMsg(null);
      const res = await fetch("/api/shopify/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "test",
          storeDomain,
          authMode,
          accessToken,
          clientId,
          clientSecret,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setLocations(data.locations || []);
      if (data.locations?.length > 0 && !locationId) {
        const activeLoc =
          data.locations.find((l: ShopifyLocation) => l.isActive) || data.locations[0];
        setLocationId(activeLoc.id);
        setLocationName(activeLoc.name);
      }
      setCfgMsg({ text: data.message, isError: false });
    } catch (err: any) {
      setCfgMsg({ text: err.message || "فشل اختبار الاتصال بشوبيفاي", isError: true });
    } finally {
      setTestingConn(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingCfg(true);
      setCfgMsg(null);
      const chosenLoc = locations.find((l) => l.id === locationId);
      const res = await fetch("/api/shopify/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeDomain,
          authMode,
          accessToken,
          clientId,
          clientSecret,
          locationId,
          locationName: chosenLoc ? chosenLoc.name : locationName,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setConfig(data.config);
      setAccessToken("");
      setClientSecret("");
      setCfgMsg({ text: data.message, isError: false });
    } catch (err: any) {
      setCfgMsg({ text: err.message || "فشل حفظ إعدادات شوبيفاي", isError: true });
    } finally {
      setSavingCfg(false);
    }
  };

  const handlePreviewSync = async () => {
    try {
      setPreviewLoading(true);
      setSyncMsg(null);
      const res = await fetch("/api/shopify/sync?action=preview");
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setCompareRows(data.rows || []);
      setOnlyOnShopify(data.onlyOnShopify || []);
      setSummary(data.summary || null);
      if (data.config) setConfig(data.config);
      setFilterTab((data.summary?.needsSync || 0) > 0 ? "NEEDS_SYNC" : "ALL");
    } catch (err: any) {
      setSyncMsg({ text: err.message || "تعذر فحص المخزون على شوبيفاي", isError: true });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleRunSync = async () => {
    const confirmMsg = summary
      ? `سيتم تحديث مخزون (${summary.needsSync}) صنف على شوبيفاي ليطابق السيستم. هل تريد المتابعة؟`
      : `سيتم فحص وتحديث أرصدة شوبيفاي فوراً لتطابق رصيد السيستم. هل تريد المتابعة؟`;
    if (!window.confirm(confirmMsg)) return;

    try {
      setSyncLoading(true);
      setSyncMsg(null);
      const res = await fetch("/api/shopify/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operator: operator || "مشرف المخزن" }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setSyncMsg({ text: data.message, isError: false });
      await loadConfigAndLogs();

      const prevRes = await fetch("/api/shopify/sync?action=preview");
      const prevData = await prevRes.json();
      if (prevData.success) {
        setCompareRows(prevData.rows || []);
        setOnlyOnShopify(prevData.onlyOnShopify || []);
        setSummary(prevData.summary || null);
      }
    } catch (err: any) {
      setSyncMsg({ text: err.message || "فشلت مطابقة شوبيفاي", isError: true });
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSimulateWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSimulating(true);
      setSimResult(null);

      const res = await fetch("/api/webhooks/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: testOrder,
          source: "Shopify Store",
          customer_name: testCustomer,
          items: [{ sku: testSku, qty: testQty }],
        }),
      });

      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setSimResult({ text: data.message, isError: false });
    } catch (err: any) {
      setSimResult({ text: err.message || "فشلت محاكاة الويب هوك", isError: true });
    } finally {
      setSimulating(false);
    }
  };

  const cleanSearch = searchQuery.trim().toLowerCase();
  const filteredRows = compareRows.filter((r) => {
    if (filterTab === "NEEDS_SYNC" && r.status !== "NEEDS_SYNC") return false;
    if (filterTab === "MATCH" && r.status !== "MATCH") return false;
    if (
      filterTab === "NOT_ON_SHOPIFY" &&
      r.status !== "NOT_ON_SHOPIFY" &&
      r.status !== "NOT_TRACKED" &&
      r.status !== "DUPLICATE_ON_SHOPIFY"
    ) {
      return false;
    }
    if (!cleanSearch) return true;
    return (
      r.sku.toLowerCase().includes(cleanSearch) ||
      r.model.toLowerCase().includes(cleanSearch) ||
      r.color.toLowerCase().includes(cleanSearch)
    );
  });

  const filteredShopifyOnly = onlyOnShopify.filter((r) => {
    if (!cleanSearch) return true;
    return (
      r.sku.toLowerCase().includes(cleanSearch) ||
      r.productTitle.toLowerCase().includes(cleanSearch)
    );
  });

  const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
  const webhookUrl = `${origin}/api/webhooks/orders`;
  const stockFeedUrl = `${origin}/api/feeds/stock`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl text-emerald-400">
            <Globe className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black">مركز الربط والمطابقة مع شوبيفاي (E-Commerce & Shopify Sync)</h1>
            <p className="text-slate-400 text-xs">
              إعداد ربط Shopify Admin API، مطابقة مخزون السيستم مع شوبيفاي يومياً بضغطة زر، واستقبال طلبات المتجر آلياً
            </p>
          </div>
        </div>
        {config && (
          <div className="flex items-center gap-2 text-xs font-bold">
            <span
              className={`px-3 py-1.5 rounded-xl border ${
                config.isConfigured
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
              }`}
            >
              {config.isConfigured
                ? `متصل: ${config.storeDomain} (${config.locationName || "Location"})`
                : "بانتظار إعداد بيانات متجر شوبيفاي"}
            </span>
          </div>
        )}
      </div>

      {/* Card 1: Shopify Admin API Configuration */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
            <Settings className="w-4 h-4 text-indigo-600" />
            <span>1. إعدادات ربط شوبيفاي (Shopify Admin API)</span>
          </div>
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setAuthMode("token")}
              className={`px-3 py-1 rounded-lg transition ${
                authMode === "token" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600"
              }`}
            >
              Access Token (shpat_)
            </button>
            <button
              type="button"
              onClick={() => setAuthMode("client_credentials")}
              className={`px-3 py-1 rounded-lg transition ${
                authMode === "client_credentials"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600"
              }`}
            >
              Client ID + Secret
            </button>
          </div>
        </div>

        {cfgMsg && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              cfgMsg.isError
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {cfgMsg.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
            <span>{cfgMsg.text}</span>
          </div>
        )}

        <form onSubmit={handleSaveConfig} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                رابط متجر شوبيفاي (Store Domain) *
              </label>
              <input
                type="text"
                value={storeDomain}
                onChange={(e) => setStoreDomain(e.target.value)}
                placeholder="deserve-eg.myshopify.com"
                className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                required
              />
            </div>

            {authMode === "token" ? (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Admin API Access Token *
                </label>
                <input
                  type="password"
                  value={accessToken}
                  onChange={(e) => setAccessToken(e.target.value)}
                  placeholder={
                    config?.hasAccessToken
                      ? `محفوظ (${config.accessTokenMasked}) - اتركه فارغاً للإبقاء عليه`
                      : "shpat_xxxxxxxxxxxxxxxx"
                  }
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Client ID *</label>
                  <input
                    type="text"
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder="Shopify App Client ID"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Client Secret *</label>
                  <input
                    type="password"
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    placeholder={
                      config?.hasClientSecret
                        ? `محفوظ (${config.clientSecretMasked})`
                        : "shpss_xxxxxxxxxxxxxxxx"
                    }
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">
                موقع المخزن على شوبيفاي (Shopify Location) *
              </label>
              {locations.length > 0 ? (
                <select
                  value={locationId}
                  onChange={(e) => {
                    setLocationId(e.target.value);
                    const found = locations.find((l) => l.id === e.target.value);
                    if (found) setLocationName(found.name);
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">اختر موقع المخزن...</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.name} {!loc.isActive ? "(غير نشط)" : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={locationId}
                  onChange={(e) => setLocationId(e.target.value)}
                  placeholder="اضغط (اختبار الاتصال وجلب المواقع) أو أدخل Location ID"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleTestConnection}
                disabled={testingConn}
                className="flex-1 py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition disabled:opacity-50"
              >
                {testingConn ? "جاري الفحص..." : "اختبار الاتصال وجلب المواقع"}
              </button>
              <button
                type="submit"
                disabled={savingCfg}
                className="py-2.5 px-5 bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs rounded-xl transition shadow-md disabled:opacity-50"
              >
                {savingCfg ? "جاري الحفظ..." : "حفظ الإعدادات"}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Card 2: Daily Stock Sync & Sync Logs */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-slate-900 font-black text-sm">
            <RefreshCw className="w-4 h-4 text-emerald-600" />
            <span>2. المطابقة اليومية للمخزون مع شوبيفاي (Daily Stock Sync)</span>
          </div>
          {config?.lastSyncAt && (
            <span className="text-[11px] font-bold text-slate-500">
              آخر مطابقة ناجحة: {new Date(config.lastSyncAt).toLocaleString("ar-EG")}
            </span>
          )}
        </div>

        {syncMsg && (
          <div
            className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              syncMsg.isError
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {syncMsg.isError ? <AlertCircle className="w-4 h-4 shrink-0" /> : <CheckCircle className="w-4 h-4 shrink-0" />}
            <span>{syncMsg.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end bg-slate-50 p-4 rounded-2xl border border-slate-200">
          <OperatorSelect
            value={operator}
            onChange={setOperator}
            label="الموظف المسؤول عن المطابقة *"
          />

          <button
            type="button"
            onClick={handlePreviewSync}
            disabled={previewLoading || syncLoading || !config?.isConfigured}
            className="py-2.5 px-4 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            <ArrowUpDown className={`w-4 h-4 text-indigo-600 ${previewLoading ? "animate-spin" : ""}`} />
            <span>{previewLoading ? "جاري الفحص..." : "فحص ومقارنة الآن (معاينة)"}</span>
          </button>

          <button
            type="button"
            onClick={handleRunSync}
            disabled={syncLoading || previewLoading || !config?.isConfigured}
            className="py-2.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${syncLoading ? "animate-spin" : ""}`} />
            <span>
              {syncLoading
                ? "جاري التحديث على شوبيفاي..."
                : summary && summary.needsSync > 0
                ? `مطابقة شوبيفاي بالسيستم الآن (${summary.needsSync})`
                : "مطابقة شوبيفاي بالسيستم الآن"}
            </span>
          </button>
        </div>

        {/* Comparison Table */}
        {summary && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setFilterTab("NEEDS_SYNC")}
                  className={`px-3 py-1.5 rounded-xl border transition ${
                    filterTab === "NEEDS_SYNC"
                      ? "bg-amber-500 text-white border-amber-500"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  }`}
                >
                  يحتاج مطابقة ({summary.needsSync})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab("MATCH")}
                  className={`px-3 py-1.5 rounded-xl border transition ${
                    filterTab === "MATCH"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-emerald-50 text-emerald-800 border-emerald-200"
                  }`}
                >
                  متطابق ({summary.matched})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab("NOT_ON_SHOPIFY")}
                  className={`px-3 py-1.5 rounded-xl border transition ${
                    filterTab === "NOT_ON_SHOPIFY"
                      ? "bg-rose-600 text-white border-rose-600"
                      : "bg-rose-50 text-rose-800 border-rose-200"
                  }`}
                >
                  غير مربوط ({summary.notOnShopify + summary.notTracked + summary.duplicateOnShopify})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab("ONLY_ON_SHOPIFY")}
                  className={`px-3 py-1.5 rounded-xl border transition ${
                    filterTab === "ONLY_ON_SHOPIFY"
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-indigo-50 text-indigo-800 border-indigo-200"
                  }`}
                >
                  على شوبيفاي فقط ({summary.onlyOnShopifyCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterTab("ALL")}
                  className={`px-3 py-1.5 rounded-xl border transition ${
                    filterTab === "ALL"
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-slate-100 text-slate-700 border-slate-200"
                  }`}
                >
                  الكل ({summary.totalWms})
                </button>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث بـ SKU أو الموديل..."
                  className="w-full pr-8 pl-3 py-1.5 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden">
              <div className="max-h-72 overflow-y-auto">
                {filterTab === "ONLY_ON_SHOPIFY" ? (
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-900 text-white sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">SKU على شوبيفاي</th>
                        <th className="py-2.5 px-3">المنتج</th>
                        <th className="py-2.5 px-3 text-center">الرصيد بشوبيفاي</th>
                        <th className="py-2.5 px-3 text-center">التتبع</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredShopifyOnly.map((item) => (
                        <tr key={item.sku} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-indigo-700">{item.sku}</td>
                          <td className="py-2 px-3 text-slate-700">
                            {item.productTitle} — {item.variantTitle}
                          </td>
                          <td className="py-2 px-3 text-center font-bold">{item.shopifyQty ?? "—"}</td>
                          <td className="py-2 px-3 text-center">{item.tracked ? "مفعل" : "معطل"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-900 text-white sticky top-0">
                      <tr>
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3">الصنف</th>
                        <th className="py-2.5 px-3 text-center">السيستم (WMS)</th>
                        <th className="py-2.5 px-3 text-center">شوبيفاي</th>
                        <th className="py-2.5 px-3 text-center">الفرق</th>
                        <th className="py-2.5 px-3 text-center">الحالة</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredRows.map((row) => (
                        <tr key={row.sku} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono font-bold text-slate-900">{row.sku}</td>
                          <td className="py-2 px-3 text-slate-700">
                            {row.model} - {row.color} ({row.size})
                          </td>
                          <td className="py-2 px-3 text-center font-black text-emerald-700">{row.wmsQty}</td>
                          <td className="py-2 px-3 text-center font-bold text-slate-700">{row.shopifyQty ?? "—"}</td>
                          <td className="py-2 px-3 text-center font-mono font-bold">
                            {row.diff === null ? "—" : row.diff > 0 ? `+${row.diff}` : row.diff}
                          </td>
                          <td className="py-2 px-3 text-center">
                            {row.status === "MATCH" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                <Check className="w-3 h-3" /> متطابق
                              </span>
                            )}
                            {row.status === "NEEDS_SYNC" && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                <AlertTriangle className="w-3 h-3" /> يحتاج تحديث
                              </span>
                            )}
                            {row.status === "NOT_ON_SHOPIFY" && (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                غير موجود بشوبيفاي
                              </span>
                            )}
                            {row.status === "NOT_TRACKED" && (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                                تتبع معطل
                              </span>
                            )}
                            {row.status === "DUPLICATE_ON_SHOPIFY" && (
                              <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                SKU مكرر بشوبيفاي
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Sync History Log */}
        <div className="pt-2 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-slate-800">
            <History className="w-4 h-4 text-slate-500" />
            <span>سجل عمليات المطابقة السابقة مع شوبيفاي</span>
          </div>
          <div className="border border-slate-200 rounded-2xl overflow-hidden">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-100 text-slate-700 font-bold">
                <tr>
                  <th className="py-2 px-3">رقم العملية</th>
                  <th className="py-2 px-3">المسؤول</th>
                  <th className="py-2 px-3 text-center">إجمالي الأصناف</th>
                  <th className="py-2 px-3 text-center">تم تحديثها</th>
                  <th className="py-2 px-3 text-center">متطابقة مسبقاً</th>
                  <th className="py-2 px-3 text-center">غير مربوطة</th>
                  <th className="py-2 px-3 text-center">فشل</th>
                  <th className="py-2 px-3">التاريخ والوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {syncLogs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-6 text-center text-slate-400">
                      لا توجد عمليات مطابقة مسجلة حتى الآن
                    </td>
                  </tr>
                ) : (
                  syncLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-mono font-bold text-indigo-700">{log.sync_id}</td>
                      <td className="py-2 px-3 font-medium text-slate-800">{log.operator}</td>
                      <td className="py-2 px-3 text-center font-bold">{log.total_wms_skus}</td>
                      <td className="py-2 px-3 text-center font-black text-emerald-700">{log.updated_count}</td>
                      <td className="py-2 px-3 text-center text-slate-600">{log.already_synced_count}</td>
                      <td className="py-2 px-3 text-center text-amber-700">{log.not_on_shopify_count}</td>
                      <td className="py-2 px-3 text-center text-rose-600 font-bold">{log.failed_count}</td>
                      <td className="py-2 px-3 font-mono text-[11px] text-slate-500">{log.created_at}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Endpoints Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Webhook Endpoint */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-indigo-600 font-bold text-xs uppercase tracking-wider">
            <ShoppingCart className="w-4 h-4" />
            <span>رابط الويب هوك لاستقبال الطلبات (Order Created Webhook)</span>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            ضع هذا الرابط في متجرك (Shopify Notifications &gt; Webhooks أو WooCommerce Webhooks). يقوم السيستم بخصم المخزون فورياً عند إتمام العميل للطلب.
          </p>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-mono text-xs text-slate-800">
            <span className="flex-1 truncate">{webhookUrl}</span>
            <button
              onClick={() => copyToClipboard(webhookUrl, "webhook")}
              className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-700 text-[11px] font-bold flex items-center gap-1 transition"
            >
              {copiedKey === "webhook" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === "webhook" ? "تم النسخ" : "نسخ"}</span>
            </button>
          </div>
        </div>

        {/* Live Stock Feed */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-emerald-600 font-bold text-xs uppercase tracking-wider">
            <RefreshCw className="w-4 h-4" />
            <span>تغذية المخزون اللحظية (Live Stock JSON Feed)</span>
          </div>

          <p className="text-xs text-slate-500 leading-relaxed">
            رابط لتصدير أرصدة الأصناف ومواقع الأرفف لحظياً بصيغة JSON لمنع البيع الزائد (Overselling) على المتجر.
          </p>

          <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5 font-mono text-xs text-slate-800">
            <span className="flex-1 truncate">{stockFeedUrl}</span>
            <button
              onClick={() => copyToClipboard(stockFeedUrl, "feed")}
              className="px-2.5 py-1 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg text-slate-700 text-[11px] font-bold flex items-center gap-1 transition"
            >
              {copiedKey === "feed" ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === "feed" ? "تم النسخ" : "نسخ"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Webhook Simulator */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm space-y-4">
        <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
          محاكاة واختبار استقبال أوردر من المتجر (Test Store Webhook)
        </h3>

        {simResult && (
          <div
            className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2 ${
              simResult.isError ? "bg-rose-50 border-rose-200 text-rose-700" : "bg-emerald-50 border-emerald-200 text-emerald-800"
            }`}
          >
            {simResult.isError ? <AlertCircle className="w-4 h-4" /> : <CheckCircle className="w-4 h-4" />}
            <span>{simResult.text}</span>
          </div>
        )}

        <form onSubmit={handleSimulateWebhook} className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">رقم الأوردر التجريبي</label>
            <input
              type="text"
              value={testOrder}
              onChange={(e) => setTestOrder(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم العميل</label>
            <input
              type="text"
              value={testCustomer}
              onChange={(e) => setTestCustomer(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الصنف المطلوب</label>
            <select
              value={testSku}
              onChange={(e) => setTestSku(e.target.value)}
              className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {products.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.sku} ({p.good_stock} متاح)
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">الكمية</label>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={testQty}
                onChange={(e) => setTestQty(Math.max(1, Number(e.target.value)))}
                className="w-20 border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="submit"
                disabled={simulating}
                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{simulating ? "جاري الإرسال..." : "إرسال تجربة"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
