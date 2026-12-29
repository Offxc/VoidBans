import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { buildAuditData, denyAccess } from "@/lib/audit";
import { getStaffPrincipal } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.union([
  z.object({ roleId: z.string().regex(/^\d{1,18}$/), allowed: z.boolean() }),
  z.object({ discordId: z.string().regex(/^\d{1,32}$/), allowed: z.boolean() }),
]);

/** The owner's choice of who may edit the application questions: a whole role, or one staff member. */
export async function POST(req: NextRequest) {
  const principal = await getStaffPrincipal();
  if (!principal?.isOwner) return denyAccess(principal);

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Not a valid choice." }, { status: 400 });
  const data = parsed.data;
  const { allowed } = data;

  if ("roleId" in data) {
    const role = await prisma.staffRole.findUnique({ where: { id: BigInt(data.roleId) } });
    if (!role) return NextResponse.json({ error: "No such role." }, { status: 404 });
    const grant = { roleId: role.id, permissionKey: "applications.questions" };
    await prisma.$transaction([
      allowed
        ? prisma.staffPermission.upsert({ where: { roleId_permissionKey: grant }, create: grant, update: {} })
        : prisma.staffPermission.deleteMany({ where: grant }),
      prisma.auditLog.create({
        data: buildAuditData(principal, {
          action: "application_question.access",
          targetType: "staff_role",
          targetId: data.roleId,
          details: { role: role.displayName, allowed },
        }),
      }),
    ]);
  } else {
    const person = await prisma.staffUser.findUnique({ where: { discordId: data.discordId } });
    if (!person) return NextResponse.json({ error: "No such staff member." }, { status: 404 });
    await prisma.$transaction([
      prisma.staffUser.update({ where: { discordId: person.discordId }, data: { canEditQuestions: allowed } }),
      prisma.auditLog.create({
        data: buildAuditData(principal, {
          action: "application_question.access",
          targetType: "staff_user",
          targetId: person.discordId,
          details: { name: person.username, allowed },
        }),
      }),
    ]);
  }

  return NextResponse.json({ ok: true });
}
