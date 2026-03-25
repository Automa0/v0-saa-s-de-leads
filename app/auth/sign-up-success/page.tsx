import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import { CheckCircle } from 'lucide-react'

export default function Page() {
  return (
    <div className="w-full max-w-sm">
      <Card>
        <CardHeader className="space-y-3 text-center">
          <div className="flex justify-center">
            <CheckCircle className="h-12 w-12 text-green-600" />
          </div>
          <div>
            <CardTitle className="text-2xl">Quase lá!</CardTitle>
            <CardDescription>
              Verifique seu email para confirmar sua conta
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-gray-600">
            Enviamos um link de confirmação para seu email. Clique no link para
            ativar sua conta e começar a usar o LeadHub.
          </p>
          <Button className="w-full bg-blue-600 hover:bg-blue-700" asChild>
            <Link href="/auth/login">Voltar para login</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}

