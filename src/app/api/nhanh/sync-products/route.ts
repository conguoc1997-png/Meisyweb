export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { syncProducts } from "@/lib/nhanh-sync";

export async function POST(): Promise<NextResponse> {
  return syncProducts();
}
