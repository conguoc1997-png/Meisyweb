export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Nhanh.vn gửi webhook khi có đơn hàng / thay đổi tồn kho.
// Webhook KHÔNG sync trực tiếp (rất tốn CPU) — chỉ đánh dấu "có thay đổi".
// Cron /api/cron/sync-nhanh (mỗi 5 phút) thấy dấu này thì mới sync 1 lần.
async function markDirty() {
  const nowIso = new Date().toISOString();
  await prisma.appSettings.upsert({
    where: { key: "nhanh_dirty" },
    update: { value: nowIso },
    create: { key: "nhanh_dirty", value: nowIso },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.text();
    console.log("[Nhanh Webhook] Event received:", body.slice(0, 200));
    await markDirty();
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
