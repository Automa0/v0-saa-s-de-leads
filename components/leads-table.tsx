'use client'

import { Button } from '@/components/ui/button'
import { MessageCircle, Trash2, Phone } from 'lucide-react'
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
  const router = useRouter()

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
    <div className="space-y-2 rounded-lg border border-gray-200 bg-white overflow-hidden">
      {/* Mostra lista tipo Google Maps: Nome + Telefone */}
      {leads.map((lead) => (
        <div
          key={lead.id}
          className="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 hover:bg-gray-50 transition-colors last:border-b-0"
        >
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
  )
}
