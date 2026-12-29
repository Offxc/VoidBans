import { NextResponse } from "next/server";
import { getStaffPrincipal } from "@/lib/auth";
import { withBase } from "@/lib/base";
import { staffTabs } from "@/lib/staff-tabs";

export const dynamic = "force-dynamic";

/**
 * Whether the signed-in person is staff, so the rest of the website can show
 * them a link to the staff panel, and which of its pages they may open. No CORS
 * headers: only the same address can read it.
 */
export async function GET() {
  const principal = await getStaffPrincipal();
  const tabs = principal ? (await staffTabs(principal)).map((t) => ({ href: withBase(t.href), label: t.label })) : [];
  return NextResponse.json({ staff: principal !== null, tabs }, { headers: { "Cache-Control": "no-store" } });
}
