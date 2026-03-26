'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

interface AiConfig {
  id: string
  user_id: string
  ai_model: string
  system_prompt: string
  forbidden_words: string[]
  humanized_delay: boolean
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
    ai_model: currentConfig?.ai_model || 'openai',
    system_prompt: currentConfig?.system_prompt || 'Você é um especialista em vendas B2B.',
    forbidden_words: currentConfig?.forbidden_words?.join(', ') || '',
    humanized_delay: currentConfig?.humanized_delay ?? true,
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
          forbidden_words: formData.forbidden_words
            .split(',')
            .map(w => w.trim())
            .filter(w => w.length > 0),
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Erro ao salvar configurações')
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

      {/* Card de configuração */}
      <div className="bg-white rounded-lg border border-slate-200 p-6 shadow-sm space-y-6">
        {/* Modelo de IA */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Modelo de IA
          </label>
          <select
            value={formData.ai_model}
            onChange={(e) => setFormData({ ...formData, ai_model: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="openai">OpenAI (GPT-4o Mini)</option>
            <option value="claude">Claude (Anthropic)</option>
            <option value="groq">Groq</option>
          </select>
          <p className="text-xs text-slate-500 mt-1">Selecione qual modelo de IA será usado para gerar respostas</p>
        </div>

        {/* Prompt do Sistema */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Instrução para a IA
          </label>
          <textarea
            value={formData.system_prompt}
            onChange={(e) => setFormData({ ...formData, system_prompt: e.target.value })}
            rows={4}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: Você é um especialista em vendas de software que responde rapidamente e profissionalmente..."
          />
          <p className="text-xs text-slate-500 mt-1">Este prompt será enviado à IA para orientar como ela responde</p>
        </div>

        {/* Palavras Proibidas */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Palavras Proibidas
          </label>
          <textarea
            value={formData.forbidden_words}
            onChange={(e) => setFormData({ ...formData, forbidden_words: e.target.value })}
            rows={2}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: spam, proibido, não responder"
          />
          <p className="text-xs text-slate-500 mt-1">Separe as palavras por vírgula. A resposta será recusada se contiver estas palavras</p>
        </div>

        {/* Comportamento Humanizado */}
        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="humanized_delay"
              checked={formData.humanized_delay}
              onChange={(e) => setFormData({ ...formData, humanized_delay: e.target.checked })}
              className="w-4 h-4 rounded cursor-pointer"
            />
            <label htmlFor="humanized_delay" className="text-sm font-semibold text-slate-900 cursor-pointer">
              Ativar Delay Humanizado
            </label>
          </div>

          {formData.humanized_delay && (
            <div className="grid grid-cols-2 gap-4 pl-7">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Delay Mínimo (seg)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={formData.delay_min}
                  onChange={(e) => setFormData({ ...formData, delay_min: parseInt(e.target.value) })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Delay Máximo (seg)
                </label>
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={formData.delay_max}
                  onChange={(e) => setFormData({ ...formData, delay_max: parseInt(e.target.value) })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}

          <p className="text-xs text-slate-600">
            {formData.humanized_delay
              ? `Aguardará entre ${formData.delay_min} e ${formData.delay_max} segundos antes de responder, simulando comportamento humano`
              : 'Responderá imediatamente (não recomendado)'}
          </p>
        </div>

        {/* Botão Salvar */}
        <div className="pt-4 border-t border-slate-200">
          <Button
            onClick={handleSave}
            disabled={isLoading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white"
            size="lg"
          >
            {isLoading ? 'Salvando...' : 'Salvar Configurações'}
          </Button>
        </div>
      </div>

      {/* Card de informações */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <h3 className="font-semibold text-blue-900 text-sm mb-2">Como funciona</h3>
        <ul className="text-xs text-blue-800 space-y-1">
          <li>• Estas configurações serão usadas quando uma mensagem chegar no webhook</li>
          <li>• A IA gerará uma resposta baseada no prompt e no conteúdo da mensagem</li>
          <li>• A resposta será validada contra as palavras proibidas antes de enviar</li>
          <li>• Se ativado, haverá um delay humanizado antes de enviar a resposta</li>
        </ul>
      </div>
    </div>
  )
}
