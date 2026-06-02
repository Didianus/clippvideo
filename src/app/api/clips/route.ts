import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { exec } from 'child_process'
import { promisify } from 'util'
import { join } from 'path'
import { mkdir } from 'fs/promises'
import { randomUUID } from 'crypto'

const execAsync = promisify(exec)

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(request: NextRequest) {
  try {
    const { clipId, format } = await request.json()

    if (!clipId) {
      return NextResponse.json({ error: 'Missing clip ID' }, { status: 400 })
    }

    const clip = await db.clip.findUnique({ where: { id: clipId }, include: { project: true } })
    if (!clip) {
      return NextResponse.json({ error: 'Clip not found' }, { status: 404 })
    }

    if (!clip.outputPath) {
      return NextResponse.json({ error: 'Clip has no output file' }, { status: 400 })
    }

    const inputClipPath = join(process.cwd(), 'outputs', clip.outputPath)
    const outputsDir = join(process.cwd(), 'outputs')
    await mkdir(outputsDir, { recursive: true })

    const newId = randomUUID()
    const outputFileName = `${newId}_converted.mp4`
    const outputPath = join(outputsDir, outputFileName)

    let vfFilter = ''
    if (format === 'vertical') {
      vfFilter = `-vf "scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black"`
    } else if (format === 'square') {
      vfFilter = `-vf "scale=1080:1080:force_original_aspect_ratio=decrease,pad=1080:1080:(ow-iw)/2:(oh-ih)/2:black"`
    } else {
      vfFilter = `-vf "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2:black"`
    }

    await execAsync(
      `ffmpeg -y -i "${inputClipPath}" ${vfFilter} -c:v libx264 -preset fast -crf 23 -c:a aac -b:a 128k -movflags +faststart "${outputPath}"`
    )

    // Update clip
    await db.clip.update({
      where: { id: clipId },
      data: {
        outputPath: outputFileName,
        format: format || 'vertical',
      },
    })

    return NextResponse.json({ success: true, outputPath: outputFileName })
  } catch (error) {
    console.error('Convert format error:', error)
    return NextResponse.json({ error: 'Failed to convert format' }, { status: 500 })
  }
}
