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

  // Separar leads com e sem WhatsApp
  const leadsComWhatsApp = leads.filter(
    (lead) => lead.telefone && lead.telefone !== 'Não informado'
  )
  const leadsSemWhatsApp = leads.filter(
    (lead) => !lead.telefone || lead.telefone === 'Não informado'
  )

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
    const mensagem = `Olá ${nome_empresa}! Sou do LeadHub e gostaria de oferecer nossos serviços.`
    // Remove all non-digit characters
    const cleanPhone = telefone.replace(/\D/g, '')
    // Ensure the phone number has country code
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
        <p className="text-gray-500">Nenhum lead encontrado. Realize uma busca para começar.</p>
      </div>
    )
  }

  const renderLeadsSection = (sectionLeads: Lead[], title: string, isWhatsApp: boolean) => {
    if (sectionLeads.length === 0) return null

    return (
      <div className="space-y-3 sm:space-y-4">
        <div className="flex items-center gap-2">
          {isWhatsApp && <div className="h-1 w-4 rounded-full bg-green-600"></div>}
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
            {sectionLeads.length}
          </span>
        </div>

        {/* Mobile view */}
        <div className="block sm:hidden space-y-3 rounded-lg border border-gray-200 bg-white overflow-hidden">
          {sectionLeads.map((lead) => (
            <div key={lead.id} className="space-y-3 border-b border-gray-200 p-4 last:border-b-0">
              <div>
                <p className="text-xs font-semibold uppercase text-gray-500">Empresa</p>
                <p className="mt-1 font-semibold text-gray-900">{lead.nome_empresa}</p>
              </div>
              
              {isWhatsApp ? (
                // Seção com WhatsApp - mostra nome + telefone + botão
                <>
                  <div>
                    <p className="text-xs font-semibold uppercase text-gray-500">Telefone</p>
                    <p className="mt-1 text-sm text-gray-700 font-medium">{lead.telefone}</p>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button
                      size="sm"
                      className="flex-1 bg-green-600 hover:bg-green-700"
                      onClick={() => handleWhatsApp(lead.telefone, lead.nome_empresa)}
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span className="ml-1">WhatsApp</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={deletingId === lead.id}
                      onClick={() => handleDelete(lead.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </>
              ) : (
                // Seção sem WhatsApp - mostra nome + endereço/categoria
                <>
                  {lead.endereco && (
                    <div>
                      <p className="text-xs font-semibold uppercase text-gray-500">Endereço / Categoria</p>
                      <p className="mt-1 text-sm text-gray-700 line-clamp-2">{lead.endereco}</p>
                    </div>
                  )}
                  <div className="flex gap-2 pt-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      className="w-full"
                      disabled={deletingId === lead.id}
                      onClick={() => handleDelete(lead.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>

        {/* Desktop view */}
        <div className="hidden sm:block overflow-hidden rounded-lg border border-gray-200 bg-white">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-700">
                  Empresa
                </th>
                {isWhatsApp ? (
                  <>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-700">
                      Telefone
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-700">
                      Ações
                    </th>
                  </>
                ) : (
                  <>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-700">
                      Endereço / Categoria
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-700">
                      Ações
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {sectionLeads.map((lead) => (
                <tr key={lead.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900">
                    {lead.nome_empresa}
                  </td>
                  {isWhatsApp ? (
                    <>
                      <td className="px-6 py-4 text-sm text-gray-600 font-medium">{lead.telefone}</td>
                      <td className="px-6 py-4">
                        <div className="flex gap-2">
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
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="px-6 py-4 text-sm text-gray-600 max-w-sm truncate" title={lead.endereco}>
                        {lead.endereco || 'N/A'}
                      </td>
                      <td className="px-6 py-4">
                        <Button
                          size="sm"
                          variant="destructive"
                          disabled={deletingId === lead.id}
                          onClick={() => handleDelete(lead.id)}
                          title="Remover lead"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {renderLeadsSection(leadsComWhatsApp, 'Leads com WhatsApp', true)}
      {renderLeadsSection(leadsSemWhatsApp, 'Outros Leads', false)}
    </div>
  )
}
