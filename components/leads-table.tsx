'use client'

import { Button } from '@/components/ui/button'
import { MessageCircle, Trash2, Phone, RefreshCw, CheckCircle, XCircle, Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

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
  const [customMessage, setCustomMessage] = useState('Olá! Vi seu contato e gostaria de apresentar nossos serviços. Podemos conversar?')
  const router = useRouter()

  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja remover este lead?')) return
    setDeletingId(id)
    try {
      const response = await fetch(`/api/leads?id=${id}`, { method: 'DELETE' })
      if (response.ok) router.refresh()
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
      router.refresh()
    } catch (error) {
      console.error('[v0] Erro ao deletar selecionados:', error)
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
    router.refresh()
    setTimeout(() => setIsRefreshing(false), 1000)
  }

  // Enviar via Evolution API (WhatsApp local)
  const handleSendWhatsApp = async (lead: Lead) => {
    setSendingId(lead.id)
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

      if (response.ok) {
        setSendStatus((prev) => ({ ...prev, [lead.id]: 'success' }))
        setTimeout(() => setSendStatus((prev) => { const n = {...prev}; delete n[lead.id]; return n }), 3000)
      } else {
        const data = await response.json()
        console.error('[v0] Erro ao enviar:', data)
        setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
        setTimeout(() => setSendStatus((prev) => { const n = {...prev}; delete n[lead.id]; return n }), 4000)
      }
    } catch (error) {
      console.error('[v0] Erro ao enviar WhatsApp:', error)
      setSendStatus((prev) => ({ ...prev, [lead.id]: 'error' }))
      setTimeout(() => setSendStatus((prev) => { const n = {...prev}; delete n[lead.id]; return n }), 4000)
    } finally {
      setSendingId(null)
    }
  }

  // Enviar mensagem para todos os selecionados
  const handleSendToSelected = async () => {
    if (selectedIds.size === 0) return
    const selectedLeads = leads.filter((l) => selectedIds.has(l.id))
    for (const lead of selectedLeads) {
      await handleSendWhatsApp(lead)
    }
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
          <Button size="sm" variant="outline" onClick={handleRefresh} disabled={isRefreshing}>
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>

          {selectedIds.size > 0 && (
            <>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleSendToSelected}
              >
                <MessageCircle className="h-4 w-4 mr-1" />
                Enviar para {selectedIds.size}
              </Button>
              <Button size="sm" variant="destructive" onClick={handleDeleteSelected}>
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


  const handleDelete = async (id: string) => {
    if (!confirm('Tem certeza que deseja remover este lead?')) return

    setDeletingId(id)
    try {
      const response = await fetch(`/api/leads?id=${id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        router.refresh()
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
        await fetch(`/api/leads?id=${id}`, {
          method: 'DELETE',
        })
      }
      setSelectedIds(new Set())
      router.refresh()
    } catch (error) {
      console.error('[v0] Erro ao deletar selecionados:', error)
    }
  }

  const handleToggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const handleSelectAll = () => {
    if (selectedIds.size === leads.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(leads.map((l) => l.id)))
    }
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    router.refresh()
    setTimeout(() => setIsRefreshing(false), 1000)
  }

  const handleWhatsApp = (telefone: string, nome_empresa: string) => {
    const mensagem = `Olá ${nome_empresa}! Sou do LeadHub.`
    const cleanPhone = telefone.replace(/\D/g, '')
    const phoneWithCountry = cleanPhone.startsWith('55') ? cleanPhone : '55' + cleanPhone
    const whatsappUrl = `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(mensagem)}`
    window.open(whatsappUrl, '_blank')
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
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={selectedIds.size === leads.length}
              onChange={handleSelectAll}
              className="rounded cursor-pointer w-4 h-4"
            />
            <span className="text-sm text-gray-600">
              {selectedIds.size > 0 ? `${selectedIds.size} selecionado(s)` : 'Selecionar tudo'}
            </span>
          </label>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Atualizar lista"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
          </Button>

          {selectedIds.size > 0 && (
            <Button
              size="sm"
              variant="destructive"
              onClick={handleDeleteSelected}
              title="Apagar selecionados"
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Apagar ({selectedIds.size})
            </Button>
          )}
        </div>
      </div>

      {/* Lista de Leads */}
      <div className="space-y-2 rounded-lg border border-gray-200 bg-white overflow-hidden">
        {leads.map((lead) => (
          <div
            key={lead.id}
            className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 hover:bg-gray-50 transition-colors last:border-b-0"
          >
            {/* Checkbox */}
            <input
              type="checkbox"
              checked={selectedIds.has(lead.id)}
              onChange={() => handleToggleSelect(lead.id)}
              className="rounded cursor-pointer"
            />

            {/* Nome + Telefone (lado esquerdo) */}
            <div className="flex-1 min-w-0">
              <p className="font-medium text-gray-900 truncate">{lead.nome_empresa}</p>
              <p className="text-sm text-gray-600 truncate">{lead.telefone}</p>
            </div>

            {/* Botões (lado direito) */}
            <div className="flex gap-2 flex-shrink-0">
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700"
                onClick={() => handleWhatsApp(lead.telefone, lead.nome_empresa)}
                title="Enviar via WhatsApp"
              >
                <MessageCircle className="h-4 w-4" />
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
