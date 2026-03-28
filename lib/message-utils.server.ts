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

// Função para enviar status de digitação (presença) - ENDPOINT CORRETO COM VALIDAÇÃO
export async function sendTypingStatus(
  phoneNumber: string,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string,
  state: 'composing' | 'paused' = 'composing'
): Promise<boolean> {
  try {
    // CORREÇÃO 2: VALIDAR JID E PRESENÇA
    // Remover caracteres extras do número
    let cleanNumber = phoneNumber.replace(/[^0-9]/g, '')
    
    // Garantir formato correto
    const jid = `${cleanNumber}@s.whatsapp.net`
    
    console.log(`[v0] PRESENÇA ENDPOINT: POST ${evolutionUrl}/chat/sendPresence/${evolutionInstance}`)
    console.log(`[v0] PRESENÇA JID: ${jid}`)
    console.log(`[v0] PRESENÇA STATE: ${state}`)

    // CORREÇÃO 3: VALIDAR AUTENTICAÇÃO
    if (!evolutionApiKey) {
      console.error('[v0] ERRO: API_KEY não configurada para presença')
      return false
    }

    const body = JSON.stringify({
      jid: jid,
      presence: state
    })
    
    console.log(`[v0] PRESENÇA BODY:`, body)

    const response = await fetch(
      `${evolutionUrl}/chat/sendPresence/${evolutionInstance}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': evolutionApiKey
        },
        body: body
      }
    )

    console.log(`[v0] PRESENÇA RESPONSE STATUS: ${response.status}`)

    if (!response.ok) {
      const errorText = await response.text()
      console.log(`[v0] Presença ${state} retornou ${response.status}: ${errorText}`)
      return false
    }

    console.log(`[v0] ✓ Presença "${state}" enviada com sucesso para ${jid}`)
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

// Função para formatar e enviar mensagem com quebras de linha corretas
export async function sendMessage(
  phoneNumber: string,
  text: string,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string
): Promise<boolean> {
  try {
    // CORREÇÃO 1: FORMATAÇÃO DE TEXTO
    // Adicionar quebra de linha após ponto final
    let formattedText = text.replace(/\.\s+/g, '.\n\n')
    
    console.log('[v0] MENSAGEM ORIGINAL:', text)
    console.log('[v0] MENSAGEM FORMATADA:', formattedText)

    // Validar que ainda tem conteúdo
    if (!formattedText || formattedText.trim().length === 0) {
      console.error('[v0] Erro: mensagem formatada vazia')
      return false
    }

    // CORREÇÃO 3: VALIDAR AUTENTICAÇÃO
    if (!evolutionApiKey) {
      console.error('[v0] ERRO: API_KEY não configurada (undefined)')
      console.error('[v0] Verifique EVOLUTION_API_KEY nas variáveis de ambiente')
      return false
    }

    const response = await fetch(`${evolutionUrl}/message/sendText/${evolutionInstance}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': evolutionApiKey
      },
      body: JSON.stringify({
        number: phoneNumber,
        text: formattedText
      })
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`[v0] ERRO ${response.status} ao enviar mensagem: ${errorText}`)
      return false
    }

    console.log(`[v0] ✓ Mensagem enviada com sucesso`)
    return true
  } catch (error) {
    console.error(`[v0] Erro na requisição de envio: ${error}`)
    return false
  }
}
