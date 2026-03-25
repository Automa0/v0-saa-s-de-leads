'use client'

import { SearchCompanies } from '@/components/search-companies'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Spinner } from '@/components/ui/spinner'

export function SearchCompaniesClient({ userEmail }: { userEmail: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const handleSearch = async (query: string) => {
    setError(null)
    setSuccess(null)
    setIsLoading(true)

    try {
      console.log('[v0] Iniciando busca:', query)

      const response = await fetch('/api/search-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      })

      const data = await response.json()

      if (!response.ok) {
        console.error('[v0] Erro na resposta:', data)
        setError(data.error || 'Erro ao buscar empresas')
        setIsLoading(false)
        return
      }

      console.log('[v0] Resposta da API:', data)
      
      if (data.count > 0) {
        setSuccess(`${data.count} leads encontrados! Mostrando os primeiros 10...`)
      } else {
        setSuccess('Nenhum lead encontrado para essa busca.')
      }

      // Aguardar um pouco para o usuário ver a mensagem, depois recarregar
      setTimeout(() => {
        setIsLoading(false)
        router.refresh()
      }, 2000)
    } catch (err) {
      console.error('[v0] Erro na busca:', err)
      setError(err instanceof Error ? err.message : 'Erro desconhecido')
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <SearchCompanies onSearch={handleSearch} isLoading={isLoading} />
      
      {isLoading && (
        <div className="rounded-lg bg-blue-50 p-4 border border-blue-200 flex items-center gap-3">
          <Spinner className="h-4 w-4" />
          <p className="text-sm text-blue-700">Buscando empresas...</p>
        </div>
      )}
      
      {error && !isLoading && (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700 border border-red-200">
          <p className="font-semibold">Erro:</p>
          <p>{error}</p>
        </div>
      )}
      
      {success && !isLoading && (
        <div className="rounded-lg bg-green-50 p-4 text-sm text-green-700 border border-green-200">
          <p className="font-semibold">Sucesso!</p>
          <p>{success}</p>
        </div>
      )}
    </div>
  )
}
