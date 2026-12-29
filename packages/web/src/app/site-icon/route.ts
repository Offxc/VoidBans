import { getSiteIconUrl } from "@/lib/site-icon";

// The owner's own icon, for a site at its own address. Served from here rather
// than redirected to postimages, which not every browser follows for a favicon.
export const dynamic = "force-dynamic";

export async function GET() {
  const iconUrl = await getSiteIconUrl();
  // Nothing configured: the browser falls back to its own default.
  if (!iconUrl) return new Response(null, { status: 404 });

  const upstream = await fetch(iconUrl);
  if (!upstream.ok || !upstream.body) return new Response(null, { status: 404 });

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/png",
      "Cache-Control": "public, max-age=300",
    },
  });
}
