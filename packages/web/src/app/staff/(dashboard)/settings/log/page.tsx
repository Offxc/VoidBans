import { requireOwner } from "@/lib/require-owner";
import { getDiscordWebhookConfig } from "@/lib/discord-webhook";
import { DiscordWebhookEditor } from "@/components/DiscordWebhookEditor";
import { PageHeader } from "@/components/PageHeader";
import { SettingSection } from "@/components/SettingSection";

export default async function DiscordLogPage() {
  await requireOwner();
  const webhook = await getDiscordWebhookConfig();

  return (
    <div>
      <PageHeader title="Discord log" meta="What gets posted to your staff channel as it happens." />
      <div className="vb-settings">
        <SettingSection title="Discord webhook" desc="Post events to a Discord channel. Leave the URL blank to turn it off.">
          <DiscordWebhookEditor url={webhook.url} events={webhook.events} />
        </SettingSection>
      </div>
    </div>
  );
}
