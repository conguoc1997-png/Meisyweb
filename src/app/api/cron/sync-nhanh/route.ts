export const dynamic = "force-dynamic";
export const maxDuration = 120;
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { syncProducts } from "@/lib/nhanh-sync";

// Vercel Cron gọi GET (kèm header Authorization: Bearer CRON_SECRET).
//  - Cron mỗi 5 phút: chỉ sync nếu webhook đã đánh dấu "nhanh_dirty" (không thì thoát ngay, gần như 0 CPU).
//  - Cron hằng ngày dùng ?force=1: luôn sync (lưới an toàn nếu lỡ webhook).
export async function GET(req: Request): Promise<NextResponse> {
  const auth = req.headers.get("authorization");
  if (!process.env.CRON_SECRET || auth !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const force = new URL(req.url).searchParams.get("force") === "1";
    const dirty = await prisma.appSettings.findUnique({ where: { key: "nhanh_dirty" } });
    if (!force && !dirty) return NextResponse.json({ ok: true, skipped: true });

    // Gọi thẳng hàm sync (không tự gọi lại qua HTTP — vì /api/nhanh/* đang yêu cầu đăng nhập)
    const res = await syncProducts();
    const data = await res.json();
    console.log("[cron/sync-nhanh]", new Date().toISOString(), data.message ?? data.error);

    // Chỉ xóa dấu nếu sync thành công và không có webhook mới đến trong lúc đang sync
    if (res.ok && dirty) {
      await prisma.appSettings.deleteMany({ where: { key: "nhanh_dirty", value: dirty.value } });
    }
    return NextResponse.json({ ok: res.ok, result: data });
  } catch (e) {
    console.error("[cron/sync-nhanh] error", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
