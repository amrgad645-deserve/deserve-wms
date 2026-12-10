import { NextResponse } from "next/server";
import {
  fetchShopifyLocations,
  getShopifyConfigPublic,
  mergeWithSavedConfig,
  saveShopifyConfig,
} from "@/lib/shopify";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({
      success: true,
      config: getShopifyConfigPublic(),
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();

    if (body.action === "test") {
      const testConfig = mergeWithSavedConfig({
        storeDomain: body.storeDomain,
        authMode: body.authMode,
        accessToken: body.accessToken,
        clientId: body.clientId,
        clientSecret: body.clientSecret,
        locationId: body.locationId,
        locationName: body.locationName,
        apiVersion: body.apiVersion,
      });

      const locations = await fetchShopifyLocations(testConfig);
      return NextResponse.json({
        success: true,
        locations,
        message: `تم الاتصال بمتجر (${testConfig.storeDomain}) بنجاح! تم العثور على (${locations.length}) موقع مخزن.`,
      });
    }

    saveShopifyConfig({
      storeDomain: body.storeDomain,
      authMode: body.authMode,
      accessToken: body.accessToken,
      clientId: body.clientId,
      clientSecret: body.clientSecret,
      locationId: body.locationId,
      locationName: body.locationName,
      apiVersion: body.apiVersion,
    });

    return NextResponse.json({
      success: true,
      config: getShopifyConfigPublic(),
      message: "تم حفظ إعدادات ربط شوبيفاي بنجاح",
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 400 });
  }
}
