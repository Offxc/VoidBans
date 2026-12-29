import { NextResponse } from "next/server";
import { getStaffPrincipal } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * Whether the signed-in person is staff, so the rest of the website can show
 * them a link to the staff panel. No CORS headers: only the same address can read it.
 */
export async function GET() {
  const principal = await getStaffPrincipal();
  return NextResponse.json({ staff: principal !== null }, { headers: { "Cache-Control": "no-store" } });
}
