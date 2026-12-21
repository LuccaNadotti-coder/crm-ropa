export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ epoch: Date.now() }, {
    headers: { "Cache-Control": "no-store" },
  });
}
