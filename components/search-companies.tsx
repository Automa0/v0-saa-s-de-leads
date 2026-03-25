'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Search } from 'lucide-react'

interface SearchCompaniesProps {
  onSearch: (type: string, city: string) => void
}

const companyTypes = [
  'Restaurante',
  'Consultório',
  'Salão de Beleza',
  'Loja de Roupa',
  'Academia',
  'Farmácia',
  'Escritório de Advocacia',
  'Clínica Odontológica',
  'Padaria',
  'Supermercado',
]

const cities = [
  'São Paulo',
  'Rio de Janeiro',
  'Belo Horizonte',
  'Curitiba',
  'Porto Alegre',
  'Brasília',
  'Salvador',
  'Fortaleza',
  'Manaus',
  'Recife',
]

export function SearchCompanies({ onSearch }: SearchCompaniesProps) {
  const [type, setType] = useState('')
  const [city, setCity] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleSearch = async () => {
    if (type && city) {
      setIsLoading(true)
      try {
        await onSearch(type, city)
      } finally {
        setIsLoading(false)
      }
    }
  }

  return (
    <div className="w-full space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Tipo de Empresa
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            disabled={isLoading}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
          >
            <option value="">Selecione um tipo</option>
            {companyTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Cidade
          </label>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            disabled={isLoading}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500"
          >
            <option value="">Selecione uma cidade</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Button
        onClick={handleSearch}
        disabled={!type || !city || isLoading}
        className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400"
        size="lg"
      >
        <Search className="mr-2 h-4 w-4" />
        {isLoading ? 'Buscando...' : 'Buscar Empresas'}
      </Button>
    </div>
  )
}

