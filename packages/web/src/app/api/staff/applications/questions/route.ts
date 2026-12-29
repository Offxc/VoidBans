import { NextRequest, NextResponse } from "next/server";
import { denyAccess, recordAudit } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { MAX_QUESTIONS } from "@/lib/application-questions";
import { questionSchema } from "./schema";

export async function POST(req: NextRequest) {
  const principal = await getStaffPrincipal();
  if (!principal || !hasPermission(principal, "applications.questions")) return denyAccess(principal);

  const parsed = questionSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the question's length and type." }, { status: 400 });

  const existing = await prisma.applicationQuestion.aggregate({ _max: { sortOrder: true }, _count: true });
  if (existing._count >= MAX_QUESTIONS) {
    return NextResponse.json({ error: `There can be ${MAX_QUESTIONS} questions at most.` }, { status: 409 });
  }
  const question = await prisma.applicationQuestion.create({
    data: {
      ...parsed.data,
      // A box to agree to something that can be skipped means nothing.
      required: parsed.data.type === "AGREE" || parsed.data.required,
      sortOrder: (existing._max.sortOrder ?? 0) + 1,
    },
  });

  await recordAudit(principal, {
    action: "application_question.create",
    targetType: "application_question",
    targetId: question.id.toString(),
    details: { label: question.label },
  });
  return NextResponse.json({ id: question.id.toString() }, { status: 201 });
}
