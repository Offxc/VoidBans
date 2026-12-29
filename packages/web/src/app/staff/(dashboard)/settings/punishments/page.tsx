import { prisma } from "@/lib/prisma";
import { requireOwner } from "@/lib/require-owner";
import { getPunishmentModes } from "@/lib/punishment-modes";
import { AppealQuestionEditor } from "@/components/AppealQuestionEditor";
import { PageHeader } from "@/components/PageHeader";
import { PunishmentModesEditor } from "@/components/PunishmentModesEditor";
import { SettingSection } from "@/components/SettingSection";

export default async function PunishmentSetupPage() {
  await requireOwner();

  const [modes, questions] = await Promise.all([getPunishmentModes(), prisma.appealQuestion.findMany({ orderBy: { sortOrder: "asc" } })]);

  return (
    <div>
      <PageHeader title="Punishment setup" meta="How staff give reasons, and what an appeal asks." />
      <div className="vb-settings">
        <SettingSection title="Punishing" desc="Which ways staff can fill in a punishment reason. Manual is always available.">
          <PunishmentModesEditor templatesEnabled={modes.templatesEnabled} rulesEnabled={modes.rulesEnabled} />
        </SettingSection>

        <SettingSection title="Appeal questions" desc="Shown to players on the appeal form.">
          <AppealQuestionEditor
            questions={questions.map((q) => ({
              id: q.id.toString(),
              prompt: q.prompt,
              required: q.required,
              active: q.active,
              sortOrder: q.sortOrder,
            }))}
          />
        </SettingSection>
      </div>
    </div>
  );
}
