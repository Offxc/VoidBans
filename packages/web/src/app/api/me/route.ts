import { NextResponse } from "next/server";
import { getStaffPrincipal } from "@/lib/auth";
import { withBase } from "@/lib/base";
import { staffMenu } from "@/lib/staff-menu";

export const dynamic = "force-dynamic";

/**
 * Whether the signed-in person is staff, so the rest of the website can show
 * them a link to the staff panel, and what is in its sidebar. No CORS headers:
 * only the same address can read it.
 */
export async function GET() {
  const principal = await getStaffPrincipal();
  const menu = principal
    ? (await staffMenu(principal)).map((group) => ({
        label: group.label,
        items: group.items.map((item) => ({ ...item, href: withBase(item.href) })),
      }))
    : [];
  // The same pages as one flat list, which suggestion boards older than 0.5.2 read.
  const tabs = menu.flatMap((group) => group.items.map(({ href, label }) => ({ href, label })));
  return NextResponse.json({ staff: principal !== null, menu, tabs }, { headers: { "Cache-Control": "no-store" } });
}
