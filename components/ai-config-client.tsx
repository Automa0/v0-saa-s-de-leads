'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

interface AiConfig {
  id: string
  user_id: string
  prompt_personalizado: string
  delay_min: number
  delay_max: number
  tipo_ia: string
  contexto_url?: string
  palavras_proibidas?: string[]
  ativo: boolean
  created_at: string
  updated_at: string
}

interface AiConfigClientProps {
  currentConfig: AiConfig | null
}

export function AiConfigClient({ currentConfig }: AiConfigClientProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    prompt_personalizado: currentConfig?.prompt_personalizado || 'Voce e um especialista em vendas B2B. Responda de forma profissional e objetiva.',
    delay_min: Number(currentConfig?.delay_min) || 2,
    delay_max: Number(currentConfig?.delay_max) || 5,
    tipo_ia: currentConfig?.tipo_ia || 'openai',
    contexto_url: currentConfig?.contexto_url || '',
    palavras_proibidas: currentConfig?.palavras_proibidas || [],
    ativo: currentConfig?.ativo ?? true,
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
        {/* Status ativo/inativo */}
        <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200">
          <div>
            <span className="text-sm font-semibold text-slate-900">Status da IA</span>
            <p className="text-xs text-slate-500">Ative ou desative o atendimento automatico</p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={formData.ativo}
              onChange={(e) => setFormData({ ...formData, ativo: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            <span className="ml-3 text-sm font-medium text-slate-900">{formData.ativo ? 'Ativo' : 'Inativo'}</span>
          </label>
        </div>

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

        {/* Prompt Personalizado */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Prompt Personalizado (Instrucao principal para a IA)
          </label>
          <textarea
            value={formData.prompt_personalizado}
            onChange={(e) => setFormData({ ...formData, prompt_personalizado: e.target.value })}
            rows={6}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            placeholder="Ex: Voce e um especialista em vendas de software que responde rapidamente e profissionalmente..."
          />
          <p className="text-xs text-slate-500 mt-1">Este prompt sera enviado a IA para orientar como ela responde. Inclua regras, comportamentos e contexto.</p>
        </div>

        {/* URL de Contexto */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            URL de Contexto Externo (opcional)
          </label>
          <input
            type="url"
            value={formData.contexto_url}
            onChange={(e) => setFormData({ ...formData, contexto_url: e.target.value })}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="Ex: https://exemplo.com/contexto.txt"
          />
          <p className="text-xs text-slate-500 mt-1">URL para buscar contexto adicional (ex: FAQ, documentacao). Deixe em branco para desativar.</p>
        </div>

        {/* Comportamento Humanizado */}
        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-4">
          <h4 className="font-semibold text-sm text-slate-900">Comportamento Humanizado</h4>

          {/* Delay entre respostas */}
          <div>
            <h5 className="text-xs font-semibold text-slate-800 mb-3">Delay antes de responder (segundos)</h5>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Minimo
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={formData.delay_min}
                  onChange={(e) => setFormData({ ...formData, delay_min: parseInt(e.target.value) || 2 })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Maximo
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={formData.delay_max}
                  onChange={(e) => setFormData({ ...formData, delay_max: parseInt(e.target.value) || 5 })}
                  className="w-full px-2 py-1 border border-slate-300 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <p className="text-xs text-slate-600 mt-2">
              Cada mensagem tera um delay aleatorio entre {formData.delay_min} e {formData.delay_max} segundos
            </p>
          </div>
        </div>

        {/* Palavras Proibidas (Restricoes) */}
        <div>
          <label className="block text-sm font-semibold text-slate-900 mb-2">
            Palavras que a IA NÃO pode falar
          </label>
          <div className="mb-3">
            <textarea
              value={formData.palavras_proibidas.join('\n')}
              onChange={(e) => setFormData({ 
                ...formData, 
                palavras_proibidas: e.target.value.split('\n').filter(p => p.trim().length > 0)
              })}
              rows={4}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="Uma palavra por linha. Ex:&#10;concorrente&#10;contratos&#10;preco"
            />
            <p className="text-xs text-slate-500 mt-2">
              Digite uma palavra por linha. A IA evitara usar estas palavras nas respostas. Exemplo: 'concorrente', 'promocao', 'gratis'.
            </p>
          </div>
          
          {/* Preview de palavras adicionadas */}
          {formData.palavras_proibidas.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3">
              {formData.palavras_proibidas.map((palavra, idx) => (
                <div key={idx} className="inline-flex items-center gap-2 bg-red-100 border border-red-300 rounded-full px-3 py-1">
                  <span className="text-sm text-red-700 font-medium">{palavra}</span>
                  <button
                    type="button"
                    onClick={() => setFormData({
                      ...formData,
                      palavras_proibidas: formData.palavras_proibidas.filter((_, i) => i !== idx)
                    })}
                    className="text-red-600 hover:text-red-800 font-bold"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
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
          <li>Estas configuracoes sao salvas por usuario e aplicadas automaticamente</li>
          <li>A IA OpenAI gerara respostas baseadas no seu prompt personalizado</li>
          <li>O delay humanizado simula tempo de leitura e digitacao</li>
          <li>Desative a IA para pausar o atendimento automatico</li>
        </ul>
      </div>
    </div>
  )
}
