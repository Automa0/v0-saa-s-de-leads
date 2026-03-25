'use client'

import { SearchCompanies } from '@/components/search-companies'
import { useRouter } from 'next/navigation'

export function SearchCompaniesClient({ userEmail }: { userEmail: string }) {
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
