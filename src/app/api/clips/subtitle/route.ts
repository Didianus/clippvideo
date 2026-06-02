import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { exec } from 'child_process'
import { promisify } from 'util'
import { join } from 'path'
import { mkdir, readFile, writeFile, unlink } from 'fs/promises'
import { randomUUID } from 'crypto'

const execAsync = promisify(exec)

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(request: NextRequest) {
  try {
    const { clipId, projectId, startTime, endTime } = await request.json()

    if (!projectId) {
      return NextResponse.json({ error: 'Missing project ID' }, { status: 400 })
    }

    const project = await db.project.findUnique({ where: { id: projectId } })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    const inputPath = join(process.cwd(), 'uploads', project.filePath)
    const outputsDir = join(process.cwd(), 'outputs')
    await mkdir(outputsDir, { recursive: true })

    const clipStart = startTime || 0
    const clipDuration = Math.max(1, (endTime || project.duration) - clipStart)

    // Check if whisper is available
    let whisperAvailable = false
    try {
      await execAsync('which whisper', { timeout: 5000 })
      whisperAvailable = true
    } catch {
      console.log('[SUBTITLE] Whisper not available, will generate placeholder subtitles')
    }

    let subtitleGenerated = false
    let srtContent = ''

    if (whisperAvailable) {
      // Extract audio segment for subtitle generation
      const subId = randomUUID()
      const audioPath = join(outputsDir, `${subId}_audio.wav`)

      try {
        await execAsync(
          `ffmpeg -y -i "${inputPath}" -ss ${clipStart} -t ${clipDuration} -vn -acodec pcm_s16le -ar 16000 -ac 1 "${audioPath}"`,
          { timeout: 120000 }
        )

        // Generate subtitles with whisper
        try {
          await execAsync(
            `whisper "${audioPath}" --model tiny --language auto --output_format srt --output_dir "${outputsDir}" 2>&1`,
            { timeout: 300000 }
          )

          // Read the generated SRT
          try {
            const possibleSrtPath = audioPath.replace('_audio.wav', '.srt')
            srtContent = await readFile(possibleSrtPath, 'utf-8')
            subtitleGenerated = true
          } catch {
            // Try finding the SRT file differently
            const { readdir } = await import('fs/promises')
            const files = await readdir(outputsDir)
            const srtFile = files.find(f => f.endsWith('.srt') && f.includes(subId.replace(/-/g, '_')))
            if (srtFile) {
              srtContent = await readFile(join(outputsDir, srtFile), 'utf-8')
              subtitleGenerated = true
            }
          }
        } catch (whisperErr) {
          console.error('[SUBTITLE] Whisper error:', whisperErr)
        } finally {
          // Clean up temp audio file
          try { await unlink(audioPath) } catch {}
        }
      } catch (audioErr) {
        console.error('[SUBTITLE] Audio extraction error:', audioErr)
      }
    }

    // If whisper is not available or failed, generate time-based placeholder SRT
    if (!subtitleGenerated) {
      // Generate a simple SRT with timed segments
      const segmentDuration = Math.min(5, clipDuration) // 5-second segments
      const segments = Math.ceil(clipDuration / segmentDuration)
      let srtLines = []

      for (let i = 0; i < segments; i++) {
        const segStart = clipStart + i * segmentDuration
        const segEnd = Math.min(clipStart + (i + 1) * segmentDuration, clipStart + clipDuration)
        const startFormatted = formatSrtTime(segStart)
        const endFormatted = formatSrtTime(segEnd)

        srtLines.push(`${i + 1}`)
        srtLines.push(`${startFormatted} --> ${endFormatted}`)
        srtLines.push(`[Subtitle ${i + 1}]`)
        srtLines.push('')
      }

      srtContent = srtLines.join('\n')
    }

    // If a clip ID was provided, burn subtitles into the video
    if (clipId) {
      const clip = await db.clip.findUnique({ where: { id: clipId } })
      if (clip && clip.outputPath) {
        const clipPath = join(outputsDir, clip.outputPath)
        const subId = randomUUID()
        const srtFileForBurn = join(outputsDir, `${subId}.srt`)
        const burnedOutput = join(outputsDir, `${randomUUID()}_subtitled.mp4`)

        try {
          // Write SRT file
          await writeFile(srtFileForBurn, srtContent)

          // Burn subtitles - escape special chars in path for ffmpeg
          const escapedSrtPath = srtFileForBurn.replace(/'/g, "\\'").replace(/:/g, "\\:")

          await execAsync(
            `ffmpeg -y -i "${clipPath}" -vf "subtitles='${escapedSrtPath}':force_style='FontSize=24,PrimaryColour=&HFFFFFF,OutlineColour=&H000000,Outline=2'" -c:v libx264 -preset fast -crf 23 -c:a copy "${burnedOutput}"`,
            { timeout: 300000 }
          )

          // Update clip - use just the filename
          const burnedFileName = burnedOutput.split('/').pop()
          await db.clip.update({
            where: { id: clipId },
            data: {
              hasSubtitle: true,
              subtitlePath: srtFileForBurn.split('/').pop(),
              outputPath: burnedFileName,
            },
          })

          console.log('[SUBTITLE] Subtitles burned into clip:', clipId)
        } catch (burnError) {
          console.error('[SUBTITLE] Subtitle burning error:', burnError)
          // Clean up
          try { await unlink(srtFileForBurn) } catch {}
          try { await unlink(burnedOutput) } catch {}
        }
      }
    }

    return NextResponse.json({
      success: true,
      subtitleGenerated,
      srtContent,
    })
  } catch (error) {
    console.error('[SUBTITLE] Error:', error)
    return NextResponse.json({ error: 'Failed to generate subtitles' }, { status: 500 })
  }
}

function formatSrtTime(seconds: number): string {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 1000)
  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`
}
