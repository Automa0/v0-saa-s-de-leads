import { NextRequest } from 'next/server'

export async function POST(req: NextRequest) {
  const body = await req.json()
  console.log("Webhook recebido:", JSON.stringify(body, null, 2))
  return Response.json({ success: true })
}
