import { createClient } from '@/lib/supabase/server'
import { Button } from '@/components/ui/button'
import { ArrowRight, BarChart3, MessageCircle, Zap } from 'lucide-react'
import Link from 'next/link'
import { redirect } from 'next/navigation'

export const metadata = {
  title: 'LeadHub - Gerencie seus leads com WhatsApp',
  description: 'Busque empresas por tipo e cidade, e conecte-se via WhatsApp em segundos.',
}

export default async function HomePage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    redirect('/protected')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Navigation */}
      <nav className="border-b border-gray-200/50 bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-3 py-3 sm:px-6 sm:py-4 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white font-bold text-sm sm:text-base">
              LH
            </div>
            <span className="text-lg font-bold text-gray-900 sm:text-xl">LeadHub</span>
          </div>
          <div className="flex gap-2 sm:gap-3">
            <Button variant="outline" size="sm" asChild className="text-xs sm:text-sm">
              <Link href="/auth/login">Entrar</Link>
            </Button>
            <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-xs sm:text-sm" asChild>
              <Link href="/auth/sign-up">Cadastro</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-20 lg:px-8">
        <div className="text-center">
          <h1 className="text-balance bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-2xl font-bold text-transparent sm:text-4xl lg:text-5xl">
            Encontre Leads e Conecte via WhatsApp
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-balance text-sm text-gray-600 sm:mt-6 sm:text-base lg:text-lg">
            Busque empresas por tipo e localização. Armazene seus leads e conecte-se com potenciais clientes através do WhatsApp em segundos.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:mt-8 sm:flex-row sm:justify-center sm:gap-3">
            <Button size="lg" className="bg-blue-600 hover:bg-blue-700 text-sm sm:text-base" asChild>
              <Link href="/auth/sign-up">
                Começar Agora
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="text-sm sm:text-base" asChild>
              <Link href="/auth/login">Ver Demo</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-3 sm:gap-6">
          <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100">
              <BarChart3 className="h-6 w-6 text-blue-600" />
            </div>
            <h3 className="mt-3 font-semibold text-gray-900 sm:mt-4">Busca Inteligente</h3>
            <p className="mt-1 text-xs text-gray-600 sm:mt-2 sm:text-sm">
              Encontre empresas exatas por tipo de negócio e localização em segundos.
            </p>
          </div>

          <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100">
              <MessageCircle className="h-6 w-6 text-green-600" />
            </div>
            <h3 className="mt-3 font-semibold text-gray-900 sm:mt-4">WhatsApp Integrado</h3>
            <p className="mt-1 text-xs text-gray-600 sm:mt-2 sm:text-sm">
              Conecte-se com leads diretamente pelo WhatsApp com um único clique.
            </p>
          </div>

          <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100">
              <Zap className="h-6 w-6 text-purple-600" />
            </div>
            <h3 className="mt-3 font-semibold text-gray-900 sm:mt-4">Gerenciamento Rápido</h3>
            <p className="mt-1 text-xs text-gray-600 sm:mt-2 sm:text-sm">
              Organize seus leads em um só lugar e acompanhe suas interações.
            </p>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-8 text-center text-white sm:px-6 sm:py-12">
          <h2 className="text-2xl font-bold sm:text-3xl">Pronto para encontrar seus próximos clientes?</h2>
          <p className="mt-2 text-sm text-blue-100 sm:mt-3 sm:text-base">Cadastre-se agora e comece a buscar leads em minutos.</p>
          <Button
            size="lg"
            className="mt-4 bg-white text-blue-600 hover:bg-blue-50 text-sm sm:mt-6 sm:text-base"
            asChild
          >
            <Link href="/auth/sign-up">
              Criar Conta Gratuita
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white">
        <div className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-3 sm:flex-row sm:gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-blue-600 text-white text-xs font-bold">
                LH
              </div>
              <span className="text-sm font-semibold text-gray-900 sm:text-base">LeadHub</span>
            </div>
            <p className="text-xs text-gray-600 sm:text-sm">© 2024 LeadHub. Todos os direitos reservados.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
