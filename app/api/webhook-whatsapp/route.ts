export async function POST(req: Request) {
  try {
    const body = await req.json();
    console.log("WEBHOOK RECEIVED:", body);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" }
    });

  } catch (error) {
    console.error("Erro no webhook:", error);
    return new Response(JSON.stringify({ error: "erro" }), { status: 500 });
  }
}

export async function GET() {
  return new Response(JSON.stringify({ status: "ok" }), { status: 200 });
}
