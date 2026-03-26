'use client'

import { Button } from '@/components/ui/button'
import { MessageCircle, Trash2, Phone, RefreshCw, CheckCircle, XCircle, Loader2, Zap } from 'lucide-react'
import { useRouter } from 'next/navigation'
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
  const [autoDispatchProgress, setAutoDispatchProgress] = useState({ current: 0, total: 0 })
  const abortAutoDispatchRef = useRef(false)
  const router = useRouter()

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

  // Disparo automático sequencial com delay de 2 minutos entre cada envio
  const handleAutoDispatch = async () => {
    if (selectedIds.size === 0) {
      setErrorMessage('Selecione pelo menos um lead para o disparo automático')
      return
    }

    if (isAutoDispatching) {
      setErrorMessage('Um disparo já está em andamento. Aguarde a conclusão.')
      return
    }

    const selectedLeads = leads.filter((l) => selectedIds.has(l.id))
    const total = selectedLeads.length
    
    if (!confirm(`Iniciar disparo automático para ${total} lead(s)?\n\nSerá enviada uma mensagem a cada 2 minutos.\nTempo total estimado: ${Math.ceil((total - 1) * 2)} minutos`)) {
      return
    }

    setIsAutoDispatching(true)
    setAutoDispatchProgress({ current: 0, total })
    setErrorMessage(null)

    for (let i = 0; i < selectedLeads.length; i++) {
      const lead = selectedLeads[i]
      const position = i + 1
      
      console.log(`[v0] Enviando para ${lead.nome_empresa}... (${position}/${total})`)
      setAutoDispatchStatus(`Enviando para ${lead.nome_empresa}...`)
      setAutoDispatchProgress({ current: position, total })

      try {
        const mensagem = customMessage.replace('{nome}', lead.nome_empresa)
        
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
          console.log(`[v0] Mensagem enviada para ${lead.nome_empresa}`)
          setSendStatus((prev) => ({ ...prev, [lead.id]: 'success' }))
          setAutoDispatchStatus(`Mensagem enviada para ${lead.nome_empresa}`)
        } else {
          console.error(`[v0] Erro ao enviar para ${lead.nome_empresa}:`, data.error)
          setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
          setAutoDispatchStatus(`Erro ao enviar para ${lead.nome_empresa}`)
        }
      } catch (error) {
        console.error(`[v0] Erro ao enviar para ${lead.nome_empresa}:`, error)
        setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
        setAutoDispatchStatus(`Erro ao enviar para ${lead.nome_empresa}`)
      }

      // Aguardar 2 minutos antes do próximo envio (exceto no último)
      if (i < selectedLeads.length - 1) {
        console.log(`[v0] Aguardando 2 minutos antes do próximo envio...`)
        setAutoDispatchStatus(`Próximo envio em 2 minutos... (${position}/${total} enviados)`)
        
        // Aguardar 2 minutos (120000 ms)
        await new Promise(resolve => setTimeout(resolve, 120000))
      }
    }

    console.log('[v0] Envio finalizado!')
    setAutoDispatchStatus('Envio finalizado')
    
    setTimeout(() => {
      setIsAutoDispatching(false)
      setAutoDispatchStatus(null)
      setAutoDispatchProgress({ current: 0, total: 0 })
    }, 3000)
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
              <p className="text-xs text-blue-700 mt-1">
                Progresso: {autoDispatchProgress.current} de {autoDispatchProgress.total}
              </p>
              {autoDispatchProgress.total > 0 && (
                <div className="w-full bg-blue-200 rounded-full h-2 mt-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${(autoDispatchProgress.current / autoDispatchProgress.total) * 100}%` }}
                  />
                </div>
              )}
            </div>
          </div>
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
                className="bg-blue-600 hover:bg-blue-700 text-white"
                onClick={handleAutoDispatch}
                disabled={isAutoDispatching}
                title="Disparo automático com intervalo de 2 minutos"
              >
                <Zap className="h-4 w-4 mr-1" />
                Disparo Automático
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
