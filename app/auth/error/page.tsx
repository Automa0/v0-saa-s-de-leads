import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { AlertCircle } from 'lucide-react'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error: string }>
}) {
  const params = await searchParams

  return (
    <div className="w-full max-w-sm">
      <Card>
        <CardHeader className="space-y-3 text-center">
          <div className="flex justify-center">
            <AlertCircle className="h-12 w-12 text-red-600" />
          </div>
          <CardTitle className="text-2xl">Oops! Algo deu errado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {params?.error ? (
            <p className="text-sm text-gray-600">
              Código de erro: <span className="font-mono">{params.error}</span>
            </p>
          ) : (
            <p className="text-sm text-gray-600">Ocorreu um erro não especificado.</p>
          )}
          <Button className="w-full bg-blue-600 hover:bg-blue-700" asChild>
            <Link href="/auth/login">Voltar para login</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

