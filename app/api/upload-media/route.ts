import { put } from '@vercel/blob'
import { type NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File

    if (!file) {
      return NextResponse.json({ error: 'Nenhum arquivo fornecido' }, { status: 400 })
    }

    // Validar tipo de arquivo
    const allowedTypes = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'video/mp4', 'video/webm', 'video/quicktime',
      'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/webm'
    ]

    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json({ 
        error: 'Tipo de arquivo não suportado. Use: imagens (jpg, png, gif, webp), vídeos (mp4, webm) ou áudios (mp3, wav, ogg)' 
      }, { status: 400 })
    }

    // Limite de tamanho: 50MB
    const maxSize = 50 * 1024 * 1024
    if (file.size > maxSize) {
      return NextResponse.json({ error: 'Arquivo muito grande. Máximo: 50MB' }, { status: 400 })
    }

    // Upload para Vercel Blob (privado - precisa criar rota de acesso)
    const blob = await put(`dispatch-media/${Date.now()}-${file.name}`, file, {
      access: 'private',
    })

    console.log('[v0] Mídia uploaded:', blob.pathname)

    // Construir URL absoluta baseada no host da requisição
    const host = request.headers.get('host') || 'localhost:3000'
    const protocol = host.includes('localhost') ? 'http' : 'https'
    const baseUrl = `${protocol}://${host}`
    const publicUrl = `${baseUrl}/api/media-file?pathname=${encodeURIComponent(blob.pathname)}`

    console.log('[v0] Mídia URL pública:', publicUrl)

    return NextResponse.json({ 
      url: publicUrl,
      pathname: blob.pathname,
      contentType: file.type,
      size: file.size,
    })
  } catch (error) {
    console.error('Upload error:', error)
    return NextResponse.json({ error: 'Falha no upload' }, { status: 500 })
  }
}
