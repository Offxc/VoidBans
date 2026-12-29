import { NextResponse } from "next/server";
import { denyAccess } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission, type PermissionKey, type StaffPrincipal } from "@/lib/permissions";
import type { Result } from "@/lib/applications";

/** Runs one staff action on one application, after checking who is asking. */
export async function applicationAction(
  id: string,
  permission: PermissionKey,
  action: (principal: StaffPrincipal, id: bigint) => Promise<Result>,
): Promise<NextResponse> {
  const principal = await getStaffPrincipal();
  if (!principal || !hasPermission(principal, permission)) return denyAccess(principal);
  if (!/^\d{1,18}$/.test(id)) return NextResponse.json({ error: "No such application." }, { status: 404 });
  const result = await action(principal, BigInt(id));
  return result.ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: result.error }, { status: result.status });
}
