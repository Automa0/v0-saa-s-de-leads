import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { AiConfigClient } from '@/components/ai-config-client'

export default async function AiConfigPage() {
  const supabase = await createClient()
  
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  
  if (userError || !user) {
    redirect('/auth/login')
  }

  // Buscar configuração atual do usuário
  const { data: config } = await supabase
    .from('ai_config')
    .select('*')
    .eq('user_id', user.id)
    .single()

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Configurações de IA</h1>
          <p className="text-slate-600 mt-2">Personalize como a IA responde às mensagens do WhatsApp</p>
        </div>

        <AiConfigClient currentConfig={config} userId={user.id} />
      </div>
    </div>
  )
}
