'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

interface Config {
  id: string
  ai_prompt: string
  delay_min: number
  delay_max: number
  ai_rules?: string
  ai_instruction?: string
  ai_context_url?: string
  split_messages?: boolean
  max_message_parts?: number
  typing_min?: number
  typing_max?: number
}

interface AiConfigClientProps {
  currentConfig: Config | null
}

export function AiConfigClient({ currentConfig }: AiConfigClientProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    ai_prompt: currentConfig?.ai_prompt || 'Você é um especialista em vendas B2B.',
    delay_min: Number(currentConfig?.delay_min) || 1,
    delay_max: Number(currentConfig?.delay_max) || 5,
    ai_rules: currentConfig?.ai_rules || '',
    ai_instruction: currentConfig?.ai_instruction || 'Você é um assistente de vendas profissional.',
    ai_context_url: currentConfig?.ai_context_url || '',
    split_messages: currentConfig?.split_messages ?? true,
    max_message_parts: Number(currentConfig?.max_message_parts) || 3,
    typing_min: Number(currentConfig?.typing_min) || 15,
    typing_max: Number(currentConfig?.typing_max) || 25,
  })

  const handleSave = async () => {
    setIsLoading(true)
    setError(null)
    setIsSaved(false)

    try {
      const response = await fetch('/api/ai-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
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
        {/* Modelo de IA - fixo OpenAI */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Modelo de IA
          </label>
          <div className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-100 text-slate-700">
            OpenAI (GPT-4o Mini)
          </div>
          <p className="text-xs text-slate-500 mt-1">Modelo fixo para geracao de respostas</p>
        </div>

        {/* Prompt do Sistema */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Instrucao para a IA
          </label>
          <textarea
            value={formData.ai_prompt}
            onChange={(e) => setFormData({ ...formData, ai_prompt: e.target.value })}
            rows={4}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: Voce e um especialista em vendas de software que responde rapidamente e profissionalmente..."
          />
          <p className="text-xs text-slate-500 mt-1">Este prompt sera enviado a IA para orientar como ela responde</p>
        </div>

        {/* Regras (o que a IA NÃO pode falar) */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Regras (o que a IA NÃO pode falar)
          </label>
          <textarea
            value={formData.ai_rules}
            onChange={(e) => setFormData({ ...formData, ai_rules: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: Nunca fale sobre política, religião ou dados confidenciais..."
          />
          <p className="text-xs text-slate-500 mt-1">Regras rígidas que a IA NUNCA deve quebrar (máxima prioridade)</p>
        </div>

        {/* Instrução da IA */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Instrução da IA (comportamento e objetivo)
          </label>
          <textarea
            value={formData.ai_instruction}
            onChange={(e) => setFormData({ ...formData, ai_instruction: e.target.value })}
            rows={3}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: Seu objetivo é qualificar leads e agendar demonstrações de produto..."
          />
          <p className="text-xs text-slate-500 mt-1">Define o comportamento, objetivo e contexto da IA</p>
        </div>

        {/* URL de Contexto */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            URL de Contexto Externo (opcional)
          </label>
          <input
            type="url"
            value={formData.ai_context_url}
            onChange={(e) => setFormData({ ...formData, ai_context_url: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Ex: https://exemplo.com/contexto.txt"
          />
          <p className="text-xs text-slate-500 mt-1">URL para buscar contexto adicional (ex: FAQ, documentação). Deixe em branco para desativar.</p>
        </div>

        {/* Comportamento Humanizado */}
        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
          <h4 className="font-semibold text-sm text-slate-900">Comportamento Humanizado</h4>

          {/* Delay entre respostas */}
          <div>
            <h5 className="text-xs font-semibold text-slate-800 mb-3">Delay entre respostas</h5>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Minimo (seg)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={formData.delay_min || 1}
                  onChange={(e) => setFormData({ ...formData, delay_min: e.target.value === '' ? 1 : parseInt(e.target.value) || 1 })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maximo (seg)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={formData.delay_max || 5}
                  onChange={(e) => setFormData({ ...formData, delay_max: e.target.value === '' ? 5 : parseInt(e.target.value) || 5 })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-2">
              Aguardara entre {formData.delay_min} e {formData.delay_max} segundos antes de responder
            </p>
          </div>

          {/* Simulacao de digitacao */}
          <div className="border-t border-slate-300 pt-4">
            <h5 className="text-xs font-semibold text-slate-800 mb-3">Simulação de digitação</h5>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Minimo (seg)
                </label>
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={formData.typing_min || 15}
                  onChange={(e) => setFormData({ ...formData, typing_min: e.target.value === '' ? 15 : parseInt(e.target.value) || 15 })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maximo (seg)
                </label>
                <input
                  type="number"
                  min="5"
                  max="60"
                  value={formData.typing_max || 25}
                  onChange={(e) => setFormData({ ...formData, typing_max: e.target.value === '' ? 25 : parseInt(e.target.value) || 25 })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-2">
              Mostrara digitação por {formData.typing_min} a {formData.typing_max} segundos antes de cada mensagem
            </p>
          </div>

          {/* Divisão de mensagens */}
          <div className="border-t border-slate-300 pt-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.split_messages}
                onChange={(e) => setFormData({ ...formData, split_messages: e.target.checked })}
                className="rounded w-4 h-4 text-blue-600 focus:ring-2 focus:ring-blue-500"
              />
              <span className="text-xs font-semibold text-slate-800">Dividir mensagens longas</span>
            </label>
            {formData.split_messages && (
              <div className="mt-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maximo de partes por mensagem
                </label>
                <input
                  type="number"
                  min="1"
                  max="5"
                  value={formData.max_message_parts || 3}
                  onChange={(e) => setFormData({ ...formData, max_message_parts: e.target.value === '' ? 3 : parseInt(e.target.value) || 3 })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <p className="text-xs text-slate-600 mt-2">
                  Dividira respostas longas em ate {formData.max_message_parts} mensagens separadas
                </p>
              </div>
            )}
          </div>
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
          <li>A IA OpenAI gerara uma resposta baseada no prompt e no conteudo da mensagem</li>
          <li>Havera um delay humanizado antes de enviar a resposta</li>
        </ul>
      </div>
    </div>
  )
}
