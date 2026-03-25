import { createClient } from '@/lib/supabase/server'
import { LeadsTable } from '@/components/leads-table'
import { Button } from '@/components/ui/button'
import { LogOut } from 'lucide-react'
import { redirect } from 'next/navigation'

export const metadata = {
  title: 'LeadHub - Dashboard',
  description: 'Gerencie seus leads com WhatsApp',
}

interface Lead {
  id: string
  nome_empresa: string
  telefone: string
  cidade: string
  termo_busca: string
  created_at: string
}

export default async function DashboardPage() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: leads } = await supabase
    .from('leads')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  const signOut = async () => {
    'use server'
    const supabase = await createClient()
    await supabase.auth.signOut()
    redirect('/auth/login')
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white font-bold">
              LH
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900 sm:text-2xl">LeadHub</h1>
              <p className="hidden text-xs text-gray-600 sm:block">Gerencie seus leads com facilidade</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:gap-4">
            <span className="truncate text-xs text-gray-600 sm:text-sm">{user.email}</span>
            <form action={signOut}>
              <Button variant="outline" size="sm" className="text-xs sm:text-sm">
                <LogOut className="mr-1 h-3 w-3 sm:mr-2 sm:h-4 sm:w-4" />
                <span className="hidden sm:inline">Sair</span>
                <span className="sm:hidden">Sair</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8 lg:px-8">
        {/* Search Section */}
        <div className="mb-6 space-y-3 rounded-lg bg-white p-4 shadow-md sm:mb-8 sm:p-6 sm:space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 sm:text-xl">Buscar Empresas</h2>
          <SearchCompaniesClient userEmail={user.email || ''} />
        </div>

        {/* Leads Section */}
        <div className="space-y-3 sm:space-y-4">
          <h2 className="text-lg font-semibold text-gray-900 sm:text-xl">Meus Leads</h2>
          <LeadsTable leads={leads || []} />
        </div>
      </main>
    </div>
  )
}

// Client component for search
import { SearchCompanies } from '@/components/search-companies'
import { useRouter } from 'next/navigation'

function SearchCompaniesClient({ userEmail }: { userEmail: string }) {
  const router = useRouter()

  const handleSearch = async (type: string, city: string) => {
    const response = await fetch('/api/search-leads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type, city }),
    })

    if (response.ok) {
      router.refresh()
    }
  }

  return <SearchCompanies onSearch={handleSearch} />
}
