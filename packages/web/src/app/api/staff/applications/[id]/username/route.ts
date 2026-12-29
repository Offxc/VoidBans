import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { applicationAction } from "@/lib/application-routes";
import { answerRequest, changeUsername } from "@/lib/applications";

const edition = z.enum(["JAVA", "BEDROCK"]);
const schema = z.union([
  z.object({ edition, username: z.string().trim().min(1).max(32) }),
  z.object({ edition, accept: z.boolean() }),
]);

/** Staff set a new username, or answer the one the applicant asked for. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Not a valid username." }, { status: 400 });
  const { data } = parsed;
  return applicationAction(params.id, "applications.review", (principal, id) =>
    "username" in data
      ? changeUsername(principal, id, data.edition, data.username)
      : answerRequest(principal, id, data.edition, data.accept),
  );
}
