export async function GET() {
  return Response.json(
    {
      ok: true,
      status: "healthy",
      timestamp: new Date().toISOString(),
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
