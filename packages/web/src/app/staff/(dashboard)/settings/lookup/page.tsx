import { requireOwner } from "@/lib/require-owner";
import { getServerInfo } from "@/lib/server-info";
import { getSiteIconUrl } from "@/lib/site-icon";
import { PART_OF_SITE } from "@/components/SiteShell";
import { PageHeader } from "@/components/PageHeader";
import { ServerInfoEditor } from "@/components/ServerInfoEditor";
import { SettingSection } from "@/components/SettingSection";
import { SiteIconEditor } from "@/components/SiteIconEditor";

export default async function LookupPageSettings() {
  await requireOwner();
  const server = await getServerInfo();

  return (
    <div>
      <PageHeader title="Lookup page" meta="The public page where players look up a punishment and appeal." />
      <div className="vb-settings">
        <SettingSection title="Server details" desc="Shown to players on that page. Leave a field blank to hide it.">
          <ServerInfoEditor name={server.name} address={server.address} discordInvite={server.discordInvite} />
        </SettingSection>

        {/* As part of another website, that website's icon is used everywhere. */}
        {!PART_OF_SITE && (
          <SettingSection title="Site icon" desc="A direct i.postimg.cc image link, 256×256 preferred.">
            <SiteIconEditor iconUrl={await getSiteIconUrl()} />
          </SettingSection>
        )}
      </div>
    </div>
  );
}
