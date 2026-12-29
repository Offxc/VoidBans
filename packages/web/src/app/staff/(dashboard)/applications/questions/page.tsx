import Link from "next/link";
import { redirect } from "next/navigation";
import { recordDenied } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { MAX_QUESTIONS, type QuestionType } from "@/lib/application-questions";
import { PageHeader } from "@/components/PageHeader";
import { ApplicationQuestionsEditor } from "@/components/ApplicationQuestionsEditor";

export default async function ApplicationQuestionsPage() {
  const principal = await getStaffPrincipal();
  if (!principal || !hasPermission(principal, "applications.questions")) {
    await recordDenied(principal);
    redirect("/staff");
  }
  const questions = await prisma.applicationQuestion.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
  const canView = hasPermission(principal, "applications.view") || hasPermission(principal, "applications.review");

  return (
    <div>
      <PageHeader title="Application questions" meta={canView && <Link href="/staff/applications">All applications</Link>} />
      <p style={{ color: "var(--text-dim)", fontSize: 14, marginTop: 0, maxWidth: 560 }}>
        Asked in Discord after region, platform and username. Up to {MAX_QUESTIONS}. Changes apply within a few seconds, and
        applications already sent keep the wording they were asked.
      </p>
      <ApplicationQuestionsEditor
        questions={questions.map((q) => ({
          id: q.id.toString(),
          label: q.label,
          description: q.description ?? "",
          type: q.type as QuestionType,
          required: q.required,
        }))}
      />
    </div>
  );
}
