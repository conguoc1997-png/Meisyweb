export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Mỗi đơn Nhanh đều gửi webhook → trước đây mỗi đơn chạy 1 lần sync TOÀN BỘ sản phẩm (rất tốn CPU).
// Giờ chỉ sync nếu lần trước đã cách đủ SYNC_COOLDOWN_MS. Các lần sync sau vẫn lấy tồn kho mới nhất từ Nhanh.
const SYNC_COOLDOWN_MS = 5 * 60 * 1000;

async function shouldSync(): Promise<boolean> {
  const rows = await prisma.appSettings.findMany({ where: { key: { in: ["nhanh_last_sync", "nhanh_sync_started"] } } });
  const latest = Math.max(0, ...rows.map(r => Date.parse(r.value) || 0));
  if (Date.now() - latest < SYNC_COOLDOWN_MS) return false;
  const nowIso = new Date().toISOString();
  await prisma.appSettings.upsert({
    where: { key: "nhanh_sync_started" },
    update: { value: nowIso },
    create: { key: "nhanh_sync_started", value: nowIso },
  });
  return true;
}

// Nhanh.vn gửi webhook khi có đơn hàng / thay đổi tồn kho
// → tự động trigger sync-products

async function triggerSync() {
  try {
    const base = process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000";

    const res = await fetch(`${base}/api/nhanh/sync-products`, { method: "POST" });
    const data = await res.json() as { message?: string; error?: string };
    console.log("[Nhanh Webhook] Sync triggered:", data.message ?? data.error);
  } catch (e) {
    console.error("[Nhanh Webhook] Sync failed:", e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.text();
    console.log("[Nhanh Webhook] Event received:", body.slice(0, 200));

    // Trigger sync ngay (không await để trả về nhanh cho Nhanh.vn)
    // Nhanh.vn yêu cầu response trong vài giây, sync có thể lâu hơn
    if (await shouldSync()) triggerSync().catch(console.error);
    else console.log("[Nhanh Webhook] Bỏ qua sync (vừa sync < 5 phút)");

  } catch (e) {
    console.error("[Nhanh Webhook] Error:", e);
  }

  // Luôn trả 200 để Nhanh.vn không retry
  return NextResponse.json({ success: true }, { status: 200 });
}

// Nhanh.vn verify webhook bằng GET
export async function GET() {
  return NextResponse.json({ success: true }, { status: 200 });
}
