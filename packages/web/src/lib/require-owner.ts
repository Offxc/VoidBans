import { redirect } from "next/navigation";
import { recordDenied } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";

/**
 * Settings are owner-only, not permission-gated: role edits there can grant any
 * permission to anyone, so only the owner identity (tied to a Discord ID, not a
 * reassignable role) is trusted with them. Each settings page calls this itself.
 */
export async function requireOwner() {
  const principal = await getStaffPrincipal();
  if (!principal?.isOwner) {
    await recordDenied(principal);
    redirect("/staff");
  }
  return principal;
}
