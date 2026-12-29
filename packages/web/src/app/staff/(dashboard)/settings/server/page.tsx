import { requireOwner } from "@/lib/require-owner";
import { isVulcanIntegrationEnabled } from "@/lib/integrations";
import { APP_VERSION } from "@/lib/version";
import { IntegrationsEditor } from "@/components/IntegrationsEditor";
import { PageHeader } from "@/components/PageHeader";
import { PluginConnection } from "@/components/PluginConnection";
import { SettingSection } from "@/components/SettingSection";

export default async function ServerSettingsPage() {
  await requireOwner();
  const vulcanEnabled = await isVulcanIntegrationEnabled();

  return (
    <div>
      <PageHeader title="Server" meta={`Site v${APP_VERSION}`} />
      <div className="vb-settings">
        <SettingSection title="Plugin connection" desc="Servers running the plugin against this database. Each reports in every 30 seconds.">
          <div style={{ overflowX: "auto" }}>
            <PluginConnection />
          </div>
        </SettingSection>

        <SettingSection title="Integrations" desc="Turning one off hides it everywhere without deleting recorded data.">
          <IntegrationsEditor vulcanEnabled={vulcanEnabled} />
        </SettingSection>
      </div>
    </div>
  );
}
