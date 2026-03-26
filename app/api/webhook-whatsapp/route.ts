export async function POST(req: Request) {
  try {
    const body = await req.json();
    console.log("WEBHOOK RECEIVED:", body);

    const msg = body?.data?.message?.conversation;
    const fromMe = body?.data?.key?.fromMe;
    const remoteJid = body?.data?.key?.remoteJid;

    // Só responder se não foi enviado pela própria instância
    if (!fromMe && msg) {
      console.log("[v0] Mensagem recebida de:", remoteJid, "- Conteúdo:", msg);

      // Gerar resposta com OpenAI
      const aiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            {
              role: "system",
              content: "Você é um vendedor especialista em leads. Seja direto, educado e focado em conversão."
            },
            {
              role: "user",
              content: msg
            }
          ]
        })
      });

      const aiData = await aiResponse.json();
      const resposta = aiData?.choices?.[0]?.message?.content;

      if (!resposta) {
        console.error("[v0] Erro ao gerar resposta da IA");
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      console.log("[v0] Resposta gerada:", resposta);

      // Enviar resposta via Evolution API
      const evolutionUrl = process.env.EVOLUTION_API_URL || "http://localhost:8083";
      const evolutionInstance = process.env.EVOLUTION_INSTANCE || "System";
      const evolutionApiKey = process.env.EVOLUTION_API_KEY;

      const sendResponse = await fetch(
        `${evolutionUrl}/message/sendText/${evolutionInstance}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": evolutionApiKey || ""
          },
          body: JSON.stringify({
            number: remoteJid.replace("@s.whatsapp.net", ""),
            text: resposta
          })
        }
      );

      if (!sendResponse.ok) {
        console.error("[v0] Erro ao enviar resposta via Evolution:", await sendResponse.text());
      } else {
        console.log("[v0] Resposta enviada com sucesso para:", remoteJid);
      }
    }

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
