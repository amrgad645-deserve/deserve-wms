import { NextResponse } from "next/server";
import db from "@/lib/db";
import {
  compareWmsWithShopify,
  getShopifyConfig,
  getShopifyConfigPublic,
  syncWmsToShopify,
} from "@/lib/shopify";

export const dynamic = "force-dynamic";

function validateConfigOrError() {
  const cfg = getShopifyConfig();
  if (!cfg.storeDomain) {
    return { ok: false as const, error: "يرجى إدخال رابط متجر شوبيفاي من إعدادات الربط أولاً" };
  }
  const hasCreds =
    cfg.authMode === "client_credentials"
      ? Boolean(cfg.clientId && cfg.clientSecret)
      : Boolean(cfg.accessToken);
  if (!hasCreds) {
    return {
      ok: false as const,
      error: "يرجى إدخال بيانات اعتماد شوبيفاي (Access Token أو Client ID/Secret) من إعدادات الربط أولاً",
    };
  }
  if (!cfg.locationId) {
    return {
      ok: false as const,
      error: "يرجى اختبار الاتصال واختيار موقع المخزن (Shopify Location) وحفظ الإعدادات أولاً",
    };
  }
  return { ok: true as const, cfg };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const action = searchParams.get("action") || "logs";

    if (action === "preview") {
      const check = validateConfigOrError();
      if (!check.ok) {
        return NextResponse.json({ success: false, error: check.error }, { status: 400 });
      }

      const comparison = await compareWmsWithShopify(check.cfg);
      return NextResponse.json({
        success: true,
        ...comparison,
        config: getShopifyConfigPublic(),
      });
    }

    const logs = db
      .prepare("SELECT * FROM shopify_sync_logs ORDER BY id DESC LIMIT 20")
      .all();

    return NextResponse.json({
      success: true,
      config: getShopifyConfigPublic(),
      logs,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const check = validateConfigOrError();
    if (!check.ok) {
      return NextResponse.json({ success: false, error: check.error }, { status: 400 });
    }

    let body: any = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const operator = String(body.operator || "").trim() || "مشرف المخزن";
    const skus = Array.isArray(body.skus) ? body.skus : undefined;

    const result = await syncWmsToShopify(check.cfg, operator, skus);

    return NextResponse.json({
      ...result,
      message:
        result.updatedItems.length > 0
          ? `تمت مطابقة ${result.updatedItems.length} صنف على شوبيفاي بنجاح (${result.syncId})`
          : `جميع الأصناف المربوطة متطابقة بالفعل مع شوبيفاي (${result.syncId})`,
      config: getShopifyConfigPublic(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
