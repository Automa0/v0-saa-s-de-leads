// Função para dividir mensagem longa em múltiplas partes
export function splitMessage(text: string, maxParts: number = 3): string[] {
  if (!text || text.length < 1000) return [text]

  const parts: string[] = []
  const sentences = text.split(/(?<=[.!?])\s+/)
  
  let currentPart = ''
  let partCount = 0

  for (const sentence of sentences) {
    if (partCount >= maxParts) {
      if (currentPart) parts.push(currentPart.trim())
      break
    }

    if ((currentPart + ' ' + sentence).length > 1000) {
      if (currentPart) {
        parts.push(currentPart.trim())
        partCount++
      }
      currentPart = sentence
    } else {
      currentPart += (currentPart ? ' ' : '') + sentence
    }
  }

  if (currentPart && partCount < maxParts) {
    parts.push(currentPart.trim())
  }

  return parts.length > 0 ? parts : [text]
}

// Função para gerar delay aleatório
export function getRandomDelay(minSeconds: number, maxSeconds: number): number {
  return Math.floor(Math.random() * (maxSeconds - minSeconds + 1) + minSeconds) * 1000
}

// Função para enviar mensagem com delay
export async function sendMessageWithDelay(
  phoneNumber: string,
  text: string,
  delayMs: number,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string
) {
  if (delayMs > 0) {
    await new Promise(resolve => setTimeout(resolve, delayMs))
  }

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

  return response.ok
}

// Função para enviar simulação de digitação
export async function sendTypingSimulation(
  phoneNumber: string,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string
) {
  try {
    await fetch(`${evolutionUrl}/chat/sendStateTyping/${evolutionInstance}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': evolutionApiKey || ''
      },
      body: JSON.stringify({
        number: phoneNumber
      })
    })
  } catch (error) {
    console.error('[v0] Erro ao enviar simulação de digitação:', error)
  }
}
