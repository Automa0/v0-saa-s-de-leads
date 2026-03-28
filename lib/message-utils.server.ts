// Função para dividir mensagem longa em múltiplas partes
export function splitMessage(text: string, maxParts: number = 3): string[] {
  if (!text || text.length < 800) return [text]

  const parts: string[] = []
  
  // Dividir por parágrafo primeiro
  const paragraphs = text.split('\n\n').filter(p => p.trim())
  
  let currentPart = ''
  let partCount = 0

  for (const paragraph of paragraphs) {
    if (partCount >= maxParts) break

    // Se adicionando este parágrafo ultrapassaria 800 caracteres
    if (currentPart && (currentPart + '\n\n' + paragraph).length > 800) {
      parts.push(currentPart.trim())
      currentPart = paragraph
      partCount++
    } else {
      currentPart += (currentPart ? '\n\n' : '') + paragraph
    }
  }

  if (currentPart && partCount < maxParts) {
    parts.push(currentPart.trim())
  }

  return parts.length > 0 ? parts : [text]
}

// Função para gerar delay aleatório CURTO em milissegundos (2-5 segundos MAX)
export function getRandomDelay(minSeconds: number = 2, maxSeconds: number = 5): number {
  // Garante que sempre usa limites curtos (2-5s) para evitar timeout no Vercel
  const limitedMin = Math.min(minSeconds, 5)
  const limitedMax = Math.min(maxSeconds, 5)
  const randomSeconds = Math.floor(Math.random() * (limitedMax - limitedMin + 1) + limitedMin)
  return randomSeconds * 1000
}

// Função auxiliar para aguardar
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Função para enviar status de digitação (presença) - ENDPOINT CORRETO
export async function sendTypingStatus(
  phoneNumber: string,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string,
  state: 'composing' | 'paused' = 'composing'
): Promise<boolean> {
  try {
    // ENDPOINT CORRETO: POST /chat/sendPresence/{instance}
    // Body com "jid" em formato WhatsApp (@s.whatsapp.net)
    const jid = `${phoneNumber}@s.whatsapp.net`
    
    const response = await fetch(
      `${evolutionUrl}/chat/sendPresence/${evolutionInstance}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': evolutionApiKey || ''
        },
        body: JSON.stringify({
          jid: jid,
          presence: state
        })
      }
    )

    if (!response.ok) {
      console.log(`[v0] Presença ${state} falhou (${response.status}), continuando...`)
      return false
    }

    console.log(`[v0] Presença "${state}" enviada: ${jid}`)
    return true
  } catch (error) {
    console.log(`[v0] Erro ao enviar presença: ${error}`)
    return false
  }
}

// Função para calcular tempo de digitação CURTO (1-3s proporcional ao tamanho)
export function getTypingDurationMs(messageText: string): number {
  // Tempo curto: 1-3 segundos proporcional ao tamanho
  // 100 chars = 1s, 300 chars = 3s
  const seconds = Math.min(3, Math.max(1, Math.ceil(messageText.length / 100)))
  return seconds * 1000
}

// Função para enviar mensagem (sem delay - delay é aplicado antes)
export async function sendMessage(
  phoneNumber: string,
  text: string,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string
): Promise<boolean> {
  try {
    const response = await fetch(`${evolutionUrl}/message/sendText/${evolutionInstance}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': evolutionApiKey || ''
      },
      body: JSON.stringify({
        number: phoneNumber,
        text
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[v0] Erro ao enviar mensagem (${response.status}): ${errorText}`)
      return false
    }

    return true
  } catch (error) {
    console.error(`[v0] Erro na requisição de envio: ${error}`)
    return false
  }
}
