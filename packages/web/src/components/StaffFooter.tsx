import Link from "next/link";
import { APP_VERSION } from "@/lib/version";

/** The staff panel's footer as part of the main site: one line, so the tools keep the screen. */
export function StaffFooter({ rulesEnabled }: { rulesEnabled: boolean }) {
  return (
    <footer className="vb-staff-foot">
      <span>© {new Date().getFullYear()} Void SMP</span>
      {rulesEnabled && <Link href="/rules">Rulebook</Link>}
      <Link href="/privacy">Ban site privacy</Link>
      <Link href="/terms">Ban site terms</Link>
      <span>VoidBans {APP_VERSION}</span>
      <span>Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.</span>
    </footer>
  );
}
