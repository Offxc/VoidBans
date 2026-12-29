import { requireOwner } from "@/lib/require-owner";
import { getPanelState } from "@/lib/apply-panel";
import { ApplyPanelEditor } from "@/components/ApplyPanelEditor";
import { PageHeader } from "@/components/PageHeader";

export const dynamic = "force-dynamic";

export default async function ApplyMessagePage() {
  await requireOwner();

  return (
    <div>
      <PageHeader title="Apply message" meta="The Discord message with the button people press to apply." />
      <ApplyPanelEditor initial={await getPanelState()} />
    </div>
  );
}
