'use client'

// Leads table with dispatch tracking and media support - v2
import { Button } from '@/components/ui/button'
import { MessageCircle, Trash2, Phone, RefreshCw, CheckCircle, XCircle, Loader2, Zap, Plus, X, Save, Image, Video, Mic, Upload } from 'lucide-react'
import { useState, useRef, useEffect } from 'react'

// Interface para mensagem com mídia (suporte a imagem, video, audio)
interface MessageWithMedia {
  text: string
  mediaType?: 'image' | 'video' | 'audio' | null
  mediaUrl?: string | null
  mediaFileName?: string | null
}

interface Lead {
  id: string
  nome_empresa: string
  telefone: string
  cidade: string
  termo_busca: string
  endereco?: string
  created_at: string
  disparado?: boolean
  disparado_at?: string
}

interface LeadsTableProps {
  leads: Lead[]
}

export function LeadsTable({ leads: initialLeads }: LeadsTableProps) {
  const [leads, setLeads] = useState<Lead[]>(initialLeads)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState<'pending' | 'dispatched'>('pending')
  
  // Filtrar leads por status de disparo
  const pendingLeads = leads.filter(l => !l.disparado)
  const dispatchedLeads = leads.filter(l => l.disparado)
  const displayedLeads = activeTab === 'pending' ? pendingLeads : dispatchedLeads
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [sendStatus, setSendStatus] = useState<Record<string, 'success' | 'error'>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // Múltiplas mensagens para disparo aleatório COM SUPORTE A MÍDIA
  const [messages, setMessages] = useState<MessageWithMedia[]>([
    { text: 'Olá! Vi seu contato e gostaria de apresentar nossos serviços. Podemos conversar?', mediaType: null, mediaUrl: null, mediaFileName: null }
  ])
  const [newMessage, setNewMessage] = useState<MessageWithMedia>({ text: '', mediaType: null, mediaUrl: null, mediaFileName: null })
  const [isSavingConfig, setIsSavingConfig] = useState(false)
  const [configSaved, setConfigSaved] = useState(false)
  const [isLoadingConfig, setIsLoadingConfig] = useState(false)
  const [isUploadingMedia, setIsUploadingMedia] = useState<number | 'new' | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const [isAutoDispatching, setIsAutoDispatching] = useState(false)
  const [autoDispatchStatus, setAutoDispatchStatus] = useState<string | null>(null)
  const [autoDispatchProgress, setAutoDispatchProgress] = useState({ current: 0, total: 0, blockCurrent: 0, blockTotal: 0 })
  const abortAutoDispatchRef = useRef(false)

  // Modal criar lead
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [createForm, setCreateForm] = useState({
    nome_empresa: '',
    telefone: '',
    cidade: '',
    endereco: '',
  })
  
  // Configurações do disparo humanizado
  const [showConfig, setShowConfig] = useState(false)
  const [config, setConfig] = useState({
    blockSize: 10,
    delayMin: 60,
    delayMax: 240,
    pauseBlockMin: 2400, // 40 minutos em segundos
    pauseBlockMax: 4200, // 70 minutos em segundos
    stopTime: '19:00',
    mediaDelay: 3, // Delay entre mídia e texto (segundos)
  })

  // Carregar configuração salva ao iniciar
  useEffect(() => {
    const loadConfig = async () => {
      setIsLoadingConfig(true)
      try {
        const response = await fetch('/api/dispatch-config')
        if (response.ok) {
          const data = await response.json()
          if (data.config) {
            setConfig({
              blockSize: data.config.block_size || 10,
              delayMin: data.config.delay_min || 60,
              delayMax: data.config.delay_max || 240,
              pauseBlockMin: data.config.pause_block_min || 2400,
              pauseBlockMax: data.config.pause_block_max || 4200,
              stopTime: data.config.stop_time || '19:00',
              mediaDelay: data.config.media_delay || 3,
            })
            if (data.config.messages && data.config.messages.length > 0) {
              // Converter mensagens antigas (string) para novo formato (MessageWithMedia)
              const loadedMessages = data.config.messages.map((m: string | MessageWithMedia) => {
                if (typeof m === 'string') {
                  return { text: m, mediaType: null, mediaUrl: null, mediaFileName: null }
                }
                return m
              })
              setMessages(loadedMessages)
            }
          }
        }
      } catch (error) {
        console.error('Erro ao carregar config:', error)
      } finally {
        setIsLoadingConfig(false)
      }
    }
    loadConfig()
  }, [])

  // Salvar configuração
  const handleSaveConfig = async () => {
    console.log('[v0] Iniciando salvamento de config...')
    setIsSavingConfig(true)
    setConfigSaved(false)
    try {
      const payload = {
        block_size: config.blockSize,
        delay_min: config.delayMin,
        delay_max: config.delayMax,
        pause_block_min: config.pauseBlockMin,
        pause_block_max: config.pauseBlockMax,
        stop_time: config.stopTime,
        media_delay: config.mediaDelay,
        messages: messages.filter(m => m.text.trim().length > 0),
      }
      console.log('[v0] Payload a enviar:', payload)
      
      const response = await fetch('/api/dispatch-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      
      console.log('[v0] Response status:', response.status)
      const data = await response.json()
      console.log('[v0] Response data:', data)
      
      if (response.ok) {
        console.log('[v0] Config salva com sucesso!')
        setConfigSaved(true)
        setTimeout(() => setConfigSaved(false), 3000)
      } else {
        console.error('[v0] Erro ao salvar:', data.error)
        alert('Erro ao salvar: ' + (data.error || 'Erro desconhecido'))
      }
    } catch (error) {
      console.error('[v0] Erro ao salvar config:', error)
      alert('Erro ao salvar configuração: ' + error)
    } finally {
      setIsSavingConfig(false)
    }
  }

  // Adicionar nova mensagem
  const handleAddMessage = () => {
    if (newMessage.text.trim()) {
      setMessages(prev => [...prev, { ...newMessage, text: newMessage.text.trim() }])
      setNewMessage({ text: '', mediaType: null, mediaUrl: null, mediaFileName: null })
    }
  }

  // Upload de mídia
  const handleMediaUpload = async (file: File, index: number | 'new') => {
    setIsUploadingMedia(index)
    try {
      const formData = new FormData()
      formData.append('file', file)
      
      const response = await fetch('/api/upload-media', {
        method: 'POST',
        body: formData,
      })
      
      if (response.ok) {
        const data = await response.json()
        // Detectar tipo de mídia - verificar nome do arquivo para áudio do WhatsApp
        // WhatsApp Audio vem como .mp4 mas tem "Audio" no nome
        const isWhatsAppAudio = file.name.toLowerCase().includes('audio')
        const mediaType = file.type.startsWith('image/') ? 'image' 
          : isWhatsAppAudio ? 'audio'  // Priorizar detecção por nome para áudios
          : file.type.startsWith('video/') ? 'video'
          : file.type.startsWith('audio/') ? 'audio' : null
        
        console.log('[v0] Upload mídia - Arquivo:', file.name, 'MIME:', file.type, 'Tipo detectado:', mediaType)
        
        if (index === 'new') {
          setNewMessage(prev => ({
            ...prev,
            mediaType,
            mediaUrl: data.url,
            mediaFileName: file.name,
          }))
        } else {
          setMessages(prev => prev.map((m, i) => 
            i === index ? { ...m, mediaType, mediaUrl: data.url, mediaFileName: file.name } : m
          ))
        }
      }
    } catch (error) {
      console.error('Erro ao fazer upload:', error)
    } finally {
      setIsUploadingMedia(null)
    }
  }

  // Remover mídia
  const handleRemoveMedia = (index: number | 'new') => {
    if (index === 'new') {
      setNewMessage(prev => ({ ...prev, mediaType: null, mediaUrl: null, mediaFileName: null }))
    } else {
      setMessages(prev => prev.map((m, i) => 
        i === index ? { ...m, mediaType: null, mediaUrl: null, mediaFileName: null } : m
      ))
    }
  }

  // Remover mensagem
  const handleRemoveMessage = (index: number) => {
    if (messages.length > 1) {
      setMessages(prev => prev.filter((_, i) => i !== index))
    }
  }

  // Selecionar mensagem aleatória
  const getRandomMessage = () => {
    const randomIndex = Math.floor(Math.random() * messages.length)
    return messages[randomIndex]
  }

  // Marcar lead como disparado no banco de dados
  const markAsDispatched = async (leadId: string) => {
    try {
      const response = await fetch('/api/leads/mark-dispatched', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: leadId }),
      })
      if (response.ok) {
        setLeads(prev => prev.map(l => 
          l.id === leadId ? { ...l, disparado: true, disparado_at: new Date().toISOString() } : l
        ))
      }
    } catch (error) {
      console.error('Erro ao marcar lead como disparado:', error)
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja remover este lead?')) return
    setDeletingId(id)
    try {
      const response = await fetch(`/api/leads?id=${id}`, { method: 'DELETE' })
      if (response.ok) {
        setLeads(prev => prev.filter(l => l.id !== id))
        setSelectedIds(prev => { const n = new Set(prev); n.delete(id); return n })
      }
    } finally {
      setDeletingId(null)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return
    if (!confirm(`Tem certeza que deseja remover ${selectedIds.size} lead(s)?`)) return
    try {
      for (const id of Array.from(selectedIds)) {
        await fetch(`/api/leads?id=${id}`, { method: 'DELETE' })
      }
      setLeads(prev => prev.filter(l => !selectedIds.has(l.id)))
      setSelectedIds(new Set())
    } catch (error) {
      console.error('Erro ao deletar selecionados:', error)
    }
  }

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!createForm.nome_empresa || !createForm.telefone) return
    setIsCreating(true)
    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(createForm),
      })
      const data = await response.json()
      if (response.ok && data.lead) {
        setLeads(prev => [data.lead, ...prev])
        setCreateForm({ nome_empresa: '', telefone: '', cidade: '', endereco: '' })
        setShowCreateModal(false)
      } else {
        setErrorMessage(data.error || 'Erro ao criar lead')
      }
    } catch {
      setErrorMessage('Erro ao criar lead')
    } finally {
      setIsCreating(false)
    }
  }

  const handleToggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) newSelected.delete(id)
    else newSelected.add(id)
    setSelectedIds(newSelected)
  }

  const handleSelectAll = () => {
    if (selectedIds.size === leads.length) setSelectedIds(new Set())
    else setSelectedIds(new Set(leads.map((l) => l.id)))
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    window.location.reload()
  }

  // Enviar via Evolution API (WhatsApp local)
  const handleSendWhatsApp = async (lead: Lead) => {
    console.log('[v0] Clicou no botão WhatsApp para:', lead.nome_empresa)
    console.log('[v0] Telefone:', lead.telefone)
    
    setSendingId(lead.id)
    setErrorMessage(null)
    
    try {
      // Usar mensagem aleatória das mensagens configuradas
      const randomMsg = getRandomMessage()
      const mensagem = randomMsg.text.replace('{nome}', lead.nome_empresa)
      console.log('[v0] Mensagem aleatória selecionada:', mensagem)
      console.log('[v0] Mídia anexada:', randomMsg.mediaType, randomMsg.mediaUrl)
      console.log('[v0] Iniciando fetch para /api/send-whatsapp...')

      const response = await fetch('/api/send-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numero: lead.telefone,
          mensagem,
          mediaType: randomMsg.mediaType || null,
          mediaUrl: randomMsg.mediaUrl || null,
          mediaDelay: config.mediaDelay || 3,
        }),
      })

      console.log('[v0] Resposta recebida - Status:', response.status, response.statusText)
      
      // Tentar ler o body da resposta
      let data: any = {}
      try {
        data = await response.json()
        console.log('[v0] Dados da resposta:', data)
      } catch (parseError) {
        console.error('[v0] Erro ao parsear JSON:', parseError)
        data = { error: `HTTP ${response.status}: ${response.statusText}` }
      }

      if (response.ok && data.success) {
        console.log('[v0] Mensagem enviada com sucesso!')
        setSendStatus((prev) => ({ ...prev, [lead.id]: 'success' }))
        // Marcar como disparado
        await markAsDispatched(lead.id)
        setTimeout(() => setSendStatus((prev) => { const n = {...prev}; delete n[lead.id]; return n }), 3000)
      } else {
        // Extrair mensagem de erro detalhada
        const errorMsg = data.error || data.message || `Erro ${response.status}: ${response.statusText}`
        console.error('Erro ao enviar WhatsApp:', errorMsg, data)
        
        setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
        setErrorMessage(`Erro ao enviar para ${lead.nome_empresa}: ${errorMsg}`)
        
        setTimeout(() => {
          setSendStatus((prev) => { const n = {...prev}; delete n[lead.id]; return n })
        }, 5000)
      }
    } catch (error) {
      // Erro de conexão/rede
      const errorMsg = error instanceof Error ? error.message : 'Erro de conexão'
      console.error('Erro ao enviar WhatsApp:', errorMsg, error)
      
      setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
      setErrorMessage(`Erro ao enviar para ${lead.nome_empresa}: ${errorMsg}`)
      
      setTimeout(() => {
        setSendStatus((prev) => { const n = {...prev}; delete n[lead.id]; return n })
      }, 5000)
    } finally {
      setSendingId(null)
    }
  }

  // Enviar mensagem para todos os selecionados (sem delay)
  const handleSendToSelected = async () => {
    if (selectedIds.size === 0) return
    const selectedLeads = leads.filter((l) => selectedIds.has(l.id))
    for (const lead of selectedLeads) {
      await handleSendWhatsApp(lead)
    }
  }

  // Função de sleep com tempo aleatório
  const randomDelay = (min: number, max: number) => {
    return Math.random() * (max - min) + min
  }

  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

  // Verificar se passou da hora limite
  const shouldStop = (): boolean => {
    const now = new Date()
    const [stopHour, stopMin] = config.stopTime.split(':').map(Number)
    const stopDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), stopHour, stopMin)
    return now >= stopDate
  }

  // Disparo automático com comportamento humanizado
  const handleAutoDispatch = async () => {
    if (selectedIds.size === 0) {
      setErrorMessage('Selecione pelo menos um lead para o disparo automático')
      return
    }

    if (isAutoDispatching) {
      setErrorMessage('Um disparo já est�� em andamento.')
      return
    }

    const selectedLeads = leads.filter((l) => selectedIds.has(l.id))
    const total = selectedLeads.length
    const blocks = Math.ceil(total / config.blockSize)
    
    if (!confirm(`Iniciar disparo humanizado para ${total} lead(s)?\n\nConfiguração:\n- Bloco: ${config.blockSize} leads\n- Delay: ${config.delayMin}s a ${config.delayMax}s entre mensagens\n- Pausa entre blocos: ${Math.round(config.pauseBlockMin/60)}min a ${Math.round(config.pauseBlockMax/60)}min\n- Parar às: ${config.stopTime}\n\nTotal de blocos: ${blocks}`)) {
      return
    }

    setIsAutoDispatching(true)
    setAutoDispatchProgress({ current: 0, total, blockCurrent: 0, blockTotal: blocks })
    setErrorMessage(null)
    abortAutoDispatchRef.current = false

    for (let blockIdx = 0; blockIdx < blocks; blockIdx++) {
      if (abortAutoDispatchRef.current) {
        console.log('[v0] Disparo cancelado pelo usuário')
        setAutoDispatchStatus('Disparo cancelado')
        break
      }

      if (shouldStop()) {
        console.log('[v0] Horário limite atingido - parando disparo')
        setAutoDispatchStatus('Horário limite atingido - disparo interrompido')
        break
      }

      const blockStart = blockIdx * config.blockSize
      const blockEnd = Math.min(blockStart + config.blockSize, total)
      const blockLeads = selectedLeads.slice(blockStart, blockEnd)
      const blockNum = blockIdx + 1

      console.log(`[v0] Iniciando bloco ${blockNum}/${blocks} (${blockLeads.length} leads)`)
      setAutoDispatchProgress({ current: blockStart, total, blockCurrent: blockNum, blockTotal: blocks })

      // Enviar cada lead do bloco com delay aleatório
      for (let i = 0; i < blockLeads.length; i++) {
        if (abortAutoDispatchRef.current) break
        if (shouldStop()) break

        const lead = blockLeads[i]
        const position = blockStart + i + 1

        try {
          // Usar mensagem aleatória para cada lead
          const randomMsg = getRandomMessage()
          const mensagem = randomMsg.text.replace('{nome}', lead.nome_empresa)
          
          console.log(`[v0] Enviando para ${lead.nome_empresa} (${position}/${total}) - Mensagem #${messages.indexOf(randomMsg) + 1}`)
          console.log(`[v0] Mídia: ${randomMsg.mediaType || 'nenhuma'}`)
          setAutoDispatchStatus(`Enviando para ${lead.nome_empresa} (${position}/${total}) - Bloco ${blockNum}/${blocks}`)
          setAutoDispatchProgress({ current: position, total, blockCurrent: blockNum, blockTotal: blocks })

          const response = await fetch('/api/send-whatsapp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              numero: lead.telefone,
              mensagem,
              mediaType: randomMsg.mediaType || null,
              mediaUrl: randomMsg.mediaUrl || null,
              mediaDelay: config.mediaDelay || 3,
            }),
          })

          const data = await response.json()

          if (response.ok && data.success) {
            console.log(`[v0] Enviado com sucesso para ${lead.nome_empresa}`)
            setSendStatus((prev) => ({ ...prev, [lead.id]: 'success' }))
            // Marcar como disparado
            await markAsDispatched(lead.id)
          } else {
            console.error(`[v0] Erro ao enviar para ${lead.nome_empresa}:`, data.error)
            setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
          }
        } catch (error) {
          console.error(`[v0] Erro ao enviar para ${lead.nome_empresa}:`, error)
          setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
        }

        // Delay aleatório entre mensagens (exceto na última do bloco)
        if (i < blockLeads.length - 1) {
          const delayMs = randomDelay(config.delayMin * 1000, config.delayMax * 1000)
          const delaySec = Math.round(delayMs / 1000)
          console.log(`[v0] Aguardando ${delaySec}s antes do próximo envio...`)
          setAutoDispatchStatus(`Aguardando ${delaySec}s antes do próximo... (${position}/${total})`)
          await sleep(delayMs)
        }
      }

      // Pausa longa entre blocos (exceto no último bloco)
      if (blockIdx < blocks - 1 && !abortAutoDispatchRef.current && !shouldStop()) {
        const pauseMs = randomDelay(config.pauseBlockMin * 1000, config.pauseBlockMax * 1000)
        const pauseMin = Math.round(pauseMs / 60000)
        console.log(`[v0] Pausa entre blocos: ${pauseMin} minutos`)
        setAutoDispatchStatus(`Pausa longa de ${pauseMin} minutos antes do próximo bloco...`)
        await sleep(pauseMs)
      }
    }

    console.log('[v0] Disparo humanizado concluído!')
    setAutoDispatchStatus('Disparo finalizado com sucesso!')
    
    setTimeout(() => {
      setIsAutoDispatching(false)
      setAutoDispatchStatus(null)
      setAutoDispatchProgress({ current: 0, total: 0, blockCurrent: 0, blockTotal: 0 })
    }, 3000)
  }

  const handleCancelAutoDispatch = () => {
    abortAutoDispatchRef.current = true
    setAutoDispatchStatus('Parando disparo...')
  }

  if (leads.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm text-gray-500">Nenhum lead cadastrado</p>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white" onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4 mr-1" />
            Criar Lead
          </Button>
        </div>
        <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100">
            <Phone className="h-6 w-6 text-gray-400" />
          </div>
          <p className="text-gray-500">Nenhuma empresa encontrada. Realize uma busca ou crie um lead manualmente.</p>
        </div>

      </div>
    )
  }

  // Componente do Modal reutilizado no return principal
  const CreateLeadModal = () => (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h3 className="text-base font-semibold text-gray-900">Criar Lead Manualmente</h3>
          <button onClick={() => setShowCreateModal(false)} className="rounded p-1 hover:bg-gray-100">
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>
        <form onSubmit={handleCreateLead} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Nome da Empresa *</label>
            <input
              type="text"
              required
              value={createForm.nome_empresa}
              onChange={(e) => setCreateForm({ ...createForm, nome_empresa: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ex: Empresa XYZ"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Telefone (WhatsApp) *</label>
            <input
              type="text"
              required
              value={createForm.telefone}
              onChange={(e) => setCreateForm({ ...createForm, telefone: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ex: 5511999999999"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Cidade</label>
            <input
              type="text"
              value={createForm.cidade}
              onChange={(e) => setCreateForm({ ...createForm, cidade: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ex: São Paulo"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Endereço</label>
            <input
              type="text"
              value={createForm.endereco}
              onChange={(e) => setCreateForm({ ...createForm, endereco: e.target.value })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Ex: Rua das Flores, 123"
            />
          </div>
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {isCreating ? 'Criando...' : 'Criar Lead'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      {/* Toast de erro */}
      {errorMessage && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 flex items-start justify-between gap-3">
          <div className="flex-1">
            <p className="text-sm font-medium text-red-800">Erro no WhatsApp</p>
            <p className="text-sm text-red-600 mt-1">{errorMessage}</p>
          </div>
          <button 
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-700 text-lg font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {/* Status do disparo automático */}
      {isAutoDispatching && autoDispatchStatus && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 p-4">
          <div className="flex items-center gap-3">
            <Loader2 className="h-5 w-5 text-blue-600 animate-spin flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-blue-900">{autoDispatchStatus}</p>
              <div className="mt-3 space-y-2 text-xs text-blue-700">
                <p>
                  Progresso total: <strong>{autoDispatchProgress.current}/{autoDispatchProgress.total}</strong>
                </p>
                <p>
                  Bloco: <strong>{autoDispatchProgress.blockCurrent}/{autoDispatchProgress.blockTotal}</strong>
                </p>
              </div>
              {autoDispatchProgress.total > 0 && (
                <div className="w-full bg-blue-200 rounded-full h-2 mt-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${(autoDispatchProgress.current / autoDispatchProgress.total) * 100}%` }}
                  />
                </div>
              )}
              <Button
                size="sm"
                variant="destructive"
                onClick={handleCancelAutoDispatch}
                className="mt-3 w-full"
              >
                Parar Disparo
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Painel de configurações do disparo humanizado */}
      {showConfig && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 space-y-4">
          <h3 className="font-bold text-sm text-blue-900">Configurações do Disparo Humanizado</h3>
          
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-blue-900">Tamanho do Bloco</label>
              <input
                type="number"
                min="1"
                max="50"
                value={config.blockSize}
                onChange={(e) => setConfig({ ...config, blockSize: parseInt(e.target.value) || 10 })}
                className="w-full mt-1 px-2 py-1 border border-blue-300 rounded text-sm"
              />
            </div>
            
            <div>
              <label className="text-xs font-semibold text-blue-900">Delay Mín (seg)</label>
              <input
                type="number"
                min="10"
                max="600"
                value={config.delayMin}
                onChange={(e) => setConfig({ ...config, delayMin: parseInt(e.target.value) || 60 })}
                className="w-full mt-1 px-2 py-1 border border-blue-300 rounded text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-blue-900">Delay Máx (seg)</label>
              <input
                type="number"
                min="10"
                max="600"
                value={config.delayMax}
                onChange={(e) => setConfig({ ...config, delayMax: parseInt(e.target.value) || 240 })}
                className="w-full mt-1 px-2 py-1 border border-blue-300 rounded text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-blue-900">Horário de Parada</label>
              <input
                type="time"
                value={config.stopTime}
                onChange={(e) => setConfig({ ...config, stopTime: e.target.value })}
                className="w-full mt-1 px-2 py-1 border border-blue-300 rounded text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-blue-900">Pausa Mín (min)</label>
              <input
                type="number"
                min="1"
                max="120"
                value={Math.round(config.pauseBlockMin / 60)}
                onChange={(e) => setConfig({ ...config, pauseBlockMin: parseInt(e.target.value) * 60 || 2400 })}
                className="w-full mt-1 px-2 py-1 border border-blue-300 rounded text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-blue-900">Pausa Máx (min)</label>
              <input
                type="number"
                min="1"
                max="120"
                value={Math.round(config.pauseBlockMax / 60)}
                onChange={(e) => setConfig({ ...config, pauseBlockMax: parseInt(e.target.value) * 60 || 4200 })}
                className="w-full mt-1 px-2 py-1 border border-blue-300 rounded text-sm"
              />
            </div>
          </div>
          
          {/* Delay entre texto e mídia */}
          <div className="border-t border-blue-200 pt-3 mt-3">
            <label className="text-xs font-semibold text-blue-900 block mb-2">
              Delay entre Texto e Mídia (segundos)
            </label>
            <p className="text-xs text-blue-700 mb-2">
              Tempo de espera entre enviar o texto e enviar a mídia (imagem/vídeo/áudio)
            </p>
            <input
              type="number"
              min="1"
              max="60"
              value={config.mediaDelay}
              onChange={(e) => setConfig({ ...config, mediaDelay: parseInt(e.target.value) || 3 })}
              className="w-full px-2 py-1 border border-blue-300 rounded text-sm"
              placeholder="Ex: 3"
            />
            <p className="text-xs text-blue-600 mt-1">
              Recomendado: 2-5 segundos para parecer mais natural
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setShowConfig(false)}
              className="flex-1 px-3 py-2 bg-gray-500 hover:bg-gray-600 text-white text-sm font-medium rounded"
            >
              Fechar
            </button>
            <button
              onClick={handleSaveConfig}
              disabled={isSavingConfig}
              className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isSavingConfig ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {isSavingConfig ? 'Salvando...' : 'Salvar Configuração'}
            </button>
          </div>
          
          {configSaved && (
            <div className="mt-2 p-2 bg-green-100 border border-green-300 rounded text-sm text-green-800 flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              Configuração salva com sucesso!
            </div>
          )}
        </div>
      )}

      {/* Múltiplas Mensagens para Disparo Aleatório */}
      <div className="rounded-lg border border-gray-200 bg-white p-3 space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-gray-600 uppercase">
            Mensagens WhatsApp (use {'{nome}'} para o nome da empresa)
          </label>
          <span className="text-xs text-gray-500">{messages.length} mensagem(ns) - envio aleatório</span>
        </div>
        
        {/* Lista de mensagens existentes */}
        <div className="space-y-3 max-h-96 overflow-y-auto">
          {messages.map((msg, index) => (
            <div key={index} className="relative group border border-gray-200 rounded-lg p-3 bg-gray-50">
              <div className="flex items-start gap-2">
                <span className="text-xs font-bold text-gray-500 bg-gray-200 px-2 py-1 rounded">#{index + 1}</span>
                {messages.length > 1 && (
                  <button
                    onClick={() => handleRemoveMessage(index)}
                    className="p-1 bg-red-100 hover:bg-red-200 text-red-600 rounded"
                    title="Remover mensagem"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              
              <textarea
                value={msg.text}
                onChange={(e) => {
                  const newMessages = [...messages]
                  newMessages[index] = { ...newMessages[index], text: e.target.value }
                  setMessages(newMessages)
                }}
                rows={2}
                className="w-full mt-2 px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none"
                placeholder="Digite a mensagem..."
              />
              
              {/* Botões de mídia */}
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs text-gray-500">Anexar:</span>
                <input
                  type="file"
                  id={`media-upload-${index}`}
                  className="hidden"
                  accept="image/*,video/*,audio/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) handleMediaUpload(file, index)
                  }}
                />
                <button
                  onClick={() => document.getElementById(`media-upload-${index}`)?.click()}
                  disabled={isUploadingMedia === index}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-blue-100 hover:bg-blue-200 text-blue-700 rounded disabled:opacity-50"
                  title="Adicionar imagem"
                >
                  {isUploadingMedia === index ? <Loader2 className="h-3 w-3 animate-spin" /> : <Image className="h-3 w-3" />}
                  Imagem
                </button>
                <button
                  onClick={() => document.getElementById(`media-upload-${index}`)?.click()}
                  disabled={isUploadingMedia === index}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-purple-100 hover:bg-purple-200 text-purple-700 rounded disabled:opacity-50"
                  title="Adicionar vídeo"
                >
                  <Video className="h-3 w-3" />
                  Vídeo
                </button>
                <button
                  onClick={() => document.getElementById(`media-upload-${index}`)?.click()}
                  disabled={isUploadingMedia === index}
                  className="flex items-center gap-1 px-2 py-1 text-xs bg-orange-100 hover:bg-orange-200 text-orange-700 rounded disabled:opacity-50"
                  title="Adicionar áudio"
                >
                  <Mic className="h-3 w-3" />
                  Áudio
                </button>
              </div>
              
              {/* Preview da mídia anexada */}
              {msg.mediaUrl && (
                <div className="mt-2 p-2 bg-white border border-gray-200 rounded flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {msg.mediaType === 'image' && <Image className="h-4 w-4 text-blue-600" />}
                    {msg.mediaType === 'video' && <Video className="h-4 w-4 text-purple-600" />}
                    {msg.mediaType === 'audio' && <Mic className="h-4 w-4 text-orange-600" />}
                    <span className="text-xs text-gray-600 truncate max-w-48">{msg.mediaFileName}</span>
                  </div>
                  <button
                    onClick={() => handleRemoveMedia(index)}
                    className="p-1 hover:bg-red-100 text-red-500 rounded"
                    title="Remover mídia"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
        
        {/* Adicionar nova mensagem */}
        <div className="border border-dashed border-gray-300 rounded-lg p-3 bg-gray-50">
          <p className="text-xs font-semibold text-gray-500 mb-2">Adicionar nova mensagem:</p>
          <textarea
            value={newMessage.text}
            onChange={(e) => setNewMessage(prev => ({ ...prev, text: e.target.value }))}
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm resize-none"
            placeholder="Digite uma nova mensagem para adicionar..."
          />
          
          {/* Botões de mídia para nova mensagem */}
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-gray-500">Anexar:</span>
            <input
              type="file"
              id="media-upload-new"
              className="hidden"
              accept="image/*,video/*,audio/*"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) handleMediaUpload(file, 'new')
              }}
            />
            <button
              onClick={() => document.getElementById('media-upload-new')?.click()}
              disabled={isUploadingMedia === 'new'}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-blue-100 hover:bg-blue-200 text-blue-700 rounded disabled:opacity-50"
            >
              {isUploadingMedia === 'new' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Image className="h-3 w-3" />}
              Imagem
            </button>
            <button
              onClick={() => document.getElementById('media-upload-new')?.click()}
              disabled={isUploadingMedia === 'new'}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-purple-100 hover:bg-purple-200 text-purple-700 rounded disabled:opacity-50"
            >
              <Video className="h-3 w-3" />
              Vídeo
            </button>
            <button
              onClick={() => document.getElementById('media-upload-new')?.click()}
              disabled={isUploadingMedia === 'new'}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-orange-100 hover:bg-orange-200 text-orange-700 rounded disabled:opacity-50"
            >
              <Mic className="h-3 w-3" />
              Áudio
            </button>
          </div>
          
          {/* Preview da mídia na nova mensagem */}
          {newMessage.mediaUrl && (
            <div className="mt-2 p-2 bg-white border border-gray-200 rounded flex items-center justify-between">
              <div className="flex items-center gap-2">
                {newMessage.mediaType === 'image' && <Image className="h-4 w-4 text-blue-600" />}
                {newMessage.mediaType === 'video' && <Video className="h-4 w-4 text-purple-600" />}
                {newMessage.mediaType === 'audio' && <Mic className="h-4 w-4 text-orange-600" />}
                <span className="text-xs text-gray-600 truncate max-w-48">{newMessage.mediaFileName}</span>
              </div>
              <button
                onClick={() => handleRemoveMedia('new')}
                className="p-1 hover:bg-red-100 text-red-500 rounded"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          
          <Button
            onClick={handleAddMessage}
            disabled={!newMessage.text.trim()}
            size="sm"
            className="mt-2 w-full"
          >
            <Plus className="h-4 w-4 mr-1" />
            Adicionar Mensagem
          </Button>
        </div>
        
        {/* Botão salvar mensagens */}
        <div className="flex gap-2">
          <Button
            onClick={handleSaveConfig}
            disabled={isSavingConfig}
            className="flex-1 bg-green-600 hover:bg-green-700"
          >
            {isSavingConfig ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            {isSavingConfig ? 'Salvando...' : 'Salvar Mensagens e Configuração'}
          </Button>
        </div>
        
        {configSaved && (
          <div className="p-2 bg-green-100 border border-green-300 rounded text-sm text-green-800 flex items-center gap-2">
            <CheckCircle className="h-4 w-4" />
            Configuração e mensagens salvas com sucesso!
          </div>
        )}
      </div>

      {/* Tabs para separar leads pendentes e disparados */}
      <div className="flex items-center gap-1 border-b border-gray-200 mb-4">
        <button
          onClick={() => { setActiveTab('pending'); setSelectedIds(new Set()) }}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
            activeTab === 'pending'
              ? 'bg-white border border-b-white border-gray-200 text-blue-600 -mb-px'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          Pendentes ({pendingLeads.length})
        </button>
        <button
          onClick={() => { setActiveTab('dispatched'); setSelectedIds(new Set()) }}
          className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${
            activeTab === 'dispatched'
              ? 'bg-white border border-b-white border-gray-200 text-green-600 -mb-px'
              : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
          }`}
        >
          Disparados ({dispatchedLeads.length})
        </button>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedIds.size === displayedLeads.length && displayedLeads.length > 0}
              onChange={() => {
                if (selectedIds.size === displayedLeads.length) {
                  setSelectedIds(new Set())
                } else {
                  setSelectedIds(new Set(displayedLeads.map(l => l.id)))
                }
              }}
              className="rounded cursor-pointer w-4 h-4"
            />
            <span className="text-sm text-gray-600">
              {selectedIds.size > 0 ? `${selectedIds.size} selecionado(s)` : 'Selecionar tudo'}
            </span>
          </label>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus className="h-4 w-4 mr-1" />
            Criar Lead
          </Button>
          <Button size="sm" variant="outline" onClick={handleRefresh} disabled={isRefreshing || isAutoDispatching}>
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>

          {selectedIds.size > 0 && (
            <>
              <Button
                size="sm"
                className="bg-purple-600 hover:bg-purple-700 text-white"
                onClick={() => setShowConfig(!showConfig)}
                disabled={isAutoDispatching}
                title="Configurar disparo humanizado"
              >
                ⚙️ Config
              </Button>
              <Button
                size="sm"
                className="bg-blue-600 hover:bg-blue-700 text-white"
                onClick={handleAutoDispatch}
                disabled={isAutoDispatching}
                title="Disparo automático com comportamento humanizado"
              >
                <Zap className="h-4 w-4 mr-1" />
                Disparo Humanizado
              </Button>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleSendToSelected}
                disabled={isAutoDispatching}
              >
                <MessageCircle className="h-4 w-4 mr-1" />
                Enviar para {selectedIds.size}
              </Button>
              <Button size="sm" variant="destructive" onClick={handleDeleteSelected} disabled={isAutoDispatching}>
                <Trash2 className="h-4 w-4 mr-1" />
                Apagar ({selectedIds.size})
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Lista de Leads */}
      <div className="space-y-0 rounded-lg border border-gray-200 bg-white overflow-hidden">
        {displayedLeads.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            {activeTab === 'pending' 
              ? 'Nenhum lead pendente. Todos os leads já foram disparados!'
              : 'Nenhum lead disparado ainda.'}
          </div>
        ) : displayedLeads.map((lead) => (
          <div
            key={lead.id}
            className="flex items-center justify-between gap-3 border-b border-gray-100 px-4 py-3 hover:bg-gray-50 transition-colors last:border-b-0"
          >
            {/* Checkbox */}
            <input
              type="checkbox"
              checked={selectedIds.has(lead.id)}
              onChange={() => handleToggleSelect(lead.id)}
              className="rounded cursor-pointer flex-shrink-0"
            />

            {/* Nome + Telefone + Data de disparo */}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate">{lead.nome_empresa}</p>
              <p className="text-sm text-gray-500 truncate">{lead.telefone}</p>
              {lead.disparado && lead.disparado_at && (
                <p className="text-xs text-green-600 mt-1">
                  Disparado em: {new Date(lead.disparado_at).toLocaleString('pt-BR')}
                </p>
              )}
            </div>

            {/* Status de envio */}
            {sendStatus[lead.id] === 'success' && (
              <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
            )}
            {sendStatus[lead.id] === 'error' && (
              <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
            )}
            {lead.disparado && !sendStatus[lead.id] && (
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full flex-shrink-0">
                Enviado
              </span>
            )}

            {/* Botões */}
            <div className="flex gap-2 flex-shrink-0">
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700"
                onClick={() => handleSendWhatsApp(lead)}
                disabled={sendingId === lead.id}
                title="Enviar via WhatsApp"
              >
                {sendingId === lead.id
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <MessageCircle className="h-4 w-4" />
                }
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={deletingId === lead.id}
                onClick={() => handleDelete(lead.id)}
                title="Remover lead"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </div>
      
      {/* Modal Criar Lead */}
      {showCreateModal && <CreateLeadModal />}
    </div>
  )
}
