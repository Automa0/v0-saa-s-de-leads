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

// Função para gerar delay aleatório em milissegundos (20-40s por padrão)
export function getRandomDelay(minSeconds: number, maxSeconds: number): number {
  const randomSeconds = Math.floor(Math.random() * (maxSeconds - minSeconds + 1) + minSeconds)
  return randomSeconds * 1000
}

// Função auxiliar para aguardar
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

// Função para enviar status de digitação (presença)
export async function sendTypingStatus(
  phoneNumber: string,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string,
  state: 'composing' | 'paused' = 'composing'
): Promise<boolean> {
  try {
    // Endpoint correto da Evolution API para presença
    const response = await fetch(
      `${evolutionUrl}/chat/presence/${evolutionInstance}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': evolutionApiKey || ''
        },
        body: JSON.stringify({
          number: phoneNumber,
          presence: state
        })
      }
    )

    if (!response.ok) {
      console.log(`[v0] Presença ${state} não suportada (status ${response.status}), continuando sem digitação`)
      return false
    }

    console.log(`[v0] Status de digitação "${state}" enviado com sucesso`)
    return true
  } catch (error) {
    console.log(`[v0] Erro ao enviar presença (pode não ser suportado): ${error}`)
    return false
  }
}

// Função para calcular tempo de digitação proporcional ao tamanho da mensagem
export function getTypingDurationMs(messageText: string): number {
  // Aproximadamente 40 caracteres por segundo (digitação normal)
  const baseSpeedCharsPerSecond = 40
  const seconds = Math.max(3, Math.ceil(messageText.length / baseSpeedCharsPerSecond))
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
