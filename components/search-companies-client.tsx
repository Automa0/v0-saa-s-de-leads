'use client'

import { SearchCompanies } from '@/components/search-companies'
import { useRouter } from 'next/navigation'
import { useState, useEffect } from 'react'
import { Spinner } from '@/components/ui/spinner'

export function SearchCompaniesClient({ userEmail }: { userEmail: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [loadingCount, setLoadingCount] = useState(0)

  const handleSearch = async (query: string) => {
    setError(null)
    setSuccess(null)
    setIsLoading(true)
    setLoadingCount(0)

    // Simular contador progressivo durante a busca
    const countInterval = setInterval(() => {
      setLoadingCount((prev) => {
        if (prev >= 50) {
          clearInterval(countInterval)
          return prev
        }
        return prev + Math.floor(Math.random() * 8) + 2
      })
    }, 300)

    try {
      console.log('[v0] Iniciando busca:', query)

      const response = await fetch('/api/search-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      })

      clearInterval(countInterval)

      const data = await response.json()

      if (!response.ok) {
        console.error('[v0] Erro na resposta:', data)
        setError(data.error || 'Erro ao buscar empresas')
        setIsLoading(false)
        return
      }

      console.log('[v0] Resposta da API:', data)

      if (data.count > 0) {
        setSuccess(
          `${data.count} empresas brasileiras encontradas! ${data.stats?.comContato || 0} com contato, ${data.stats?.semContato || 0} sem contato.`
        )
      } else {
        setSuccess('Nenhuma empresa encontrada para essa busca.')
      }

      setLoadingCount(data.count)

      // Aguardar um pouco para o usuário ver a mensagem, depois recarregar
      setTimeout(() => {
        setIsLoading(false)
        router.refresh()
      }, 2000)
    } catch (err) {
      console.error('[v0] Erro na busca:', err)
      setError(err instanceof Error ? err.message : 'Erro desconhecido')
      setIsLoading(false)
      clearInterval(countInterval)
    }
  }

  return (
    <div className="space-y-4">
      <SearchCompanies onSearch={handleSearch} isLoading={isLoading} />

      {isLoading && (
        <div className="rounded-lg bg-blue-50 p-4 border border-blue-200 flex items-center gap-3">
          <Spinner className="h-4 w-4" />
          <div className="flex-1">
            <p className="text-sm text-blue-700 font-medium">
              Carregando empresas brasileiras do Google Maps...
            </p>
            {loadingCount > 0 && (
              <p className="text-xs text-blue-600 mt-1">
                {loadingCount} empresa{loadingCount !== 1 ? 's' : ''} carregada{loadingCount !== 1 ? 's' : ''}...
              </p>
            )}
          </div>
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
