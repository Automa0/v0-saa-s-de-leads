'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Search } from 'lucide-react'

interface SearchCompaniesProps {
  onSearch: (query: string) => void
  isLoading?: boolean
}

export function SearchCompanies({ onSearch, isLoading = false }: SearchCompaniesProps) {
  const [query, setQuery] = useState('')
  const [localLoading, setLocalLoading] = useState(false)

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (query.trim()) {
      setLocalLoading(true)
      try {
        await onSearch(query)
      } finally {
        setLocalLoading(false)
      }
    }
  }

  const loading = isLoading || localLoading
  return (
    <form onSubmit={handleSearch} className="w-full space-y-4">
      <div>
        <label className="mb-2 block text-sm font-semibold text-gray-700">
          O que você procura?
        </label>
        <Input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Digite o que você procura (ex: loja de roupa, mercado em SP, dentista no RJ)"
          disabled={loading}
          className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:bg-gray-50 disabled:text-gray-500"
        />
      </div>

      <Button
        type="submit"
        disabled={!query.trim() || loading}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400"
        size="lg"
      >
        <Search className="mr-2 h-4 w-4" />
        {loading ? 'Buscando...' : 'Buscar Empresas'}
      </Button>
    </form>
  )
}

