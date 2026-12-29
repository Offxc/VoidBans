import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { applicationAction } from "@/lib/application-routes";
import { decide } from "@/lib/applications";

const schema = z.union([
  z.object({ approve: z.literal(true) }),
  z.object({ approve: z.literal(false), reason: z.string().trim().min(1).max(500) }),
]);

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Give a reason of up to 500 characters." }, { status: 400 });
  const { data } = parsed;
  return applicationAction(params.id, "applications.review", (principal, id) =>
    decide(principal, id, data.approve, data.approve ? "" : data.reason),
  );
}
