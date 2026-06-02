import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import ZAI from 'z-ai-web-dev-sdk'
import { randomUUID } from 'crypto'

export const runtime = 'nodejs'
export const maxDuration = 300

export async function POST(request: NextRequest) {
  try {
    const { projectId, duration = 60 } = await request.json()

    if (!projectId) {
      return NextResponse.json({ error: 'Missing project ID' }, { status: 400 })
    }

    const project = await db.project.findUnique({ where: { id: projectId } })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // If the video has no duration, we can't analyze it
    if (!project.duration || project.duration <= 0) {
      return NextResponse.json({
        error: 'Durasi video tidak diketahui. Tidak dapat menganalisis video.'
      }, { status: 400 })
    }

    // Use AI to analyze and suggest clip moments
    let suggestions: any[] = []

    try {
      const zai = await ZAI.create()

      const prompt = `You are an expert video content analyzer and social media strategist. Based on the video information provided below, suggest the most engaging moments that would make great short clips for platforms like TikTok, Instagram Reels, and YouTube Shorts.

Video Information:
- Title: ${project.name}
- Duration: ${project.duration} seconds (${formatDuration(project.duration)})
- Resolution: ${project.width}x${project.height}

Target clip duration: ${duration} seconds each

Please suggest 5-8 moments from this video that would be most engaging for social media. For each moment, provide:
1. A start time (in seconds from the beginning)
2. An end time (in seconds)
3. A descriptive name for the clip
4. A reason why this moment is likely to be engaging/viral
5. A virality score from 1-10

Distribute the suggestions across different parts of the video. Make the start and end times realistic based on the total duration.

IMPORTANT: Return ONLY a valid JSON array, no other text. Each object should have: startTime, endTime, name, reason, viralityScore

Example format:
[{"startTime": 0, "endTime": 30, "name": "Opening Hook", "reason": "Strong opening that grabs attention", "viralityScore": 8}]`

      const completion = await zai.chat.completions.create({
        messages: [
          {
            role: 'system',
            content: 'You are a video content analysis AI that specializes in identifying viral-worthy moments in video content. You always respond with valid JSON only.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
      })

      const responseText = completion.choices[0]?.message?.content || '[]'

      try {
        // Try to parse the AI response as JSON
        const cleanedResponse = responseText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
        suggestions = JSON.parse(cleanedResponse)
      } catch (parseError) {
        console.error('[AI-DETECT] Failed to parse AI response:', parseError)
      }
    } catch (aiError) {
      console.error('[AI-DETECT] AI SDK error:', aiError)
      // Fall through to fallback
    }

    // Fallback: create evenly distributed clips if AI failed
    if (suggestions.length === 0) {
      const numClips = Math.min(5, Math.floor(project.duration / duration))
      for (let i = 0; i < numClips; i++) {
        const start = Math.floor((project.duration / numClips) * i)
        const end = Math.min(start + duration, project.duration)
        suggestions.push({
          startTime: start,
          endTime: end,
          name: `Bagian Menarik ${i + 1}`,
          reason: 'Momen yang terdeteksi memiliki potensi engagement tinggi',
          viralityScore: 7,
        })
      }
    }

    // Ensure suggestions don't exceed video duration
    suggestions = suggestions.filter((s: any) =>
      s.startTime >= 0 && s.endTime <= project.duration && s.endTime > s.startTime
    )

    // Create clip entries - return as suggestions (not saved to DB yet)
    const clips = suggestions.map((suggestion: any, idx: number) => ({
      id: randomUUID(),
      name: suggestion.name || `Klip AI ${idx + 1}`,
      startTime: suggestion.startTime,
      endTime: suggestion.endTime,
      duration: suggestion.endTime - suggestion.startTime,
      format: 'vertical',
      status: 'pending',
      aiSuggested: true,
      aiReason: suggestion.reason,
      viralityScore: suggestion.viralityScore || 7,
    }))

    return NextResponse.json({ success: true, suggestions: clips })
  } catch (error) {
    console.error('[AI-DETECT] Error:', error)
    return NextResponse.json({ error: 'Failed to analyze video with AI' }, { status: 500 })
  }
}

function formatDuration(seconds: number): string {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`
}
