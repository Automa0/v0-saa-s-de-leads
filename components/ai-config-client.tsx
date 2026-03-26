'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

interface AiConfig {
  id: string
  user_id: string
  tipo_ia: string
  prompt_personalizado: string
  palavras_proibidas: string[]
  ativo: boolean
  delay_min: number
  delay_max: number
  created_at: string
  updated_at: string
}

interface AiConfigClientProps {
  currentConfig: AiConfig | null
  userId: string
}

export function AiConfigClient({ currentConfig, userId }: AiConfigClientProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    tipo_ia: currentConfig?.tipo_ia || 'openai',
    prompt_personalizado: currentConfig?.prompt_personalizado || 'Voce e um especialista em vendas B2B.',
    palavras_proibidas: currentConfig?.palavras_proibidas?.join(', ') || '',
    ativo: currentConfig?.ativo ?? true,
    delay_min: currentConfig?.delay_min || 1,
    delay_max: currentConfig?.delay_max || 5,
  })

  const handleSave = async () => {
    setIsLoading(true)
    setError(null)
    setIsSaved(false)

    try {
      const response = await fetch('/api/ai-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: userId,
          ...formData,
          palavras_proibidas: formData.palavras_proibidas
            .split(',')
            .map(w => w.trim())
            .filter(w => w.length > 0),
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Erro ao salvar configuracoes')
      }

      setIsSaved(true)
      setTimeout(() => setIsSaved(false), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Mensagens de feedback */}
      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-700">
          <p className="font-semibold">Erro</p>
          <p>{error}</p>
        </div>
      )}

      {isSaved && (
        <div className="rounded-lg bg-green-50 border border-green-200 p-4 text-sm text-green-700">
          <p className="font-semibold">Salvo com sucesso!</p>
        </div>
      )}

      {/* Card de configuracao */}
      <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm space-y-6">
        {/* Modelo de IA */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Modelo de IA
          </label>
          <select
            value={formData.tipo_ia}
            onChange={(e) => setFormData({ ...formData, tipo_ia: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="openai">OpenAI (GPT-4o Mini)</option>
            <option value="claude">Claude (Anthropic)</option>
            <option value="groq">Groq</option>
          </select>
          <p className="text-xs text-slate-500 mt-1">Selecione qual modelo de IA sera usado para gerar respostas</p>
        </div>

        {/* Prompt do Sistema */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Instrucao para a IA
          </label>
          <textarea
            value={formData.prompt_personalizado}
            onChange={(e) => setFormData({ ...formData, prompt_personalizado: e.target.value })}
            rows={4}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: Voce e um especialista em vendas de software que responde rapidamente e profissionalmente..."
          />
          <p className="text-xs text-slate-500 mt-1">Este prompt sera enviado a IA para orientar como ela responde</p>
        </div>

        {/* Palavras Proibidas */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Palavras Proibidas
          </label>
          <textarea
            value={formData.palavras_proibidas}
            onChange={(e) => setFormData({ ...formData, palavras_proibidas: e.target.value })}
            rows={2}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: spam, proibido, nao responder"
          />
          <p className="text-xs text-slate-500 mt-1">Separe as palavras por virgula. A resposta sera recusada se contiver estas palavras</p>
        </div>

        {/* Ativo */}
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            id="ativo"
            checked={formData.ativo}
            onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
            className="w-4 h-4 rounded cursor-pointer"
          />
          <label htmlFor="ativo" className="text-sm font-semibold text-slate-900 cursor-pointer">
            Respostas Automaticas Ativadas
          </label>
        </div>

        {/* Comportamento Humanizado */}
        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
          <h4 className="font-semibold text-sm text-slate-900">Delay Humanizado</h4>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Delay Minimo (seg)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={formData.delay_min}
                onChange={(e) => setFormData({ ...formData, delay_min: parseInt(e.target.value) || 0 })}
                onBlur={(e) => { if (!e.target.value || parseInt(e.target.value) < 1) setFormData(f => ({ ...f, delay_min: 1 })) }}
                className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Delay Maximo (seg)
              </label>
              <input
                type="number"
                min="1"
                max="60"
                value={formData.delay_max}
                onChange={(e) => setFormData({ ...formData, delay_max: parseInt(e.target.value) || 0 })}
                onBlur={(e) => { if (!e.target.value || parseInt(e.target.value) < 1) setFormData(f => ({ ...f, delay_max: 5 })) }}
                className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <p className="text-xs text-slate-600">
            Aguardara entre {formData.delay_min} e {formData.delay_max} segundos antes de responder, simulando comportamento humano
          </p>
        </div>

        {/* Botao Salvar */}
        <div className="pt-4 border-t border-slate-200">
          <Button
            onClick={handleSave}
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            size="lg"
          >
            {isLoading ? 'Salvando...' : 'Salvar Configuracoes'}
          </Button>
        </div>
      </div>

      {/* Card de informacoes */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-semibold text-blue-900 text-sm mb-2">Como funciona</h3>
        <ul className="text-xs text-blue-800 space-y-1">
          <li>Estas configuracoes serao usadas quando uma mensagem chegar no webhook</li>
          <li>A IA gerara uma resposta baseada no prompt e no conteudo da mensagem</li>
          <li>A resposta sera validada contra as palavras proibidas antes de enviar</li>
          <li>Havera um delay humanizado antes de enviar a resposta</li>
        </ul>
      </div>
    </div>
  )
}
