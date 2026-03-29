import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { AiConfigClient } from '@/components/ai-config-client'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export default async function AiConfigPage() {
  const supabase = await createClient()
  
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  
  if (userError || !user) {
    redirect('/auth/login')
  }

  // Buscar configuracao do usuario atual da tabela ai_config
  const { data: configs } = await supabase
    .from('ai_config')
    .select('*')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(1)

  const config = configs?.[0] || null

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <Link href="/protected" className="inline-flex items-center text-sm text-slate-600 hover:text-slate-900 mb-4">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Voltar ao Dashboard
          </Link>
          <h1 className="text-3xl font-bold text-slate-900">Configuracoes de IA</h1>
          <p className="text-slate-600 mt-2">Personalize como a IA responde as mensagens do WhatsApp</p>
        </div>

        <AiConfigClient currentConfig={config} />
      </div>
    </div>
  )
}
