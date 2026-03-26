'use client'

import { Button } from '@/components/ui/button'
import { MessageCircle, Trash2, Phone, RefreshCw, CheckCircle, XCircle, Loader2, Zap } from 'lucide-react'
import { useState, useRef } from 'react'

interface Lead {
  id: string
  nome_empresa: string
  telefone: string
  cidade: string
  termo_busca: string
  endereco?: string
  created_at: string
}

interface LeadsTableProps {
  leads: Lead[]
}

export function LeadsTable({ leads }: LeadsTableProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [sendingId, setSendingId] = useState<string | null>(null)
  const [sendStatus, setSendStatus] = useState<Record<string, 'success' | 'error'>>({})
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [customMessage, setCustomMessage] = useState('Olá! Vi seu contato e gostaria de apresentar nossos serviços. Podemos conversar?')
  const [isAutoDispatching, setIsAutoDispatching] = useState(false)
  const [autoDispatchStatus, setAutoDispatchStatus] = useState<string | null>(null)
  const [autoDispatchProgress, setAutoDispatchProgress] = useState({ current: 0, total: 0, blockCurrent: 0, blockTotal: 0 })
  const abortAutoDispatchRef = useRef(false)
  
  // Configurações do disparo humanizado
  const [showConfig, setShowConfig] = useState(false)
  const [config, setConfig] = useState({
    blockSize: 10,
    delayMin: 60,
    delayMax: 240,
    pauseBlockMin: 2400, // 40 minutos em segundos
    pauseBlockMax: 4200, // 70 minutos em segundos
    stopTime: '19:00',
  })

  // Remove router reference completely

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja remover este lead?')) return
    setDeletingId(id)
    try {
      const response = await fetch(`/api/leads?id=${id}`, { method: 'DELETE' })
      if (response.ok) {
        // Não chamar router.refresh() aqui, apenas atualizar o estado
        setTimeout(() => window.location.reload(), 500)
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
      setSelectedIds(new Set())
      setTimeout(() => window.location.reload(), 500)
    } catch (error) {
      console.error('Erro ao deletar selecionados:', error)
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
      const mensagem = customMessage.replace('{nome}', lead.nome_empresa)
      console.log('[v0] Mensagem a enviar:', mensagem)
      console.log('[v0] Iniciando fetch para /api/send-whatsapp...')

      const response = await fetch('/api/send-whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numero: lead.telefone,
          mensagem,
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
      setErrorMessage('Um disparo já está em andamento.')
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
          const mensagem = customMessage.replace('{nome}', lead.nome_empresa)
          
          console.log(`[v0] Enviando para ${lead.nome_empresa} (${position}/${total})`)
          setAutoDispatchStatus(`Enviando para ${lead.nome_empresa} (${position}/${total}) - Bloco ${blockNum}/${blocks}`)
          setAutoDispatchProgress({ current: position, total, blockCurrent: blockNum, blockTotal: blocks })

          const response = await fetch('/api/send-whatsapp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              numero: lead.telefone,
              mensagem,
            }),
          })

          const data = await response.json()

          if (response.ok && data.success) {
            console.log(`[v0] Enviado com sucesso para ${lead.nome_empresa}`)
            setSendStatus((prev) => ({ ...prev, [lead.id]: 'success' }))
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
      <div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
        <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-gray-100">
          <Phone className="h-6 w-6 text-gray-400" />
        </div>
        <p className="text-gray-500">Nenhuma empresa encontrada. Realize uma busca para começar.</p>
      </div>
    )
  }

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

          <button
            onClick={() => setShowConfig(false)}
            className="w-full px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded"
          >
            Fechar Configurações
          </button>
        </div>
      )}

      {/* Mensagem personalizada */}
      <div className="rounded-lg border border-gray-200 bg-white p-3">
        <label className="text-xs font-semibold text-gray-600 uppercase mb-1 block">
          Mensagem WhatsApp (use {'{nome}'} para o nome da empresa)
        </label>
        <textarea
          value={customMessage}
          onChange={(e) => setCustomMessage(e.target.value)}
          rows={2}
          className="w-full rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500 resize-none"
        />
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedIds.size === leads.length && leads.length > 0}
              onChange={handleSelectAll}
              className="rounded cursor-pointer w-4 h-4"
            />
            <span className="text-sm text-gray-600">
              {selectedIds.size > 0 ? `${selectedIds.size} selecionado(s)` : 'Selecionar tudo'}
            </span>
          </label>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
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
        {leads.map((lead) => (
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

            {/* Nome + Telefone */}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate">{lead.nome_empresa}</p>
              <p className="text-sm text-gray-500 truncate">{lead.telefone}</p>
            </div>

            {/* Status de envio */}
            {sendStatus[lead.id] === 'success' && (
              <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
            )}
            {sendStatus[lead.id] === 'error' && (
              <XCircle className="h-5 w-5 text-red-500 flex-shrink-0" />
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
    </div>
  )
}
