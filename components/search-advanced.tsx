'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Search, Globe } from 'lucide-react'

interface SearchAdvancedProps {
  onSearch: (filters: SearchFilters) => void
  isLoading?: boolean
}

export interface SearchFilters {
  nicho: string
  regiao: string
  estado: string
  cidade: string
  type: 'cidade' | 'estado' | 'regiao' | 'brasil'
}

const REGIOES = [
  { label: 'Todas', value: 'todas' },
  { label: 'Sudeste', value: 'sudeste' },
  { label: 'Sul', value: 'sul' },
  { label: 'Nordeste', value: 'nordeste' },
  { label: 'Norte', value: 'norte' },
  { label: 'Centro-Oeste', value: 'centro-oeste' },
]

const ESTADOS_POR_REGIAO: Record<string, Array<{ label: string; value: string }>> = {
  sudeste: [
    { label: 'Todos os estados', value: 'todos' },
    { label: 'São Paulo', value: 'SP' },
    { label: 'Rio de Janeiro', value: 'RJ' },
    { label: 'Minas Gerais', value: 'MG' },
    { label: 'Espírito Santo', value: 'ES' },
  ],
  sul: [
    { label: 'Todos os estados', value: 'todos' },
    { label: 'Rio Grande do Sul', value: 'RS' },
    { label: 'Santa Catarina', value: 'SC' },
    { label: 'Paraná', value: 'PR' },
  ],
  nordeste: [
    { label: 'Todos os estados', value: 'todos' },
    { label: 'Bahia', value: 'BA' },
    { label: 'Ceará', value: 'CE' },
    { label: 'Pernambuco', value: 'PE' },
    { label: 'Maranhão', value: 'MA' },
    { label: 'Rio Grande do Norte', value: 'RN' },
    { label: 'Paraíba', value: 'PB' },
    { label: 'Alagoas', value: 'AL' },
    { label: 'Sergipe', value: 'SE' },
  ],
  norte: [
    { label: 'Todos os estados', value: 'todos' },
    { label: 'Amazonas', value: 'AM' },
    { label: 'Pará', value: 'PA' },
    { label: 'Rondônia', value: 'RO' },
    { label: 'Acre', value: 'AC' },
    { label: 'Amapá', value: 'AP' },
    { label: 'Roraima', value: 'RR' },
    { label: 'Tocantins', value: 'TO' },
  ],
  'centro-oeste': [
    { label: 'Todos os estados', value: 'todos' },
    { label: 'Goiás', value: 'GO' },
    { label: 'Mato Grosso', value: 'MT' },
    { label: 'Mato Grosso do Sul', value: 'MS' },
    { label: 'Distrito Federal', value: 'DF' },
  ],
}

// Principais cidades por estado para busca
const CIDADES_POR_ESTADO: Record<string, string[]> = {
  SP: ['São Paulo', 'Campinas', 'Santos', 'Sorocaba', 'Jundiaí'],
  RJ: ['Rio de Janeiro', 'Niterói', 'Duque de Caxias', 'Nova Iguaçu', 'Rio das Ostras', 'Araruama'],
  MG: ['Belo Horizonte', 'Uberlândia', 'Contagem', 'Betim', 'Montes Claros'],
  ES: ['Vitória', 'Vila Velha', 'Cariacica', 'Serra'],
  RS: ['Porto Alegre', 'Caxias do Sul', 'Pelotas', 'Santa Maria'],
  SC: ['Florianópolis', 'Blumenau', 'Joinville', 'Chapecó'],
  PR: ['Curitiba', 'Londrina', 'Maringá', 'Cascavel', 'Ponta Grossa'],
  BA: ['Salvador', 'Feira de Santana', 'Vitória da Conquista', 'Ilhéus'],
  CE: ['Fortaleza', 'Caucaia', 'Juazeiro do Norte', 'Maracanaú'],
  PE: ['Recife', 'Jaboatão', 'Olinda', 'Caruaru'],
  todos: [],
}

export function SearchAdvanced({ onSearch, isLoading = false }: SearchAdvancedProps) {
  const [nicho, setNicho] = useState('')
  const [regiao, setRegiao] = useState('todas')
  const [estado, setEstado] = useState('todos')
  const [cidade, setCidade] = useState('')
  const [localLoading, setLocalLoading] = useState(false)

  const estadosDisponiveis = ESTADOS_POR_REGIAO[regiao] || []
  const cidadesDisponiveis = CIDADES_POR_ESTADO[estado] || []

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!nicho.trim()) return

    setLocalLoading(true)
    try {
      // Determinar tipo de busca
      let type: SearchFilters['type'] = 'brasil'
      
      if (cidade) {
        type = 'cidade'
      } else if (estado && estado !== 'todos') {
        type = 'estado'
      } else if (regiao && regiao !== 'todas') {
        type = 'regiao'
      }

      await onSearch({
        nicho: nicho.trim(),
        regiao,
        estado,
        cidade,
        type,
      })
    } finally {
      setLocalLoading(false)
    }
  }

  const loading = isLoading || localLoading

  return (
    <form onSubmit={handleSearch} className="w-full space-y-4">
      {/* Nicho */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-gray-700">
          Nicho da Empresa *
        </label>
        <Input
          type="text"
          value={nicho}
          onChange={(e) => setNicho(e.target.value)}
          placeholder="Ex: assistência técnica, dentista, loja de roupas"
          disabled={loading}
          className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm"
        />
      </div>

      {/* Região */}
      <div>
        <label className="mb-2 block text-sm font-semibold text-gray-700">
          Região (opcional)
        </label>
        <select
          value={regiao}
          onChange={(e) => {
            setRegiao(e.target.value)
            setEstado('todos')
            setCidade('')
          }}
          disabled={loading}
          className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm"
        >
          {REGIOES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      {/* Estado */}
      {regiao !== 'todas' && (
        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Estado (opcional)
          </label>
          <select
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value)
              setCidade('')
            }}
            disabled={loading}
            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm"
          >
            {estadosDisponiveis.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Cidade */}
      {estado && estado !== 'todos' && (
        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Cidade (opcional)
          </label>
          {cidadesDisponiveis.length > 0 ? (
            <select
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm"
            >
              <option value="">Todas as cidades</option>
              {cidadesDisponiveis.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          ) : (
            <Input
              type="text"
              value={cidade}
              onChange={(e) => setCidade(e.target.value)}
              placeholder="Digite a cidade"
              disabled={loading}
              className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm"
            />
          )}
        </div>
      )}

      {/* Botões */}
      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={!nicho.trim() || loading}
          className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400"
        >
          <Search className="mr-2 h-4 w-4" />
          {loading ? 'Buscando...' : 'Buscar'}
        </Button>

        <Button
          type="button"
          variant="outline"
          disabled={loading}
          onClick={() => {
            const filters: SearchFilters = {
              nicho: nicho.trim(),
              regiao: 'todas',
              estado: 'todos',
              cidade: '',
              type: 'brasil',
            }
            if (nicho.trim()) onSearch(filters)
          }}
          title="Buscar em todo Brasil"
          className="px-4"
        >
          <Globe className="h-4 w-4" />
        </Button>
      </div>

      <p className="text-xs text-gray-500">
        * Nicho é obrigatório. Os outros campos são opcionais. Clique no globo para buscar em todo Brasil.
      </p>
    </form>
  )
}
