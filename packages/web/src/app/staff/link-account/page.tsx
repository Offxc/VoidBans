import { redirect } from "next/navigation";
import { getStaffPrincipal } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSiteIconUrl } from "@/lib/site-icon";
import { LinkAccountForm } from "@/components/LinkAccountForm";
import { Brand } from "@/components/Brand";
import { PART_OF_SITE, SiteShell } from "@/components/SiteShell";

export default async function LinkAccountPage() {
  const principal = await getStaffPrincipal();
  if (!principal) redirect("/staff/login");

  const staffUser = await prisma.staffUser.findUnique({ where: { discordId: principal.discordId } });
  if (staffUser?.minecraftUuid) redirect("/staff");

  const card = (
    <div className="vb-auth-card">
      {!PART_OF_SITE && <Brand iconUrl={await getSiteIconUrl()} />}
      <h1>Link your Minecraft account</h1>
      <LinkAccountForm />
    </div>
  );

  if (PART_OF_SITE) {
    return (
      <SiteShell>
        <div className="vb-auth-inline">{card}</div>
      </SiteShell>
    );
  }
  return <main className="vb-auth">{card}</main>;
}
