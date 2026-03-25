'use client'

import { SearchCompanies } from '@/components/search-companies'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function SearchCompaniesClient({ userEmail }: { userEmail: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleSearch = async (type: string, city: string) => {
    setError(null)
    setSuccess(null)

    try {
      console.log('[v0] Iniciando busca:', { type, city })

      const response = await fetch('/api/search-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, city }),
      })

      const data = await response.json()

      if (!response.ok) {
        console.error('[v0] Erro na resposta:', data)
        setError(data.error || 'Erro ao buscar empresas')
        return
      }

      console.log('[v0] Resposta da API:', data)
      setSuccess(data.message || `${data.count} leads encontrados!`)

      // Aguardar um pouco para o usuário ver a mensagem, depois recarregar
      setTimeout(() => {
        router.refresh()
      }, 1500)
    } catch (err) {
      console.error('[v0] Erro na busca:', err)
      setError(err instanceof Error ? err.message : 'Erro desconhecido')
    }
  }

  return (
    <div className="space-y-4">
      <SearchCompanies onSearch={handleSearch} />
      {error && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 border border-red-200">
          <p className="font-semibold">Erro:</p>
          <p>{error}</p>
        </div>
      )}
      {success && (
        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700 border border-green-200">
          <p className="font-semibold">Sucesso!</p>
          <p>{success}</p>
        </div>
      )}
    </div>
  )
}
