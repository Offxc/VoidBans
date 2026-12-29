import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { denyAccess, recordAudit } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { questionSchema } from "../schema";

const patchSchema = z.union([z.object({ move: z.enum(["up", "down"]) }), questionSchema]);
const missing = () => NextResponse.json({ error: "No such question." }, { status: 404 });

async function editor() {
  const principal = await getStaffPrincipal();
  return { principal, allowed: principal !== null && hasPermission(principal, "applications.questions") };
}

async function find(id: string) {
  return /^\d{1,18}$/.test(id) ? prisma.applicationQuestion.findUnique({ where: { id: BigInt(id) } }) : null;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const { principal, allowed } = await editor();
  if (!principal || !allowed) return denyAccess(principal);
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Check the question's length and type." }, { status: 400 });
  const question = await find(params.id);
  if (!question) return missing();

  const { data } = parsed;
  if ("move" in data) {
    const all = await prisma.applicationQuestion.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }] });
    const from = all.findIndex((q) => q.id === question.id);
    const to = from + (data.move === "up" ? -1 : 1);
    if (to < 0 || to >= all.length) return NextResponse.json({ ok: true });
    [all[from], all[to]] = [all[to]!, all[from]!];
    await prisma.$transaction(all.map((q, i) => prisma.applicationQuestion.update({ where: { id: q.id }, data: { sortOrder: i + 1 } })));
  } else {
    await prisma.applicationQuestion.update({
      where: { id: question.id },
      data: { ...data, required: data.type === "AGREE" || data.required },
    });
  }

  await recordAudit(principal, {
    action: "application_question.update",
    targetType: "application_question",
    targetId: params.id,
    details: "move" in data ? { label: question.label, moved: data.move } : { label: data.label },
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const { principal, allowed } = await editor();
  if (!principal || !allowed) return denyAccess(principal);
  const question = await find(params.id);
  if (!question) return missing();

  await prisma.applicationQuestion.delete({ where: { id: question.id } });
  await recordAudit(principal, {
    action: "application_question.delete",
    targetType: "application_question",
    targetId: params.id,
    details: { label: question.label },
  });
  return NextResponse.json({ ok: true });
}
