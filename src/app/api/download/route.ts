import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { stat, readFile, readdir, unlink } from 'fs/promises'
import { join } from 'path'
import { createReadStream } from 'fs'
import * as archiver from 'archiver'
import { Readable } from 'stream'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(request: NextRequest) {
  try {
    const { clipIds, projectId } = await request.json()

    if (!clipIds || !Array.isArray(clipIds) || clipIds.length === 0) {
      return NextResponse.json({ error: 'Tidak ada klip yang dipilih untuk diunduh' }, { status: 400 })
    }

    // Get clips from database
    let clips = await db.clip.findMany({
      where: {
        id: { in: clipIds },
        status: 'ready',
        outputPath: { not: '' },
      },
    })

    // If no clips found by ID, try finding by project's ready clips
    if (clips.length === 0 && projectId) {
      clips = await db.clip.findMany({
        where: {
          projectId,
          status: 'ready',
          outputPath: { not: '' },
        },
      })
    }

    if (clips.length === 0) {
      return NextResponse.json({ error: 'Tidak ada klip siap untuk diunduh' }, { status: 404 })
    }

    // If only one clip, return the file directly
    if (clips.length === 1) {
      const clip = clips[0]
      const filePath = join(process.cwd(), 'outputs', clip.outputPath!)

      try {
        await stat(filePath)
      } catch {
        return NextResponse.json({ error: 'File klip tidak ditemukan di server' }, { status: 404 })
      }

      const fileBuffer = await readFile(filePath)
      const safeName = `${clip.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`

      return new NextResponse(fileBuffer, {
        headers: {
          'Content-Type': 'video/mp4',
          'Content-Disposition': `attachment; filename="${safeName}"`,
          'Content-Length': fileBuffer.length.toString(),
        },
      })
    }

    // Multiple clips - create ZIP archive using archiver
    try {
      const archive = archiver('zip', { zlib: { level: 5 } })
      const chunks: Buffer[] = []

      archive.on('data', (chunk: Buffer) => chunks.push(chunk))

      const archiveDone = new Promise<Buffer>((resolve, reject) => {
        archive.on('end', () => resolve(Buffer.concat(chunks)))
        archive.on('error', (err: Error) => reject(err))
      })

      // Add each clip to the archive
      for (const clip of clips) {
        if (!clip.outputPath) continue
        const filePath = join(process.cwd(), 'outputs', clip.outputPath)
        try {
          const fileStat = await stat(filePath)
          if (fileStat.size > 0) {
            const safeName = `${clip.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`
            const stream = createReadStream(filePath)
            archive.append(stream, { name: safeName })
          }
        } catch {
          console.warn('[DOWNLOAD] Skipping missing file:', clip.outputPath)
        }
      }

      archive.finalize()

      const zipBuffer = await archiveDone
      const zipName = `ClipCraft_Klip_${clips.length}_${Date.now()}.zip`

      return new NextResponse(zipBuffer, {
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${zipName}"`,
          'Content-Length': zipBuffer.length.toString(),
        },
      })
    } catch (zipError: any) {
      console.error('[DOWNLOAD] ZIP creation error:', zipError.message)

      // Fallback: return individual download URLs
      const downloadUrls = clips
        .filter(clip => clip.outputPath)
        .map(clip => ({
          id: clip.id,
          name: clip.name,
          url: `/api/serve?file=${clip.outputPath}&download=true`,
          fileName: `${clip.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`,
        }))

      return NextResponse.json({
        success: true,
        mode: 'individual',
        downloads: downloadUrls,
        message: 'Download ZIP gagal. Unduh satu per satu menggunakan tombol di setiap klip.',
      })
    }
  } catch (error: any) {
    console.error('[DOWNLOAD] Error:', error)
    return NextResponse.json({
      error: 'Gagal membuat file download: ' + (error instanceof Error ? error.message : 'Kesalahan tidak diketahui')
    }, { status: 500 })
  }
}
