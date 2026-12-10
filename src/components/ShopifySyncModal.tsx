"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Globe,
  Settings,
  ArrowUpDown,
  Search,
  ExternalLink,
  Check,
  AlertTriangle,
} from "lucide-react";
import {
  ShopifyCompareRow,
  ShopifyConfigPublic,
  ShopifyLocation,
  ShopifyOnlyRow,
} from "@/lib/types";
import OperatorSelect from "@/components/OperatorSelect";

interface ShopifySyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSyncComplete?: (message: string) => void;
}

interface ComparisonSummary {
  totalWms: number;
  matched: number;
  needsSync: number;
  notOnShopify: number;
  notTracked: number;
  duplicateOnShopify: number;
  onlyOnShopifyCount: number;
}

export default function ShopifySyncModal({
  isOpen,
  onClose,
  onSyncComplete,
}: ShopifySyncModalProps) {
  const [config, setConfig] = useState<ShopifyConfigPublic | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  // Settings form state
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

  // Sync & preview state
  const [operator, setOperator] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [rows, setRows] = useState<ShopifyCompareRow[]>([]);
  const [onlyOnShopify, setOnlyOnShopify] = useState<ShopifyOnlyRow[]>([]);
  const [summary, setSummary] = useState<ComparisonSummary | null>(null);
  const [filterTab, setFilterTab] = useState<
    "ALL" | "NEEDS_SYNC" | "MATCH" | "NOT_ON_SHOPIFY" | "ONLY_ON_SHOPIFY"
  >("NEEDS_SYNC");
  const [searchQuery, setSearchQuery] = useState("");
  const [banner, setBanner] = useState<{ text: string; isError?: boolean } | null>(null);
  const [syncReport, setSyncReport] = useState<{
    syncId: string;
    updatedItems: { sku: string; fromQty: number | null; toQty: number }[];
    errors: string[];
  } | null>(null);

  const loadConfig = async () => {
    try {
      const res = await fetch("/api/shopify/config");
      const data = await res.json();
      if (data.success && data.config) {
        const cfg: ShopifyConfigPublic = data.config;
        setConfig(cfg);
        setStoreDomain(cfg.storeDomain || "");
        setAuthMode(cfg.authMode || "token");
        setClientId(cfg.clientId || "");
        setLocationId(cfg.locationId || "");
        setLocationName(cfg.locationName || "");
        setAccessToken("");
        setClientSecret("");
        if (!cfg.isConfigured) {
          setShowSettings(true);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setBanner(null);
      setSyncReport(null);
      loadConfig();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTestConnection = async () => {
    try {
      setTestingConn(true);
      setBanner(null);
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
      setBanner({ text: data.message, isError: false });
    } catch (err: any) {
      setBanner({ text: err.message || "فشل اختبار الاتصال بشوبيفاي", isError: true });
    } finally {
      setTestingConn(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingCfg(true);
      setBanner(null);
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
      setShowSettings(false);
      setBanner({ text: data.message, isError: false });
    } catch (err: any) {
      setBanner({ text: err.message || "فشل حفظ الإعدادات", isError: true });
    } finally {
      setSavingCfg(false);
    }
  };

  const handlePreview = async () => {
    try {
      setPreviewLoading(true);
      setBanner(null);
      setSyncReport(null);
      const res = await fetch("/api/shopify/sync?action=preview");
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setRows(data.rows || []);
      setOnlyOnShopify(data.onlyOnShopify || []);
      setSummary(data.summary || null);
      if (data.config) setConfig(data.config);
      if ((data.summary?.needsSync || 0) > 0) {
        setFilterTab("NEEDS_SYNC");
      } else {
        setFilterTab("ALL");
      }
    } catch (err: any) {
      setBanner({ text: err.message || "تعذر فحص المخزون على شوبيفاي", isError: true });
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleRunSync = async () => {
    const confirmText = summary
      ? `سيتم تحديث مخزون (${summary.needsSync}) صنف على متجر شوبيفاي (${config?.storeDomain}) ليطابق الرصيد المتاح في السيستم.\n\nهل تريد المتابعة؟`
      : `سيتم فحص جميع الأصناف وتحديث أرصدة متجر شوبيفاي (${config?.storeDomain}) فوراً لتطابق أرصدة السيستم.\n\nهل تريد المتابعة؟`;

    if (!window.confirm(confirmText)) return;

    try {
      setSyncLoading(true);
      setBanner(null);
      const res = await fetch("/api/shopify/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operator: operator || "مشرف المخزن" }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setSyncReport({
        syncId: data.syncId,
        updatedItems: data.updatedItems || [],
        errors: data.errors || [],
      });
      if (data.config) setConfig(data.config);
      setBanner({ text: data.message, isError: false });
      onSyncComplete?.(data.message);

      // Refresh comparison table to confirm MATCH state
      const prevRes = await fetch("/api/shopify/sync?action=preview");
      const prevData = await prevRes.json();
      if (prevData.success) {
        setRows(prevData.rows || []);
        setOnlyOnShopify(prevData.onlyOnShopify || []);
        setSummary(prevData.summary || null);
      }
    } catch (err: any) {
      setBanner({ text: err.message || "فشل تنفيذ المطابقة مع شوبيفاي", isError: true });
    } finally {
      setSyncLoading(false);
    }
  };

  const cleanSearch = searchQuery.trim().toLowerCase();
  const filteredRows = rows.filter((r) => {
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
      r.color.toLowerCase().includes(cleanSearch) ||
      (r.shopifyProductTitle || "").toLowerCase().includes(cleanSearch)
    );
  });

  const filteredShopifyOnly = onlyOnShopify.filter((r) => {
    if (!cleanSearch) return true;
    return (
      r.sku.toLowerCase().includes(cleanSearch) ||
      r.productTitle.toLowerCase().includes(cleanSearch) ||
      r.variantTitle.toLowerCase().includes(cleanSearch)
    );
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-5xl overflow-hidden shadow-2xl border border-slate-200 my-6 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-500/20 border border-indigo-400/30 rounded-2xl text-indigo-300">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-sm">مطابقة مخزون السيستم مع شوبيفاي (Daily Stock Sync)</h3>
                {config && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      config.isConfigured
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                        : "bg-amber-500/20 text-amber-300 border border-amber-400/30"
                    }`}
                  >
                    {config.isConfigured ? "متصل وجاهز" : "يتطلب إعداد الربط"}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                {config?.isConfigured
                  ? `المتجر: ${config.storeDomain} • المخزن: ${config.locationName || config.locationId}${
                      config.lastSyncAt
                        ? ` • آخر مطابقة: ${new Date(config.lastSyncAt).toLocaleString("ar-EG")}`
                        : ""
                    }`
                  : "يرجى إدخال بيانات متجر شوبيفاي وموقع المخزن للبدء في المطابقة الفورية"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 transition"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>{showSettings ? "إخفاء الإعدادات" : "إعدادات الربط"}</span>
            </button>
            <Link
              href="/integrations"
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1 transition"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>سجل المطابقات</span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-white/10 text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {banner && (
            <div
              className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                banner.isError
                  ? "bg-rose-50 border-rose-200 text-rose-700"
                  : "bg-emerald-50 border-emerald-200 text-emerald-800"
              }`}
            >
              {banner.isError ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{banner.text}</span>
            </div>
          )}

          {/* Inline Config Panel */}
          {showSettings && (
            <form
              onSubmit={handleSaveConfig}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-black text-xs text-slate-900">إعدادات الاتصال بمتجر شوبيفاي (Shopify Admin API)</h4>
                <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-200 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setAuthMode("token")}
                    className={`px-2.5 py-1 rounded-md transition ${
                      authMode === "token" ? "bg-indigo-600 text-white" : "text-slate-600"
                    }`}
                  >
                    Access Token (shpat_)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode("client_credentials")}
                    className={`px-2.5 py-1 rounded-md transition ${
                      authMode === "client_credentials"
                        ? "bg-indigo-600 text-white"
                        : "text-slate-600"
                    }`}
                  >
                    Client ID + Secret
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    رابط المتجر (Store Domain) *
                  </label>
                  <input
                    type="text"
                    value={storeDomain}
                    onChange={(e) => setStoreDomain(e.target.value)}
                    placeholder="deserve-eg.myshopify.com"
                    className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>

                {authMode === "token" ? (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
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
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                ) : (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Client ID *
                      </label>
                      <input
                        type="text"
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        placeholder="Shopify App Client ID"
                        className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Client Secret *
                      </label>
                      <input
                        type="password"
                        value={clientSecret}
                        onChange={(e) => setClientSecret(e.target.value)}
                        placeholder={
                          config?.hasClientSecret
                            ? `محفوظ (${config.clientSecretMasked})`
                            : "shpss_xxxxxxxxxxxxxxxx"
                        }
                        className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    موقع المخزن على شوبيفاي (Location) *
                  </label>
                  {locations.length > 0 ? (
                    <select
                      value={locationId}
                      onChange={(e) => {
                        setLocationId(e.target.value);
                        const found = locations.find((l) => l.id === e.target.value);
                        if (found) setLocationName(found.name);
                      }}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">اختر المخزن...</option>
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
                      placeholder="اضغط (اختبار وجلب المواقع) أو أدخل Location ID"
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  )}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingConn}
                    className="flex-1 py-2 px-3 bg-slate-800 hover:bg-slate-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
                  >
                    {testingConn ? "جاري الفحص..." : "اختبار وجلب المواقع"}
                  </button>
                  <button
                    type="submit"
                    disabled={savingCfg}
                    className="py-2 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-black transition disabled:opacity-50"
                  >
                    {savingCfg ? "حفظ..." : "حفظ"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Action Bar */}
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <OperatorSelect
              value={operator}
              onChange={setOperator}
              label="الموظف المسؤول عن المطابقة *"
            />

            <button
              type="button"
              onClick={handlePreview}
              disabled={previewLoading || syncLoading || !config?.isConfigured}
              className="py-2.5 px-4 bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <ArrowUpDown className={`w-4 h-4 text-indigo-600 ${previewLoading ? "animate-spin" : ""}`} />
              <span>{previewLoading ? "جاري الفحص..." : "فحص ومقارنة مع شوبيفاي (معاينة)"}</span>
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
                  ? "جاري المطابقة..."
                  : summary && summary.needsSync > 0
                  ? `مطابقة شوبيفاي بالسيستم الآن (${summary.needsSync})`
                  : "مطابقة شوبيفاي بالسيستم الآن"}
              </span>
            </button>
          </div>

          {/* Sync Completion Report */}
          {syncReport && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-black text-emerald-900">
                <span>
                  ✅ تقرير المطابقة ({syncReport.syncId}) — تم تحديث {syncReport.updatedItems.length} صنف
                </span>
                {syncReport.errors.length > 0 && (
                  <span className="text-rose-700">أخطاء: {syncReport.errors.length}</span>
                )}
              </div>
              {syncReport.updatedItems.length > 0 && (
                <div className="max-h-32 overflow-y-auto flex flex-wrap gap-1.5 pt-1">
                  {syncReport.updatedItems.map((it) => (
                    <span
                      key={it.sku}
                      className="px-2 py-1 rounded-lg bg-white border border-emerald-200 font-mono text-[10px] font-bold text-slate-800"
                    >
                      {it.sku}: {it.fromQty ?? "جديد"} ← {it.toQty}
                    </span>
                  ))}
                </div>
              )}
              {syncReport.errors.length > 0 && (
                <div className="text-[11px] text-rose-700 font-medium">
                  {syncReport.errors.join(" | ")}
                </div>
              )}
            </div>
          )}

          {/* Comparison Summary & Table */}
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
                <div className="max-h-80 overflow-y-auto">
                  {filterTab === "ONLY_ON_SHOPIFY" ? (
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-900 text-white sticky top-0">
                        <tr>
                          <th className="py-2.5 px-3">SKU على شوبيفاي</th>
                          <th className="py-2.5 px-3">اسم المنتج على شوبيفاي</th>
                          <th className="py-2.5 px-3 text-center">الرصيد بشوبيفاي</th>
                          <th className="py-2.5 px-3 text-center">التتبع</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredShopifyOnly.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-8 text-center text-slate-400">
                              لا توجد أصناف إضافية على شوبيفاي
                            </td>
                          </tr>
                        ) : (
                          filteredShopifyOnly.map((item) => (
                            <tr key={item.sku} className="hover:bg-slate-50">
                              <td className="py-2 px-3 font-mono font-bold text-indigo-700">{item.sku}</td>
                              <td className="py-2 px-3 text-slate-700">
                                {item.productTitle} — {item.variantTitle}
                              </td>
                              <td className="py-2 px-3 text-center font-bold">
                                {item.shopifyQty ?? "—"}
                              </td>
                              <td className="py-2 px-3 text-center">
                                {item.tracked ? "مفعل" : "غير مفعل"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  ) : (
                    <table className="w-full text-right text-xs">
                      <thead className="bg-slate-900 text-white sticky top-0">
                        <tr>
                          <th className="py-2.5 px-3">SKU</th>
                          <th className="py-2.5 px-3">الصنف</th>
                          <th className="py-2.5 px-3 text-center">رصيد السيستم (WMS)</th>
                          <th className="py-2.5 px-3 text-center">رصيد شوبيفاي</th>
                          <th className="py-2.5 px-3 text-center">الفرق</th>
                          <th className="py-2.5 px-3 text-center">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-400">
                              لا توجد أصناف مطابقة للفلتر المحدد
                            </td>
                          </tr>
                        ) : (
                          filteredRows.map((row) => (
                            <tr key={row.sku} className="hover:bg-slate-50">
                              <td className="py-2 px-3 font-mono font-bold text-slate-900">{row.sku}</td>
                              <td className="py-2 px-3 text-slate-700">
                                {row.model} - {row.color} ({row.size})
                              </td>
                              <td className="py-2 px-3 text-center font-black text-emerald-700">
                                {row.wmsQty}
                              </td>
                              <td className="py-2 px-3 text-center font-bold text-slate-700">
                                {row.shopifyQty ?? "—"}
                              </td>
                              <td className="py-2 px-3 text-center font-mono font-bold">
                                {row.diff === null ? (
                                  "—"
                                ) : row.diff === 0 ? (
                                  <span className="text-emerald-600">0</span>
                                ) : (
                                  <span className="text-amber-700">
                                    {row.diff > 0 ? `+${row.diff}` : row.diff}
                                  </span>
                                )}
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
                                    تتبع المخزون معطل
                                  </span>
                                )}
                                {row.status === "DUPLICATE_ON_SHOPIFY" && (
                                  <span className="inline-flex px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">
                                    SKU مكرر بشوبيفاي
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
