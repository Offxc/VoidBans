import { applicationAction } from "@/lib/application-routes";
import { retry } from "@/lib/applications";

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  return applicationAction(params.id, "applications.review", retry);
}
