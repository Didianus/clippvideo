import { NextRequest, NextResponse } from 'next/server'
import { join } from 'path'
import { stat, readFile, open } from 'fs/promises'
import { createReadStream } from 'fs'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const file = searchParams.get('file')
    const type = searchParams.get('type') || 'output' // 'output' or 'upload'

    if (!file) {
      return NextResponse.json({ error: 'No file specified' }, { status: 400 })
    }

    // Prevent directory traversal
    const safeName = file.replace(/\.\./g, '').replace(/\//g, '').replace(/\\/g, '')

    const dir = type === 'upload' ? 'uploads' : 'outputs'
    const filePath = join(process.cwd(), dir, safeName)

    let fileStat
    try {
      fileStat = await stat(filePath)
    } catch {
      console.error('[SERVE] File not found:', filePath)
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    // Determine content type
    let contentType = 'video/mp4'
    if (safeName.endsWith('.webm')) contentType = 'video/webm'
    else if (safeName.endsWith('.mov')) contentType = 'video/quicktime'
    else if (safeName.endsWith('.avi')) contentType = 'video/x-msvideo'
    else if (safeName.endsWith('.mkv')) contentType = 'video/x-matroska'
    else if (safeName.endsWith('.jpg') || safeName.endsWith('.jpeg')) contentType = 'image/jpeg'
    else if (safeName.endsWith('.png')) contentType = 'image/png'
    else if (safeName.endsWith('.srt')) contentType = 'text/plain'

    const isDownload = searchParams.get('download') === 'true'

    // For non-video files and small files, read entirely
    if (!contentType.startsWith('video/') || fileStat.size < 5 * 1024 * 1024) {
      try {
        const fileBuffer = await readFile(filePath)

        return new NextResponse(fileBuffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Length': fileBuffer.length.toString(),
            'Cache-Control': contentType.startsWith('video/') ? 'no-cache' : 'public, max-age=3600',
            'Accept-Ranges': 'bytes',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
            ...(isDownload ? {
              'Content-Disposition': `attachment; filename="${safeName}"`,
            } : {}),
          },
        })
      } catch (readErr: any) {
        console.error('[SERVE] Read error:', readErr.message)
        return NextResponse.json({ error: 'Failed to read file' }, { status: 500 })
      }
    }

    // For large video files, support Range requests for streaming
    const range = request.headers.get('range')

    if (range) {
      // Parse Range header
      const parts = range.replace(/bytes=/, '').split('-')
      const start = parseInt(parts[0], 10) || 0
      const end = parts[1] ? parseInt(parts[1], 10) : Math.min(start + 10 * 1024 * 1024 - 1, fileStat.size - 1)

      // Validate range
      if (start >= fileStat.size || end >= fileStat.size || start > end) {
        return new NextResponse(null, {
          status: 416,
          headers: {
            'Content-Range': `bytes */${fileStat.size}`,
          },
        })
      }

      const chunkSize = end - start + 1

      // Read only the requested chunk
      let buffer: Buffer
      try {
        const fileHandle = await open(filePath, 'r')
        buffer = Buffer.alloc(chunkSize)
        await fileHandle.read(buffer, 0, chunkSize, start)
        await fileHandle.close()
      } catch (readErr: any) {
        console.error('[SERVE] Chunk read error:', readErr.message)
        return NextResponse.json({ error: 'Failed to read file chunk' }, { status: 500 })
      }

      return new NextResponse(buffer, {
        status: 206,
        headers: {
          'Content-Range': `bytes ${start}-${end}/${fileStat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize.toString(),
          'Content-Type': contentType,
          'Cache-Control': 'no-cache',
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
        },
      })
    }

    // No range request - return the entire file for download or first chunk for streaming
    if (isDownload) {
      // For download, return entire file
      try {
        const fileBuffer = await readFile(filePath)
        return new NextResponse(fileBuffer, {
          status: 200,
          headers: {
            'Content-Type': contentType,
            'Content-Length': fileBuffer.length.toString(),
            'Cache-Control': 'no-cache',
            'Accept-Ranges': 'bytes',
            'Content-Disposition': `attachment; filename="${safeName}"`,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
          },
        })
      } catch (readErr: any) {
        console.error('[SERVE] Full read error:', readErr.message)
        return NextResponse.json({ error: 'Failed to read file' }, { status: 500 })
      }
    }

    // For streaming without range, return first 10MB chunk with proper headers
    // The browser will then make range requests for the rest
    const initialChunkSize = Math.min(10 * 1024 * 1024, fileStat.size)
    let initialBuffer: Buffer
    try {
      const fileHandle = await open(filePath, 'r')
      initialBuffer = Buffer.alloc(initialChunkSize)
      await fileHandle.read(initialBuffer, 0, initialChunkSize, 0)
      await fileHandle.close()
    } catch (readErr: any) {
      console.error('[SERVE] Initial chunk read error:', readErr.message)
      return NextResponse.json({ error: 'Failed to read file' }, { status: 500 })
    }

    return new NextResponse(initialBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': initialChunkSize.toString(),
        'Cache-Control': 'no-cache',
        'Accept-Ranges': 'bytes',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
      },
    })
  } catch (error) {
    console.error('[SERVE] Error:', error)
    return NextResponse.json({ error: 'Failed to serve file' }, { status: 500 })
  }
}
