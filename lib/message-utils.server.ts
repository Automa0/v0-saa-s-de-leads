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

// Função auxiliar para formatar JID corretamente
function formatJid(phoneNumber: string): string {
  const cleaned = phoneNumber.replace(/\D/g, '')
  return `${cleaned}@s.whatsapp.net`
}

// FUNÇÃO ÚNICA E OBRIGATÓRIA PARA FORMATAR MENSAGENS WHATSAPP
export function formatFinalMessage(texto: string): string {
  if (!texto) return texto
  
  // PASSO 1: PROTEGER LINKS (EXTRAIR ANTES DE QUALQUER PROCESSAMENTO)
  const linkRegex = /(https?:\/\/[^\s]+)/g
  const links: string[] = []
  let textoComPlaceholders = texto.replace(linkRegex, (match) => {
    links.push(match)
    return `__LINK_${links.length - 1}__`
  })
  
  // PASSO 2: NORMALIZAÇÃO DE TEXTO (SEM LINKS)
  textoComPlaceholders = textoComPlaceholders
    .replace(/\.([A-Za-z])/g, '. $1') // espaço após ponto
    .replace(/!([A-Za-z])/g, '! $1') // espaço após exclamação
    .replace(/\?([A-Za-z])/g, '? $1') // espaço após interrogação
    .replace(/\s+\./g, '.') // remover espaços antes de ponto
    .replace(/\s+/g, ' ') // normalizar espaços
    .trim()
  
  // PASSO 3: RESTAURAR LINKS
  let textoRestaurado = textoComPlaceholders.replace(/__LINK_(\d+)__/g, (match, index) => {
    return links[parseInt(index)] || match
  })
  
  // PASSO 4: REMOVER MARKDOWN
  textoRestaurado = textoRestaurado.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$2')
  
  // PASSO 5: GARANTIR ESPAÇO APÓS LINKS (CORREÇÃO CRÍTICA)
  textoRestaurado = textoRestaurado.replace(/(https?:\/\/[^\s]+)([A-Za-z])/g, '$1 $2')
  
  // PASSO 6: ISOLAR LINKS EM LINHA PRÓPRIA
  textoRestaurado = textoRestaurado.replace(/(https?:\/\/[^\s]+)/g, '\n$1\n')
  
  // PASSO 7: GARANTIR ESPAÇO APÓS QUEBRA DE LINHA
  textoRestaurado = textoRestaurado.replace(/\n([A-Za-z])/g, '\n$1')
  
  // PASSO 8: NORMALIZAR QUEBRAS (máximo 2)
  textoRestaurado = textoRestaurado.replace(/\n{3,}/g, '\n\n')
  
  // PASSO 9: REMOVER ESPAÇOS DUPLICADOS
  textoRestaurado = textoRestaurado.replace(/\s{2,}/g, ' ')
  
  // PASSO 10: TRIM FINAL
  const textoFinal = textoRestaurado.trim()
  
  // PASSO 11: LOG OBRIGATÓRIO
  console.log('[v0] FINAL_MESSAGE:', textoFinal)
  
  return textoFinal
}

// CORREÇÃO OBRIGATÓRIA: Pós-processamento final da mensagem antes de enviar
export function formatMessageForWhatsApp(message: string): string {
  if (!message) return message
  
  // PASSO 1: Forçar quebra antes de qualquer link
  message = message.replace(/(https?:\/\/[^\s]+)/g, '\n$1\n')
  
  // PASSO 2: Garantir que não exista texto colado antes do link
  message = message.replace(/([^\n])(https?:\/\/)/g, '$1\n$2')
  
  // PASSO 3: Garantir quebra após link
  message = message.replace(/(https?:\/\/[^\s]+)([^\n\s])/g, '$1\n$2')
  
  // PASSO 4: Normalizar múltiplas quebras (máximo 2)
  message = message.replace(/\n{3,}/g, '\n\n')
  
  // PASSO 5: Trim final
  message = message.trim()
  
  console.log('[v0] MENSAGEM FORMATADA PARA WHATSAPP (final):', message)
  
  return message
}

// Função para enviar status de digitação (presença) - CORRIGIDO COM JID FORMAT
export async function sendTypingStatus(
  phoneNumber: string,
  evolutionUrl: string,
  evolutionInstance: string,
  evolutionApiKey: string,
  state: 'composing' | 'paused' = 'composing'
): Promise<boolean> {
  try {
    // CORREÇÃO 1: Validar JID antes do envio
    const jid = formatJid(phoneNumber)
    
    if (!evolutionApiKey) {
      console.log('[v0] Presença: API_KEY não configurada, pulando...')
      return false
    }

    if (!evolutionInstance) {
      console.log('[v0] Presença: Instance não configurada, pulando...')
      return false
    }

    // CORREÇÃO 2: Corrigir body da requisição - usar JID no formato correto
    const body = {
      jid: jid,
      presence: state
    }
    
    // CORREÇÃO 4: Adicionar logs obrigatórios
    console.log('[v0] PRESENÇA ENDPOINT: POST', `${evolutionUrl}/chat/sendPresence/${evolutionInstance}`)
    console.log('[v0] PRESENÇA INSTANCE:', evolutionInstance)
    console.log('[v0] PRESENÇA JID:', jid)
    console.log('[v0] PRESENÇA BODY:', JSON.stringify(body))

    const response = await fetch(
      `${evolutionUrl}/chat/sendPresence/${evolutionInstance}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': evolutionApiKey
        },
        body: JSON.stringify(body)
      }
    )

    if (!response.ok) {
      // CORREÇÃO 5: Log de erro completo
      const errorData = await response.text()
      console.log('[v0] ERRO PRESENCE STATUS:', response.status)
      console.log('[v0] ERRO PRESENCE DATA:', errorData)
      console.log(`[v0] Presença ${state}: ${response.status} (não crítico)`)
      return false
    }

    console.log(`[v0] ✓ Presença "${state}" enviada com sucesso para ${jid}`)
    return true
  } catch (error) {
    // Erro de presença não é crítico - continua sem parar
    console.log(`[v0] Presença erro: ${error}`)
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
    // CORREÇÃO OBRIGATÓRIA: FORMATAÇÃO CORRETA DE TEXTO
    let formattedText = text
    
    // 1) Garantir espaço após ponto final (quando não tem espaço)
    formattedText = formattedText.replace(/\.(\S)/g, '. $1')
    
    // 2) Garantir espaço após vírgula (quando não tem espaço)
    formattedText = formattedText.replace(/,(\S)/g, ', $1')
    
    // 3) Manter espaços entre parágrafos (NÃO remover espaços)
    // Não usar .replace(/\s/g, '') ou .join('')
    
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
