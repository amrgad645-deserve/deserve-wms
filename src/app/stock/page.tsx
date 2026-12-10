"use client";

import { useState, useEffect } from "react";
import {
  Package,
  Search,
  Download,
  Filter,
  RefreshCw,
  CheckCircle2,
  Tag,
  MapPin,
  Check,
  Edit,
  X,
  AlertCircle,
  Layers,
  Shield,
  Plus,
  Trash2,
  Sparkles,
  FileSpreadsheet,
} from "lucide-react";
import Link from "next/link";
import * as XLSX from "xlsx";
import { Product } from "@/lib/types";
import OperatorSelect from "@/components/OperatorSelect";
import ExcelImportModal from "@/components/ExcelImportModal";
import ShopifySyncModal from "@/components/ShopifySyncModal";


export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [selectedModel, setSelectedModel] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"" | "sets" | "singles" | "covers">("");
  const [loading, setLoading] = useState(true);
  const [editingBinSku, setEditingBinSku] = useState<string | null>(null);
  const [binInput, setBinInput] = useState("");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [isExcelOpen, setIsExcelOpen] = useState(false);
  const [isShopifyOpen, setIsShopifyOpen] = useState(false);


  // Manual Stock Adjustment Modal State
  const [adjustProduct, setAdjustProduct] = useState<Product | null>(null);
  const [adjustGood, setAdjustGood] = useState<number>(0);
  const [adjustDef, setAdjustDef] = useState<number>(0);
  const [adjustReason, setAdjustReason] = useState<string>("تصحيح خطأ جرد");
  const [adjustOperator, setAdjustOperator] = useState<string>("");
  const [adjustLoading, setAdjustLoading] = useState(false);
  const [adjustError, setAdjustError] = useState<string | null>(null);

  // Edit SKU / Barcode Modal State
  const [editSkuProduct, setEditSkuProduct] = useState<Product | null>(null);
  const [editNewSku, setEditNewSku] = useState("");
  const [editNewBarcode, setEditNewBarcode] = useState("");
  const [editSkuReason, setEditSkuReason] = useState("");
  const [editSkuOperator, setEditSkuOperator] = useState("");
  const [editSkuLoading, setEditSkuLoading] = useState(false);
  const [editSkuError, setEditSkuError] = useState<string | null>(null);

  // Add Product / Model / Color Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<"set" | "single">("set");
  const [newModelSelect, setNewModelSelect] = useState("");
  const [newCustomModel, setNewCustomModel] = useState("");
  const [newColorSelect, setNewColorSelect] = useState("");
  const [newCustomColor, setNewCustomColor] = useState("");
  const [newSizeSelect, setNewSizeSelect] = useState("21 INCH");
  const [newCustomSize, setNewCustomSize] = useState("");
  const [newSku, setNewSku] = useState("");
  const [skuManuallyEdited, setSkuManuallyEdited] = useState(false);
  const [setSkus, setSetSkus] = useState({
    small: "",
    medium: "",
    large: "",
    set: "",
  });
  const [newBarcode, setNewBarcode] = useState("");
  const [newBinLocation, setNewBinLocation] = useState("UNASSIGNED");
  const [newGoodStock, setNewGoodStock] = useState(0);
  const [newDefectiveStock, setNewDefectiveStock] = useState(0);
  const [setTemplate, setSetTemplate] = useState<"21_25_29" | "20_24_28">("21_25_29");
  const [addOperator, setAddOperator] = useState("");
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (selectedModel) params.set("model", selectedModel);
      if (statusFilter) params.set("status", statusFilter);
      if (categoryFilter) params.set("category", categoryFilter);

      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      if (data.success) {
        setProducts(data.products);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, [search, selectedModel, statusFilter, categoryFilter]);

  const handleSaveBinLocation = async (sku: string) => {
    try {
      const res = await fetch("/api/products/bin-location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sku, bin_location: binInput }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMsg(data.message);
        setEditingBinSku(null);
        setTimeout(() => setStatusMsg(null), 3000);
        fetchProducts();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleOpenAdjust = (p: Product) => {
    setAdjustProduct(p);
    setAdjustGood(p.good_stock);
    setAdjustDef(p.defective_stock);
    setAdjustReason("تصحيح خطأ جرد");
    setAdjustError(null);
  };

  const handleSaveAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustProduct) return;

    try {
      setAdjustLoading(true);
      setAdjustError(null);
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: adjustProduct.sku,
          goodStock: adjustGood,
          defectiveStock: adjustDef,
          operator: adjustOperator,
          reason: adjustReason,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setStatusMsg(data.message);
      setAdjustProduct(null);
      setTimeout(() => setStatusMsg(null), 4000);
      fetchProducts();
    } catch (err: any) {
      setAdjustError(err.message || "حدث خطأ أثناء حفظ التعديل");
    } finally {
      setAdjustLoading(false);
    }
  };

  const handleOpenEditSku = (p: Product) => {
    setEditSkuProduct(p);
    setEditNewSku(p.sku);
    setEditNewBarcode(p.barcode || "");
    setEditSkuReason("");
    setEditSkuError(null);
  };

  const handleSaveEditSku = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editSkuProduct) return;

    const cleanNewSku = editNewSku.trim().toUpperCase();
    if (!cleanNewSku) {
      setEditSkuError("يرجى إدخال كود الصنف الجديد (SKU)");
      return;
    }

    try {
      setEditSkuLoading(true);
      setEditSkuError(null);
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rename_sku",
          oldSku: editSkuProduct.sku,
          newSku: cleanNewSku,
          newBarcode: editNewBarcode.trim(),
          operator: editSkuOperator,
          reason: editSkuReason.trim(),
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);

      setStatusMsg(data.message);
      setEditSkuProduct(null);
      setTimeout(() => setStatusMsg(null), 5000);
      fetchProducts();
    } catch (err: any) {
      setEditSkuError(err.message || "حدث خطأ أثناء تعديل كود الصنف");
    } finally {
      setEditSkuLoading(false);
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!window.confirm(`هل أنت متأكد من حذف الصنف (${p.sku} - ${p.model} ${p.color}) نهائياً من النظام؟`)) {
      return;
    }

    try {
      setLoading(true);
      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete", sku: p.sku }),
      });
      const data = await res.json();
      if (!data.success) {
        alert(data.error || "فشل حذف الصنف");
        return;
      }
      setStatusMsg(data.message);
      setTimeout(() => setStatusMsg(null), 4000);
      fetchProducts();
    } catch (e: any) {
      alert(e.message || "حدث خطأ أثناء الحذف");
    } finally {
      setLoading(false);
    }
  };

  const getEffectiveModel = () => {
    if (newModelSelect === "NEW") return newCustomModel.trim().toUpperCase();
    return newModelSelect.trim().toUpperCase();
  };

  const getEffectiveColor = () => {
    if (newColorSelect === "NEW") return newCustomColor.trim().toUpperCase();
    return newColorSelect.trim().toUpperCase();
  };

  const getEffectiveSize = () => {
    if (newSizeSelect === "CUSTOM") return newCustomSize.trim().toUpperCase();
    return newSizeSelect.trim().toUpperCase();
  };

  const regenerateSetSkus = (
    model: string,
    color: string,
    template: "21_25_29" | "20_24_28"
  ) => {
    const cleanMod =
      model.trim().toUpperCase().replace(" SET", "").replace(/[^A-Za-z0-9]/g, "").slice(0, 3) || "MOD";
    const cleanCol =
      color.trim().toUpperCase().replace(/[^A-Za-z0-9]/g, "").slice(0, 3) || "COL";
    const nums = template === "21_25_29" ? ["21", "25", "29"] : ["20", "24", "28"];

    setSetSkus({
      small: `${cleanMod}-${cleanCol}-${nums[0]}`,
      medium: `${cleanMod}-${cleanCol}-${nums[1]}`,
      large: `${cleanMod}-${cleanCol}-${nums[2]}`,
      set: `${cleanMod}-${cleanCol}-SET`,
    });
  };

  const updateSuggestedSkuAndBarcode = (
    model: string,
    color: string,
    size: string,
    force = false
  ) => {
    if (!model || !color) return;
    if (skuManuallyEdited && !force) return;
    const cleanMod = model.replace(" SET", "").replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase() || "MOD";
    const cleanCol = color.replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase() || "COL";

    let sizeCode = "21";
    if (size.includes("SET") || model.includes("SET")) {
      sizeCode = "SET";
    } else {
      const numMatch = size.match(/\d+/);
      sizeCode = numMatch ? numMatch[0] : size.replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase();
    }

    const sku = `${cleanMod}-${cleanCol}-${sizeCode}`;
    setNewSku(sku);
    setNewBarcode(`890${sku.replace(/[^A-Za-z0-9]/g, "")}`);
  };

  const handleOpenAddModal = () => {
    setIsAddOpen(true);
    setAddError(null);
    setAddMode("set");
    const initModel = models[0] || "FLOW";
    const initColor = existingColors[0] || "BLACK";
    setNewModelSelect(initModel);
    setNewCustomModel("");
    setNewColorSelect(initColor);
    setNewCustomColor("");
    setNewSizeSelect("21 INCH");
    setNewCustomSize("");
    setNewBinLocation("UNASSIGNED");
    setNewGoodStock(0);
    setNewDefectiveStock(0);
    setSkuManuallyEdited(false);

    updateSuggestedSkuAndBarcode(initModel, initColor, "21 INCH", true);
    regenerateSetSkus(initModel, initColor, setTemplate);
  };

  const handleSaveAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const effModel = getEffectiveModel();
    const effColor = getEffectiveColor();

    if (!effModel) {
      setAddError("يرجى اختيار أو كتابة اسم الموديل");
      return;
    }
    if (!effColor) {
      setAddError("يرجى اختيار أو كتابة لون الصنف");
      return;
    }

    setAddLoading(true);
    setAddError(null);

    try {
      const payloadProducts: any[] = [];

      if (addMode === "set") {
        const sizes = setTemplate === "21_25_29" ? ["21 INCH", "25 INCH", "29 INCH"] : ["20 INCH", "24 INCH", "28 INCH"];
        const enteredSetSkus = [
          setSkus.small.trim().toUpperCase(),
          setSkus.medium.trim().toUpperCase(),
          setSkus.large.trim().toUpperCase(),
          setSkus.set.trim().toUpperCase(),
        ];

        if (enteredSetSkus.some((s) => !s)) {
          setAddError("يرجى إدخال كود (SKU) لجميع المقاسات الـ 4 في الطقم");
          setAddLoading(false);
          return;
        }
        if (new Set(enteredSetSkus).size !== 4) {
          setAddError("يجب أن تكون أكواد الـ SKU الأربعة مختلفة وغير مكررة");
          setAddLoading(false);
          return;
        }

        for (let i = 0; i < sizes.length; i++) {
          const s = sizes[i];
          const sku = enteredSetSkus[i];
          payloadProducts.push({
            sku,
            model: effModel,
            color: effColor,
            size: s,
            barcode: `890${sku.replace(/[^A-Za-z0-9]/g, "")}`,
            binLocation: newBinLocation || "UNASSIGNED",
            goodStock: 0,
            defectiveStock: 0,
          });
        }

        const setSku = enteredSetSkus[3];
        payloadProducts.push({
          sku: setSku,
          model: effModel.endsWith("SET") ? effModel : `${effModel} SET`,
          color: effColor,
          size: "SET (3 PCS)",
          barcode: `890${setSku.replace(/[^A-Za-z0-9]/g, "")}`,
          binLocation: newBinLocation || "UNASSIGNED",
          goodStock: 0,
          defectiveStock: 0,
        });
      } else {
        const effSize = getEffectiveSize();
        if (!effSize) {
          setAddError("يرجى اختيار أو كتابة مقاس الصنف");
          setAddLoading(false);
          return;
        }

        const sku = newSku.trim().toUpperCase();
        if (!sku) {
          setAddError("يرجى إدخال كود الصنف (SKU)");
          setAddLoading(false);
          return;
        }

        payloadProducts.push({
          sku,
          model: effSize.includes("SET") && !effModel.includes("SET") ? `${effModel} SET` : effModel,
          color: effColor,
          size: effSize,
          barcode: newBarcode.trim() || `890${sku.replace(/[^A-Za-z0-9]/g, "")}`,
          binLocation: newBinLocation || "UNASSIGNED",
          goodStock: newGoodStock,
          defectiveStock: newDefectiveStock,
        });
      }

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          products: payloadProducts,
          operator: addOperator || "مشرف المخزن",
        }),
      });

      const data = await res.json();
      if (!data.success) {
        throw new Error(data.error || "فشل حفظ الصنف");
      }

      setStatusMsg(data.message);
      setIsAddOpen(false);
      setTimeout(() => setStatusMsg(null), 5000);
      fetchProducts();
    } catch (err: any) {
      setAddError(err.message || "حدث خطأ أثناء حفظ الصنف");
    } finally {
      setAddLoading(false);
    }
  };

  const exportToExcel = () => {
    const exportData = products.map((p) => {
      const isSet = p.sku.endsWith("-SET") || p.size.toUpperCase().includes("SET");
      return {
        "كود الصنف (SKU)": p.sku,
        "نوع الصنف": isSet ? "طقم كامل (3 قطع)" : p.model.includes("COVER") ? "كفر حماية" : "شنطة فردية",
        "الموديل (Model)": p.model,
        "اللون (Color)": p.color,
        "المقاس (Size)": p.size,
        "الباركود (Barcode)": p.barcode,
        "مكان الرف (Bin Location)": p.bin_location || "UNASSIGNED",
        "المتاح للبيع السليم (Good Stock)": p.good_stock,
        "المعزول التالف (Defective Stock)": p.defective_stock,
        "إجمالي القطع الفعلي": p.good_stock + p.defective_stock,
        "الوحدة": isSet ? "طقم" : "قطعة",
        "حالة المخزون": p.good_stock === 0 ? "نفد" : p.good_stock <= 3 ? "منخفض" : "متوفر",
      };
    });

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "DESERVE_Stock");
    XLSX.writeFile(wb, `DESERVE_Stock_Report_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const models = Array.from(new Set(products.map((p) => p.model.replace(" SET", ""))));
  const existingColors = Array.from(new Set(products.map((p) => p.color)));
  const totalGood = products.reduce((acc, p) => acc + p.good_stock, 0);
  const totalDef = products.reduce((acc, p) => acc + p.defective_stock, 0);
  const setsGood = products.filter((p) => p.sku.endsWith("-SET")).reduce((acc, p) => acc + p.good_stock, 0);
  const singlesGood = products.filter((p) => !p.sku.endsWith("-SET") && !p.model.includes("COVER")).reduce((acc, p) => acc + p.good_stock, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-slate-900 rounded-3xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-blue-500/20 border border-blue-500/30 rounded-2xl text-blue-400">
            <Package className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-black">كتالوج وأرصدة المخزون اللحظية (DESERVE Catalog)</h1>
            <p className="text-slate-400 text-xs">
              عرض تفصيلي لأرصدة الـ {products.length} صنفاً، إضافة موديلات وألوان جديدة، إدارة أماكن الأرفف (Bin Locations)، وتصدير الإكسيل
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-black rounded-xl transition shadow-lg shadow-blue-600/30"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة صنف / موديل جديد +</span>
          </button>

          <button
            onClick={fetchProducts}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </button>

          <button
            onClick={() => setIsShopifyOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black rounded-xl transition shadow-lg shadow-indigo-600/30 border border-indigo-400"
            title="فحص ومطابقة رصيد المخزون مع متجر شوبيفاي الآن"
          >
            <RefreshCw className="w-4 h-4" />
            <span>مطابقة شوبيفاي</span>
          </button>

          <button
            onClick={() => setIsExcelOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black rounded-xl transition shadow-lg shadow-emerald-500/25 border border-emerald-400"
            title="استيراد وتحديث الأرصدة مباشرة من ملف إكسيل"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>استيراد من إكسيل</span>
          </button>

          <button
            onClick={exportToExcel}
            className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition"
          >
            <Download className="w-4 h-4" />
            <span>تصدير إكسيل</span>
          </button>
        </div>
      </div>


      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setCategoryFilter("")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            categoryFilter === ""
              ? "bg-slate-900 text-white shadow-md font-black"
              : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span>جميع الأصناف ({products.length})</span>
        </button>

        <button
          onClick={() => setCategoryFilter("sets")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            categoryFilter === "sets"
              ? "bg-purple-600 text-white shadow-md shadow-purple-600/30 font-black"
              : "bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100"
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>الأطقم الكاملة فقط (17 طقم) 📦</span>
        </button>

        <button
          onClick={() => setCategoryFilter("singles")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            categoryFilter === "singles"
              ? "bg-blue-600 text-white shadow-md shadow-blue-600/30 font-black"
              : "bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
          }`}
        >
          <Package className="w-3.5 h-3.5" />
          <span>الشنط الفردية (21، 25، 29) 🧳</span>
        </button>

        <button
          onClick={() => setCategoryFilter("covers")}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            categoryFilter === "covers"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30 font-black"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          <span>الكفرات والحماية</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
          <input
            type="text"
            placeholder="ابحث بكلمة طقم، أو كود الصنف، أو المقاس، أو اللون (أسود، بيج، كحلي...)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pr-10 pl-4 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">جميع الموديلات والأطقم</option>
            <option value="ALL_SETS" className="font-bold text-purple-700">📦 جميع الأطقم الكاملة (17 طقم)</option>
            {models.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">جميع الحالات</option>
            <option value="healthy">متوفر (&gt; 3 قطع)</option>
            <option value="low">نواقص (1-3 قطع)</option>
            <option value="out">نفد من المخزن (0)</option>
            <option value="defective">يوجد به تالف</option>
          </select>
        </div>
      </div>

      {/* Summary Chips */}
      <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600">
        <span>الأصناف المعروضة: <strong className="text-slate-900">{products.length}</strong> SKU</span>
        <span>•</span>
        <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 border border-purple-200">
          الأطقم الكاملة المتاحة: <strong className="text-purple-950 font-black">{setsGood}</strong> طقم
        </span>
        <span>•</span>
        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
          الشنط الفردية المتاحة: <strong className="text-emerald-950 font-black">{singlesGood}</strong> قطعة
        </span>
        <span>•</span>
        <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
          إجمالي التالف: <strong className="text-amber-950 font-black">{totalDef}</strong> قطعة
        </span>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-900 text-white font-bold">
              <tr>
                <th className="py-3 px-4">كود الصنف (SKU)</th>
                <th className="py-3 px-4">الموديل (Model)</th>
                <th className="py-3 px-4">اللون (Color)</th>
                <th className="py-3 px-4">المقاس (Size)</th>
                <th className="py-3 px-4">الباركود (Barcode)</th>
                <th className="py-3 px-4 text-center">مكان الرف (Bin)</th>
                <th className="py-3 px-4 text-center bg-slate-800 text-emerald-400">المتاح للبيع (Good)</th>
                <th className="py-3 px-4 text-center bg-slate-800 text-amber-400">التالف (Defective)</th>
                <th className="py-3 px-4 text-center">الإجمالي</th>
                <th className="py-3 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    لا توجد أصناف مطابقة للبحث
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const total = p.good_stock + p.defective_stock;
                  const isEditingBin = editingBinSku === p.sku;
                  const isSet =
                    p.sku.endsWith("-SET") ||
                    p.size.toUpperCase().includes("SET") ||
                    p.model.toUpperCase().includes("SET");

                  return (
                    <tr
                      key={p.sku}
                      className={`transition ${
                        isSet
                          ? "hover:bg-purple-50/50 bg-purple-50/20 border-r-4 border-r-purple-600"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        <div className="flex items-center gap-1.5">
                          <span>{p.sku}</span>
                          <button
                            type="button"
                            onClick={() => handleOpenEditSku(p)}
                            className="p-1 rounded-md text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition"
                            title="تعديل كود الـ SKU أو الباركود"
                          >
                            <Edit className="w-3 h-3" />
                          </button>
                          {isSet && (
                            <span className="px-1.5 py-0.5 rounded bg-purple-600 text-white text-[9px] font-black">
                              طقم SET
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-bold text-slate-800">
                        {isSet ? (
                          <span className="text-purple-950 font-extrabold">{p.model}</span>
                        ) : (
                          p.model
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-700">{p.color}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {isSet ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200 text-[10px] font-black">
                            طقم كامل 3 قطع (21 + 25 + 29)
                          </span>
                        ) : (
                          p.size
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400">{p.barcode || "—"}</td>
                      <td className="py-3 px-4 text-center">
                        {isEditingBin ? (
                          <div className="flex items-center justify-center gap-1">
                            <input
                              type="text"
                              value={binInput}
                              onChange={(e) => setBinInput(e.target.value.toUpperCase())}
                              placeholder="A-01"
                              className="w-16 px-1.5 py-0.5 text-center font-mono font-bold border border-blue-400 rounded focus:outline-none"
                              autoFocus
                            />
                            <button
                              onClick={() => handleSaveBinLocation(p.sku)}
                              className="p-1 bg-emerald-600 text-white rounded hover:bg-emerald-500"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => setEditingBinSku(null)}
                              className="p-1 bg-slate-200 text-slate-700 rounded hover:bg-slate-300"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setEditingBinSku(p.sku);
                              setBinInput(p.bin_location === "UNASSIGNED" ? "" : p.bin_location || "");
                            }}
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2 py-0.5 rounded border border-dashed border-slate-300 hover:border-blue-500 hover:bg-blue-50 text-slate-700 transition"
                            title="اضغط لتعديل مكان الرف"
                          >
                            <MapPin className="w-2.5 h-2.5 text-blue-500" />
                            <span>{p.bin_location || "تحديد"}</span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center font-black text-sm bg-emerald-50/40 text-emerald-700">
                        {p.good_stock}{" "}
                        {isSet && <span className="text-[10px] font-bold text-emerald-600">طقم</span>}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-sm bg-amber-50/40 text-amber-700">
                        {p.defective_stock}{" "}
                        {isSet && <span className="text-[10px] font-bold text-amber-600">طقم</span>}
                      </td>
                      <td className="py-3 px-4 text-center font-bold text-slate-900">
                        {total}{" "}
                        {isSet && <span className="text-[10px] font-bold text-slate-600">طقم</span>}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenAdjust(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg font-bold text-[10px] transition"
                            title="تعديل رصيد الصنف مانيوال"
                          >
                            <Edit className="w-3 h-3" />
                            <span>تعديل</span>
                          </button>
                          <Link
                            href={`/labels`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-amber-100 hover:text-amber-900 text-slate-700 rounded-lg font-bold text-[10px] transition"
                            title="طباعة باركود واستيكر"
                          >
                            <Tag className="w-3 h-3" />
                            <span>استيكر</span>
                          </Link>
                          {total === 0 && (
                            <button
                              onClick={() => handleDeleteProduct(p)}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg font-bold text-[10px] transition"
                              title="حذف الصنف نهائياً من الكتالوج (متاح فقط للأصناف ذات الرصيد صفر)"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>حذف</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Product / Model / Color Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-200 my-8">
            <div className="p-5 bg-gradient-to-r from-slate-900 to-blue-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-500/20 rounded-xl border border-blue-400/30 text-blue-400">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-sm">إضافة صنف / موديل / لون جديد للكتالوج</h3>
                  <p className="text-[11px] text-slate-300">يتم إتاحته فوراً بجميع أقسام المخزن والباركود</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="p-1.5 rounded-xl hover:bg-white/10 text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="p-2 bg-slate-100 border-b border-slate-200 grid grid-cols-2 gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => setAddMode("set")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 ${
                  addMode === "set"
                    ? "bg-purple-600 text-white shadow-md font-black"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Layers className="w-4 h-4" />
                <span>طقم كامل 3 قطع + طقم (الأكثر شيوعاً) 📦</span>
              </button>

              <button
                type="button"
                onClick={() => setAddMode("single")}
                className={`py-2 px-3 rounded-xl transition flex items-center justify-center gap-1.5 ${
                  addMode === "single"
                    ? "bg-blue-600 text-white shadow-md font-black"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Package className="w-4 h-4" />
                <span>صنف / مقاس فردي واحد 🧳</span>
              </button>
            </div>

            <form onSubmit={handleSaveAddProduct} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {addError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{addError}</span>
                </div>
              )}

              {/* 1. Model Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  الموديل (Model) *
                </label>
                <select
                  value={newModelSelect}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewModelSelect(val);
                    const effectiveM = val === "NEW" ? newCustomModel : val;
                    updateSuggestedSkuAndBarcode(effectiveM, getEffectiveColor(), newSizeSelect);
                    regenerateSetSkus(effectiveM, getEffectiveColor(), setTemplate);
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {models.map((m) => (
                    <option key={m} value={m}>
                      موديل {m}
                    </option>
                  ))}
                  <option value="NEW" className="text-blue-600 font-black">
                    ➕ إضافة موديل جديد كلياً...
                  </option>
                </select>

                {newModelSelect === "NEW" && (
                  <div className="mt-2">
                    <input
                      type="text"
                      placeholder="اكتب اسم الموديل الجديد بالإنجليزية (مثال: ROYAL, APEX, HORIZON)"
                      value={newCustomModel}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewCustomModel(val);
                        updateSuggestedSkuAndBarcode(val, getEffectiveColor(), newSizeSelect);
                        regenerateSetSkus(val, getEffectiveColor(), setTemplate);
                      }}
                      className="w-full border-2 border-blue-400 rounded-xl px-3 py-2 text-xs font-bold text-blue-900 bg-blue-50/30 focus:outline-none"
                      required
                    />
                  </div>
                )}
              </div>

              {/* 2. Color Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  اللون (Color) *
                </label>
                <select
                  value={newColorSelect}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewColorSelect(val);
                    const effectiveC = val === "NEW" ? newCustomColor : val;
                    updateSuggestedSkuAndBarcode(getEffectiveModel(), effectiveC, newSizeSelect);
                    regenerateSetSkus(getEffectiveModel(), effectiveC, setTemplate);
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {existingColors.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="NEW" className="text-blue-600 font-black">
                    ➕ إضافة لون جديد غير موجود بالقائمة...
                  </option>
                </select>

                {newColorSelect === "NEW" && (
                  <div className="mt-2">
                    <input
                      type="text"
                      placeholder="اكتب اسم اللون بالإنجليزية (مثال: EMERALD GREEN, BURGUNDY, CHAMPAGNE)"
                      value={newCustomColor}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewCustomColor(val);
                        updateSuggestedSkuAndBarcode(getEffectiveModel(), val, newSizeSelect);
                        regenerateSetSkus(getEffectiveModel(), val, setTemplate);
                      }}
                      className="w-full border-2 border-blue-400 rounded-xl px-3 py-2 text-xs font-bold text-blue-900 bg-blue-50/30 focus:outline-none"
                      required
                    />
                  </div>
                )}
              </div>

              {/* Full Set Mode Options */}
              {addMode === "set" ? (
                <div className="space-y-4">
                  <div className="p-3 bg-purple-50 border border-purple-200 rounded-2xl space-y-3">
                    <label className="block text-xs font-black text-purple-950">
                      قالب مقاسات الطقم الكامل 📦
                    </label>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          setSetTemplate("21_25_29");
                          regenerateSetSkus(getEffectiveModel(), getEffectiveColor(), "21_25_29");
                        }}
                        className={`p-2.5 rounded-xl border text-right font-bold transition ${
                          setTemplate === "21_25_29"
                            ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                            : "bg-white text-slate-700 border-purple-200 hover:bg-purple-100/50"
                        }`}
                      >
                        <div className="text-[11px] opacity-80">النمط الشائع لـ DESERVE</div>
                        <div>21 + 25 + 29 + SET</div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSetTemplate("20_24_28");
                          regenerateSetSkus(getEffectiveModel(), getEffectiveColor(), "20_24_28");
                        }}
                        className={`p-2.5 rounded-xl border text-right font-bold transition ${
                          setTemplate === "20_24_28"
                            ? "bg-purple-600 text-white border-purple-600 shadow-sm"
                            : "bg-white text-slate-700 border-purple-200 hover:bg-purple-100/50"
                        }`}
                      >
                        <div className="text-[11px] opacity-80">النمط البديل</div>
                        <div>20 + 24 + 28 + SET</div>
                      </button>
                    </div>

                    <div className="pt-2 border-t border-purple-200/70 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-black text-purple-950">
                          أكواد الـ SKU للأصناف الـ 4 (قابلة للتعديل يدوياً قبل الإنشاء):
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            regenerateSetSkus(getEffectiveModel(), getEffectiveColor(), setTemplate)
                          }
                          className="text-[10px] font-bold text-purple-700 hover:underline"
                        >
                          توليد تلقائي
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-purple-900 mb-0.5">
                            مقاس {setTemplate === "21_25_29" ? "21" : "20"} (صغيرة)
                          </label>
                          <input
                            type="text"
                            value={setSkus.small}
                            onChange={(e) =>
                              setSetSkus((prev) => ({ ...prev, small: e.target.value.toUpperCase() }))
                            }
                            className="w-full border border-purple-300 rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 bg-white uppercase focus:outline-none focus:ring-2 focus:ring-purple-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-purple-900 mb-0.5">
                            مقاس {setTemplate === "21_25_29" ? "25" : "24"} (وسط)
                          </label>
                          <input
                            type="text"
                            value={setSkus.medium}
                            onChange={(e) =>
                              setSetSkus((prev) => ({ ...prev, medium: e.target.value.toUpperCase() }))
                            }
                            className="w-full border border-purple-300 rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 bg-white uppercase focus:outline-none focus:ring-2 focus:ring-purple-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-purple-900 mb-0.5">
                            مقاس {setTemplate === "21_25_29" ? "29" : "28"} (كبيرة)
                          </label>
                          <input
                            type="text"
                            value={setSkus.large}
                            onChange={(e) =>
                              setSetSkus((prev) => ({ ...prev, large: e.target.value.toUpperCase() }))
                            }
                            className="w-full border border-purple-300 rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 bg-white uppercase focus:outline-none focus:ring-2 focus:ring-purple-500"
                            required
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-purple-900 mb-0.5">
                            الطقم الكامل (SET)
                          </label>
                          <input
                            type="text"
                            value={setSkus.set}
                            onChange={(e) =>
                              setSetSkus((prev) => ({ ...prev, set: e.target.value.toUpperCase() }))
                            }
                            className="w-full border border-purple-300 rounded-lg px-2.5 py-1.5 font-mono text-xs font-bold text-slate-900 bg-white uppercase focus:outline-none focus:ring-2 focus:ring-purple-500"
                            required
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Single Product Mode Options */
                <div className="space-y-4">
                  {/* Size */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-1">
                      المقاس (Size) *
                    </label>
                    <select
                      value={newSizeSelect}
                      onChange={(e) => {
                        const val = e.target.value;
                        setNewSizeSelect(val);
                        const effectiveS = val === "CUSTOM" ? newCustomSize : val;
                        updateSuggestedSkuAndBarcode(getEffectiveModel(), getEffectiveColor(), effectiveS);
                      }}
                      className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="21 INCH">21 INCH (صغيرة كابينة)</option>
                      <option value="25 INCH">25 INCH (وسط)</option>
                      <option value="29 INCH">29 INCH (كبيرة)</option>
                      <option value="SET (3 PCS)">SET (3 PCS) - طقم 3 قطع</option>
                      <option value="20 INCH">20 INCH</option>
                      <option value="24 INCH">24 INCH</option>
                      <option value="28 INCH">28 INCH</option>
                      <option value="S">S (مقاس صغير لكفر أو إكسسوار)</option>
                      <option value="M">M (مقاس وسط لكفر أو إكسسوار)</option>
                      <option value="L">L (مقاس كبير لكفر أو إكسسوار)</option>
                      <option value="XL">XL (مقاس جامبو)</option>
                      <option value="CUSTOM">➕ مقاس مخصص يدوي...</option>
                    </select>

                    {newSizeSelect === "CUSTOM" && (
                      <div className="mt-2">
                        <input
                          type="text"
                          placeholder="اكتب المقاس (مثال: 32 INCH أو ONE SIZE)"
                          value={newCustomSize}
                          onChange={(e) => {
                            const val = e.target.value;
                            setNewCustomSize(val);
                            updateSuggestedSkuAndBarcode(getEffectiveModel(), getEffectiveColor(), val);
                          }}
                          className="w-full border-2 border-blue-400 rounded-xl px-3 py-2 text-xs font-bold text-blue-900 bg-blue-50/30 focus:outline-none"
                          required
                        />
                      </div>
                    )}
                  </div>

                  {/* SKU & Barcode Inputs */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-800">كود الصنف (SKU) *</label>
                        <button
                          type="button"
                          onClick={() => {
                            setSkuManuallyEdited(false);
                            updateSuggestedSkuAndBarcode(getEffectiveModel(), getEffectiveColor(), getEffectiveSize(), true);
                          }}
                          className="text-[10px] text-blue-600 hover:underline"
                        >
                          توليد تلقائي
                        </button>
                      </div>
                      <input
                        type="text"
                        value={newSku}
                        onChange={(e) => {
                          setSkuManuallyEdited(true);
                          setNewSku(e.target.value.toUpperCase());
                        }}
                        placeholder="FLW-BLK-28"
                        className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                        required
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-800">الباركود (Barcode)</label>
                        <button
                          type="button"
                          onClick={() => setNewBarcode(`890${newSku.replace(/[^A-Za-z0-9]/g, "")}`)}
                          className="text-[10px] text-blue-600 hover:underline"
                        >
                          توليد
                        </button>
                      </div>
                      <input
                        type="text"
                        value={newBarcode}
                        onChange={(e) => setNewBarcode(e.target.value)}
                        placeholder="890FLWBLK28"
                        className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                  </div>

                  {/* Opening Stocks */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-emerald-800 mb-1">
                        الرصيد الافتتاحي السليم
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newGoodStock}
                        onChange={(e) => setNewGoodStock(Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full border border-emerald-300 rounded-xl px-3 py-2 text-xs font-black text-emerald-900 bg-emerald-50/20 text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-amber-800 mb-1">
                        الرصيد الافتتاحي التالف
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newDefectiveStock}
                        onChange={(e) => setNewDefectiveStock(Math.max(0, parseInt(e.target.value) || 0))}
                        className="w-full border border-amber-300 rounded-xl px-3 py-2 text-xs font-black text-amber-900 bg-amber-50/20 text-center focus:outline-none focus:ring-2 focus:ring-amber-500"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Bin Location */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  مكان الرف المبدئي (Bin Location)
                </label>
                <input
                  type="text"
                  value={newBinLocation}
                  onChange={(e) => setNewBinLocation(e.target.value.toUpperCase())}
                  placeholder="A-01 أو UNASSIGNED"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Operator */}
              <OperatorSelect
                value={addOperator}
                onChange={setAddOperator}
                label="الموظف المسؤول عن الإضافة *"
              />

              <div className="flex gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={addLoading}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black shadow-lg shadow-blue-600/30 transition disabled:opacity-50"
                >
                  {addLoading
                    ? "جاري الحفظ والإنشاء..."
                    : addMode === "set"
                    ? "🚀 إنشاء الطقم ومقاساته الـ 4 فوراً"
                    : "💾 حفظ الصنف الجديد"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Stock Adjustment Modal */}
      {adjustProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit className="w-4 h-4 text-blue-400" />
                <h3 className="font-bold text-xs">تسوية وتعديل رصيد المخزون يدوياً</h3>
              </div>
              <button
                type="button"
                onClick={() => setAdjustProduct(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveAdjust} className="p-5 space-y-4">
              {adjustError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{adjustError}</span>
                </div>
              )}

              {/* Product Info Card */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
                <div className="font-mono font-bold text-slate-900">{adjustProduct.sku}</div>
                <div className="text-slate-600">
                  {adjustProduct.model} — {adjustProduct.color} ({adjustProduct.size})
                </div>
                <div className="text-[11px] text-slate-500 pt-1 flex gap-4">
                  <span>الرصيد السليم الحالي: <strong className="text-emerald-700 font-bold">{adjustProduct.good_stock}</strong></span>
                  <span>الرصيد التالف الحالي: <strong className="text-amber-700 font-bold">{adjustProduct.defective_stock}</strong></span>
                </div>
              </div>

              {/* New Good & Defective Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-emerald-800 mb-1">
                    الرصيد السليم الجديد *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={adjustGood}
                    onChange={(e) => setAdjustGood(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full border-2 border-emerald-300 rounded-xl px-3 py-2 text-sm font-black text-emerald-900 bg-emerald-50/30 focus:outline-none focus:ring-2 focus:ring-emerald-500 text-center"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-amber-800 mb-1">
                    الرصيد التالف الجديد *
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={adjustDef}
                    onChange={(e) => setAdjustDef(Math.max(0, parseInt(e.target.value) || 0))}
                    className="w-full border-2 border-amber-300 rounded-xl px-3 py-2 text-sm font-black text-amber-900 bg-amber-50/30 focus:outline-none focus:ring-2 focus:ring-amber-500 text-center"
                    required
                  />
                </div>
              </div>

              {/* Reason */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">سبب التسوية / التعديل *</label>
                <select
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="تصحيح خطأ جرد">تصحيح خطأ جرد</option>
                  <option value="عثور على قطع إضافية بالمخزن">عثور على قطع إضافية بالمخزن (+ زيادة)</option>
                  <option value="عجز أو فقدان أثناء المناولة">عجز أو فقدان أثناء المناولة (- نقص)</option>
                  <option value="تلف قطعة أثناء النقل">تلف قطعة أثناء النقل (تحويل لتالف)</option>
                  <option value="تسوية جردية معتمدة">تسوية جردية معتمدة من الإدارة</option>
                  <option value="تعديل يدوي آخر">تعديل يدوي آخر</option>
                </select>
              </div>

              {/* Operator */}
              <OperatorSelect
                value={adjustOperator}
                onChange={setAdjustOperator}
                label="الموظف المسؤول عن التعديل *"
              />

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAdjustProduct(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={adjustLoading}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black shadow-md transition disabled:opacity-50"
                >
                  {adjustLoading ? "جاري الحفظ..." : "حفظ التسوية وتحديث الرصيد"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit SKU / Barcode Modal */}
      {editSkuProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl w-full max-w-md overflow-hidden shadow-2xl border border-slate-200">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-cyan-400" />
                <h3 className="font-bold text-xs">تعديل كود الصنف (SKU) والباركود</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditSkuProduct(null)}
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditSku} className="p-5 space-y-4">
              {editSkuError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editSkuError}</span>
                </div>
              )}

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
                <div className="text-[11px] text-slate-500">الكود الحالي (SKU):</div>
                <div className="font-mono font-black text-slate-900 text-sm">{editSkuProduct.sku}</div>
                <div className="text-slate-600 font-medium">
                  {editSkuProduct.model} — {editSkuProduct.color} ({editSkuProduct.size})
                </div>
                <div className="text-[11px] text-slate-500 pt-1 flex gap-4">
                  <span>السليم: <strong className="text-emerald-700">{editSkuProduct.good_stock}</strong></span>
                  <span>التالف: <strong className="text-amber-700">{editSkuProduct.defective_stock}</strong></span>
                </div>
              </div>

              <div className="p-3 bg-cyan-50 border border-cyan-200 text-cyan-900 rounded-xl text-[11px] font-medium leading-relaxed">
                سيتم نقل جميع الحركات التاريخية وسجلات الصيانة والأرصدة تلقائياً إلى كود الـ SKU الجديد بدون فقدان أي بيانات.
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  كود الصنف الجديد (New SKU) *
                </label>
                <input
                  type="text"
                  value={editNewSku}
                  onChange={(e) => setEditNewSku(e.target.value.toUpperCase())}
                  className="w-full border-2 border-blue-300 rounded-xl px-3 py-2 font-mono text-xs font-black text-slate-900 uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="ELT-TRQ-21"
                  required
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-800">الباركود (Barcode)</label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditNewBarcode(`890${editNewSku.trim().toUpperCase().replace(/[^A-Za-z0-9]/g, "")}`)
                    }
                    className="text-[10px] font-bold text-blue-600 hover:underline"
                  >
                    توليد من الـ SKU الجديد
                  </button>
                </div>
                <input
                  type="text"
                  value={editNewBarcode}
                  onChange={(e) => setEditNewBarcode(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 font-mono text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">سبب التعديل (اختياري)</label>
                <input
                  type="text"
                  value={editSkuReason}
                  onChange={(e) => setEditSkuReason(e.target.value)}
                  placeholder="مثال: مطابقة كود شوبيفاي"
                  className="w-full border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <OperatorSelect
                value={editSkuOperator}
                onChange={setEditSkuOperator}
                label="الموظف المسؤول عن التعديل *"
              />

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditSkuProduct(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 transition"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={editSkuLoading}
                  className="flex-1 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black shadow-md transition disabled:opacity-50"
                >
                  {editSkuLoading ? "جاري الحفظ..." : "حفظ كود الـ SKU الجديد"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel Import Modal */}
      <ExcelImportModal
        isOpen={isExcelOpen}
        onClose={() => setIsExcelOpen(false)}
        onImportSuccess={(res) => {
          setStatusMsg(
            `تم استيراد الجرد بنجاح! تم تحديث ${res.totalUpdated} صنف (إجمالي السليم: ${res.totalGood}، إجمالي التالف: ${res.totalDef})`
          );
          fetchProducts();
        }}
      />

      {/* Shopify Daily Sync Modal */}
      <ShopifySyncModal
        isOpen={isShopifyOpen}
        onClose={() => setIsShopifyOpen(false)}
        onSyncComplete={(message) => {
          setStatusMsg(message);
          setTimeout(() => setStatusMsg(null), 6000);
        }}
      />
    </div>
  );
}