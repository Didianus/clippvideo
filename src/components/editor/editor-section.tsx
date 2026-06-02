'use client'

import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Scissors, Sparkles, Subtitles, Download, Play, Pause, SkipBack, SkipForward,
  Plus, Trash2, Loader2, Settings2, X, Smartphone, Monitor, Square,
  RotateCcw, Volume2, VolumeX, Clock, Film, Wand2, CheckCircle, AlertCircle,
  ChevronLeft, Zap, CheckSquare, Archive
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useAppStore, VideoClip } from '@/store/app-store'

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '00:00.0'
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  const ms = Math.floor((seconds % 1) * 10)
  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms}`
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms}`
}

function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0d'
  if (seconds < 60) return `${Math.round(seconds)}d`
  const mins = Math.floor(seconds / 60)
  const secs = Math.round(seconds % 60)
  return secs > 0 ? `${mins}m ${secs}d` : `${mins}m`
}

const DURATION_PRESETS = [
  { label: '30 detik', value: 30 },
  { label: '1 menit', value: 60 },
  { label: '2 menit', value: 120 },
  { label: '3 menit', value: 180 },
  { label: '5 menit', value: 300 },
  { label: '10 menit', value: 600 },
]

export default function EditorSection() {
  const {
    currentProject, setCurrentProject, uploadedVideoUrl, setUploadedVideoUrl,
    clips, setClips, addClip, removeClip, updateClip,
    isProcessing, setIsProcessing, processingProgress, setProcessingProgress,
    processingMessage, setProcessingMessage,
    aiSuggestions, setAiSuggestions, isAiAnalyzing, setIsAiAnalyzing,
    outputFormat, setOutputFormat, addSubtitles, setAddSubtitles,
    setCurrentView
  } = useAppStore()

  const videoRef = useRef<HTMLVideoElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(currentProject?.duration || 0)
  const [isMuted, setIsMuted] = useState(false)
  const [newClipStart, setNewClipStart] = useState(0)
  const [newClipEnd, setNewClipEnd] = useState(60)
  const [newClipName, setNewClipName] = useState('')
  const [selectedDurationPreset, setSelectedDurationPreset] = useState(60)
  const [customDuration, setCustomDuration] = useState('')
  const [selectedClipIds, setSelectedClipIds] = useState<Set<string>>(new Set())
  const [showDownloadSection, setShowDownloadSection] = useState(false)
  const [isDownloadingZip, setIsDownloadingZip] = useState(false)

  // Set duration when project loads
  useEffect(() => {
    if (currentProject?.duration) {
      setDuration(currentProject.duration)
      setNewClipEnd(Math.min(60, currentProject.duration))
    }
  }, [currentProject])

  // Video event listeners
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const handleTimeUpdate = () => setCurrentTime(video.currentTime)
    const handleLoadedMetadata = () => {
      setDuration(video.duration)
    }
    const handlePlay = () => setIsPlaying(true)
    const handlePause = () => setIsPlaying(false)

    video.addEventListener('timeupdate', handleTimeUpdate)
    video.addEventListener('loadedmetadata', handleLoadedMetadata)
    video.addEventListener('play', handlePlay)
    video.addEventListener('pause', handlePause)

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate)
      video.removeEventListener('loadedmetadata', handleLoadedMetadata)
      video.removeEventListener('play', handlePlay)
      video.removeEventListener('pause', handlePause)
    }
  }, [uploadedVideoUrl])

  // Auto-mute video on load
  useEffect(() => {
    if (videoRef.current && isMuted) {
      videoRef.current.muted = true
    }
  }, [isMuted, uploadedVideoUrl])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) video.play()
    else video.pause()
  }

  const seekTo = (time: number) => {
    const video = videoRef.current
    if (!video) return
    video.currentTime = time
    setCurrentTime(time)
  }

  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const timeline = timelineRef.current
    if (!timeline || !duration) return
    const rect = timeline.getBoundingClientRect()
    const x = e.clientX - rect.left
    const percentage = x / rect.width
    seekTo(percentage * duration)
  }

  // ========== AUTO-CUT: Automatically split video into clips of chosen duration ==========
  const handleAutoCut = useCallback(() => {
    if (!currentProject || duration <= 0) return

    const clipDuration = selectedDurationPreset
    const generatedClips: VideoClip[] = []
    let start = 0
    let idx = 1

    while (start < duration) {
      const end = Math.min(start + clipDuration, duration)
      // Only create clip if it's at least 5 seconds
      if (end - start >= 5) {
        generatedClips.push({
          id: crypto.randomUUID(),
          projectId: currentProject.id,
          name: `Klip ${idx}`,
          startTime: Math.round(start * 10) / 10,
          endTime: Math.round(end * 10) / 10,
          duration: Math.round((end - start) * 10) / 10,
          format: outputFormat,
          hasSubtitle: addSubtitles,
          status: 'pending',
          aiSuggested: false,
        })
        idx++
      }
      start = end
    }

    // Add all clips at once
    setClips([...clips, ...generatedClips])

    // Select all new clips
    const newIds = new Set(selectedClipIds)
    generatedClips.forEach(c => newIds.add(c.id))
    setSelectedClipIds(newIds)
  }, [currentProject, duration, selectedDurationPreset, outputFormat, addSubtitles, clips, setClips, selectedClipIds])

  // ========== MANUAL CLIP ==========
  const handleAddManualClip = () => {
    if (!currentProject) return

    const clip: VideoClip = {
      id: crypto.randomUUID(),
      projectId: currentProject.id,
      name: newClipName || `Klip ${clips.length + 1}`,
      startTime: newClipStart,
      endTime: newClipEnd,
      duration: newClipEnd - newClipStart,
      format: outputFormat,
      hasSubtitle: addSubtitles,
      status: 'pending',
      aiSuggested: false,
    }

    addClip(clip)
    setSelectedClipIds(prev => new Set([...prev, clip.id]))
    setNewClipStart(newClipEnd)
    setNewClipEnd(Math.min(newClipEnd + selectedDurationPreset, duration))
    setNewClipName('')
  }

  // ========== AI DETECT ==========
  const handleAiDetect = async () => {
    if (!currentProject) return

    setIsAiAnalyzing(true)
    try {
      const response = await fetch('/api/clips/ai-detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: currentProject.id,
          duration: selectedDurationPreset,
        }),
      })

      const data = await response.json()
      if (data.success && data.suggestions) {
        setAiSuggestions(data.suggestions)
      }
    } catch (error) {
      console.error('AI detect error:', error)
    } finally {
      setIsAiAnalyzing(false)
    }
  }

  const handleAcceptAiSuggestion = (suggestion: any) => {
    const clip: VideoClip = {
      id: suggestion.id,
      projectId: currentProject!.id,
      name: suggestion.name,
      startTime: suggestion.startTime,
      endTime: suggestion.endTime,
      duration: suggestion.endTime - suggestion.startTime,
      format: outputFormat,
      hasSubtitle: addSubtitles,
      status: 'pending',
      aiSuggested: true,
      aiReason: suggestion.aiReason,
    }
    addClip(clip)
    setSelectedClipIds(prev => new Set([...prev, clip.id]))
    setAiSuggestions(aiSuggestions.filter((s) => s.id !== suggestion.id))
  }

  const handleAcceptAllAiSuggestions = () => {
    aiSuggestions.forEach(suggestion => {
      const clip: VideoClip = {
        id: suggestion.id,
        projectId: currentProject!.id,
        name: suggestion.name,
        startTime: suggestion.startTime,
        endTime: suggestion.endTime,
        duration: suggestion.endTime - suggestion.startTime,
        format: outputFormat,
        hasSubtitle: addSubtitles,
        status: 'pending',
        aiSuggested: true,
        aiReason: suggestion.aiReason,
      }
      addClip(clip)
      setSelectedClipIds(prev => new Set([...prev, clip.id]))
    })
    setAiSuggestions([])
  }

  // ========== PROCESS CLIPS ==========
  const handleProcessClips = async () => {
    if (!currentProject || clips.length === 0) return

    setIsProcessing(true)
    setProcessingProgress(0)
    setProcessingMessage('Memulai pemrosesan video...')

    // Include error clips for re-processing too
    const pendingClips = clips.filter((c) => c.status === 'pending' || c.status === 'error')
    const totalClips = pendingClips.length
    if (totalClips === 0) {
      setIsProcessing(false)
      return
    }

    let processed = 0
    let errorCount = 0

    for (const clip of pendingClips) {
      setProcessingMessage(`Memproses ${clip.name} (${processed + 1}/${totalClips})...`)

      try {
        const response = await fetch('/api/clips/process', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            projectId: currentProject.id,
            clips: [clip],
            format: outputFormat,
            addSubtitles,
          }),
        })

        let data: any
        try {
          data = await response.json()
        } catch {
          throw new Error('Server mengembalikan respons yang tidak valid')
        }

        if (!response.ok) {
          throw new Error(data.error || `Gagal memproses (HTTP ${response.status})`)
        }

        if (data.success && data.clips && data.clips[0]) {
          const result = data.clips[0]
          updateClip(clip.id, {
            status: result.status,
            outputPath: result.outputPath,
            hasSubtitle: result.hasSubtitle,
          })
          if (result.status === 'error') {
            errorCount++
          }
        } else {
          updateClip(clip.id, { status: 'error' })
          errorCount++
        }
      } catch (err: any) {
        console.error('Process clip error:', err)
        updateClip(clip.id, { status: 'error' })
        errorCount++
      }

      processed++
      setProcessingProgress((processed / totalClips) * 100)
    }

    const successCount = processed - errorCount
    if (errorCount > 0) {
      setProcessingMessage(`Selesai! ${successCount} klip berhasil, ${errorCount} klip gagal.`)
    } else {
      setProcessingMessage(`Selesai! ${processed} klip berhasil diproses.`)
    }
    setIsProcessing(false)
    setShowDownloadSection(true)
  }

  // ========== DOWNLOAD ==========
  const handleDownloadClip = (clip: VideoClip) => {
    if (!clip.outputPath) return
    const link = document.createElement('a')
    link.href = `/api/serve?file=${clip.outputPath}&download=true`
    link.download = `${clip.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleDownloadSelected = async () => {
    const readySelected = clips.filter(c => c.status === 'ready' && selectedClipIds.has(c.id) && c.outputPath)
    if (readySelected.length === 0) return

    // Download all selected clips individually with slight delay
    setIsDownloadingZip(true)
    try {
      readySelected.forEach((clip, idx) => {
        setTimeout(() => handleDownloadClip(clip), idx * 800)
      })
    } finally {
      setTimeout(() => setIsDownloadingZip(false), readySelected.length * 800 + 500)
    }
  }

  const handleDownloadAll = async () => {
    const readyClips = clips.filter(c => c.status === 'ready' && c.outputPath)
    if (readyClips.length === 0) return

    if (readyClips.length === 1) {
      handleDownloadClip(readyClips[0])
      return
    }

    // Download all clips individually with slight delay
    setIsDownloadingZip(true)
    try {
      readyClips.forEach((clip, idx) => {
        setTimeout(() => handleDownloadClip(clip), idx * 800)
      })
    } finally {
      setTimeout(() => setIsDownloadingZip(false), readyClips.length * 800 + 500)
    }
  }

  // ========== CLIP SELECTION ==========
  const toggleClipSelection = (id: string) => {
    setSelectedClipIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectAllClips = () => {
    setSelectedClipIds(new Set(clips.map(c => c.id)))
  }

  const deselectAllClips = () => {
    setSelectedClipIds(new Set())
  }

  const removeSelectedClips = () => {
    selectedClipIds.forEach(id => removeClip(id))
    setSelectedClipIds(new Set())
  }

  if (!currentProject) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Film className="w-16 h-16 mx-auto mb-4 text-muted-foreground/30" />
          <p className="text-muted-foreground mb-4">Tidak ada proyek yang dipilih</p>
          <Button onClick={() => setCurrentView('upload')}>Unggah Video</Button>
        </div>
      </div>
    )
  }

  const readyClips = clips.filter(c => c.status === 'ready')
  const pendingClips = clips.filter(c => c.status === 'pending')
  const errorClips = clips.filter(c => c.status === 'error')
  const selectedReadyCount = clips.filter(c => c.status === 'ready' && selectedClipIds.has(c.id)).length

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setCurrentView('landing')}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="font-semibold text-lg leading-tight">{currentProject.name}</h1>
              <p className="text-xs text-muted-foreground">
                {formatDuration(currentProject.duration)} &middot; {currentProject.width}x{currentProject.height}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {readyClips.length > 0 && (
              <Button variant="outline" size="sm" onClick={handleDownloadAll} disabled={isDownloadingZip}>
                {isDownloadingZip ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Archive className="w-4 h-4 mr-1" />}
                Unduh Semua ({readyClips.length})
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentView('upload')}
            >
              <RotateCcw className="w-4 h-4 mr-1" />
              Video Baru
            </Button>
            <Button
              size="sm"
              className="bg-gradient-to-r from-rose-500 to-violet-500 hover:from-rose-600 hover:to-violet-600"
              onClick={handleProcessClips}
              disabled={isProcessing || (pendingClips.length === 0 && errorClips.length === 0)}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  <Scissors className="w-4 h-4 mr-1" />
                  Proses {pendingClips.length + errorClips.length} Klip
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      {/* Processing Overlay */}
      <AnimatePresence>
        {isProcessing && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="sticky top-[57px] z-40 bg-rose-50 dark:bg-rose-950/30 border-b border-rose-200 dark:border-rose-900"
          >
            <div className="container mx-auto px-4 py-3">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-rose-500 animate-spin" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-rose-700 dark:text-rose-300">
                    {processingMessage}
                  </p>
                  <Progress value={processingProgress} className="h-2 mt-1" />
                </div>
                <span className="text-sm font-medium text-rose-600 dark:text-rose-400">
                  {Math.round(processingProgress)}%
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Editor Area */}
      <div className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Video Preview - Left 2/3 */}
          <div className="lg:col-span-2 space-y-4">
            {/* Video Player */}
            <Card className="overflow-hidden">
              <div className="relative bg-black aspect-video flex items-center justify-center">
                {uploadedVideoUrl ? (
                  <video
                    ref={videoRef}
                    src={uploadedVideoUrl}
                    className="w-full h-full object-contain"
                    onClick={togglePlay}
                    playsInline
                  />
                ) : (
                  <div className="text-white/50 flex flex-col items-center gap-2">
                    <Film className="w-16 h-16" />
                    <p>Video Preview</p>
                  </div>
                )}

                {/* Play/Pause Overlay */}
                <div
                  className="absolute inset-0 flex items-center justify-center cursor-pointer"
                  onClick={togglePlay}
                >
                  <AnimatePresence>
                    {!isPlaying && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.5 }}
                        className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center"
                      >
                        <Play className="w-8 h-8 text-white ml-1" />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Video Controls */}
              <div className="p-3 space-y-2">
                {/* Timeline */}
                <div
                  ref={timelineRef}
                  className="relative h-12 bg-muted/50 rounded-lg cursor-pointer overflow-hidden"
                  onClick={handleTimelineClick}
                >
                  {/* Time markers */}
                  {duration > 0 && Array.from({ length: Math.min(20, Math.floor(duration / 30)) }).map((_, i) => (
                    <div
                      key={i}
                      className="absolute top-0 h-full w-px bg-border/30"
                      style={{ left: `${((i + 1) * 30 / duration) * 100}%` }}
                    />
                  ))}

                  {/* Clip regions */}
                  {clips.map((clip) => (
                    <div
                      key={clip.id}
                      className={`absolute top-0 h-full border-l-2 border-r-2 flex items-center justify-center transition-opacity ${
                        selectedClipIds.has(clip.id) ? 'opacity-90' : 'opacity-60'
                      } ${
                        clip.status === 'ready'
                          ? 'bg-emerald-200/40 dark:bg-emerald-800/40 border-emerald-400 dark:border-emerald-500'
                          : clip.status === 'error'
                          ? 'bg-red-200/40 dark:bg-red-800/40 border-red-400 dark:border-red-500'
                          : 'bg-rose-200/40 dark:bg-rose-800/40 border-rose-400 dark:border-rose-500'
                      }`}
                      style={{
                        left: duration > 0 ? `${(clip.startTime / duration) * 100}%` : '0%',
                        width: duration > 0 ? `${((clip.endTime - clip.startTime) / duration) * 100}%` : '0%',
                      }}
                    >
                      <span className="text-[10px] font-medium text-rose-700 dark:text-rose-300 truncate px-1">
                        {clip.name}
                      </span>
                    </div>
                  ))}

                  {/* AI Suggestion regions */}
                  {aiSuggestions.map((suggestion) => (
                    <div
                      key={suggestion.id}
                      className="absolute top-0 h-full bg-violet-200/30 dark:bg-violet-800/30 border-l-2 border-r-2 border-dashed border-violet-400 dark:border-violet-500 flex items-center justify-center"
                      style={{
                        left: duration > 0 ? `${(suggestion.startTime / duration) * 100}%` : '0%',
                        width: duration > 0 ? `${((suggestion.endTime - suggestion.startTime) / duration) * 100}%` : '0%',
                      }}
                    >
                      <span className="text-[10px] text-violet-600 dark:text-violet-300 truncate px-1">
                        AI: {suggestion.name}
                      </span>
                    </div>
                  ))}

                  {/* Playhead */}
                  <div
                    className="absolute top-0 w-0.5 h-full bg-rose-500 z-10"
                    style={{ left: duration > 0 ? `${(currentTime / duration) * 100}%` : '0%' }}
                  >
                    <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-rose-500 rounded-full" />
                  </div>
                </div>

                {/* Time & Controls */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => seekTo(Math.max(0, currentTime - 10))}>
                      <SkipBack className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={togglePlay}>
                      {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => seekTo(Math.min(duration, currentTime + 10))}>
                      <SkipForward className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                      const video = videoRef.current
                      if (video) { video.muted = !isMuted; setIsMuted(!isMuted) }
                    }}>
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </Button>
                  </div>

                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="font-mono">{formatTime(currentTime)}</span>
                    <span>/</span>
                    <span className="font-mono">{formatTime(duration)}</span>
                  </div>
                </div>
              </div>
            </Card>

            {/* Clip List */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Scissors className="w-4 h-4 text-rose-500" />
                    Klip Video ({clips.length})
                    {pendingClips.length > 0 && (
                      <Badge variant="secondary" className="text-xs">{pendingClips.length} pending</Badge>
                    )}
                    {readyClips.length > 0 && (
                      <Badge className="text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">{readyClips.length} siap</Badge>
                    )}
                  </CardTitle>
                  <div className="flex items-center gap-1">
                    {clips.length > 0 && (
                      <>
                        <Button variant="ghost" size="sm" className="text-xs h-7" onClick={selectAllClips}>
                          Pilih Semua
                        </Button>
                        {selectedClipIds.size > 0 && (
                          <Button variant="ghost" size="sm" className="text-xs h-7 text-destructive" onClick={removeSelectedClips}>
                            <Trash2 className="w-3 h-3 mr-1" />
                            Hapus ({selectedClipIds.size})
                          </Button>
                        )}
                        <Button variant="ghost" size="sm" className="text-xs h-7" onClick={() => setClips([])}>
                          Hapus Semua
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {clips.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Scissors className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Belum ada klip. Gunakan Potong Otomatis, Manual, atau AI di panel kanan.</p>
                  </div>
                ) : (
                  <ScrollArea className="max-h-80">
                    <div className="space-y-1.5">
                      {clips.map((clip, index) => (
                        <motion.div
                          key={clip.id}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          className={`flex items-center gap-3 p-2.5 rounded-lg transition-colors group cursor-pointer ${
                            selectedClipIds.has(clip.id)
                              ? 'bg-rose-50 dark:bg-rose-950/20 ring-1 ring-rose-300 dark:ring-rose-700'
                              : 'bg-muted/50 hover:bg-muted'
                          }`}
                          onClick={() => toggleClipSelection(clip.id)}
                        >
                          {/* Checkbox */}
                          <div className={`w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${
                            selectedClipIds.has(clip.id)
                              ? 'bg-rose-500 border-rose-500 text-white'
                              : 'border-muted-foreground/30'
                          }`}>
                            {selectedClipIds.has(clip.id) && <CheckSquare className="w-3 h-3" />}
                          </div>

                          <div className="w-7 h-7 rounded-md bg-gradient-to-br from-rose-500 to-violet-500 flex items-center justify-center text-white text-xs font-bold shrink-0">
                            {index + 1}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium truncate">{clip.name}</p>
                              {clip.aiSuggested && (
                                <Badge variant="secondary" className="text-[10px] shrink-0 h-4 px-1.5">
                                  <Sparkles className="w-2.5 h-2.5 mr-0.5" />AI
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {formatTime(clip.startTime)} - {formatTime(clip.endTime)} &middot; {formatDuration(clip.duration)}
                            </p>
                          </div>

                          <div className="flex items-center gap-1">
                            <Badge
                              variant={
                                clip.status === 'ready'
                                  ? 'default'
                                  : clip.status === 'error'
                                  ? 'destructive'
                                  : 'secondary'
                              }
                              className="text-[10px] h-5"
                            >
                              {clip.status === 'ready' ? (
                                <><CheckCircle className="w-2.5 h-2.5 mr-0.5" /> Siap</>
                              ) : clip.status === 'error' ? (
                                <><AlertCircle className="w-2.5 h-2.5 mr-0.5" /> Gagal</>
                              ) : (
                                <><Clock className="w-2.5 h-2.5 mr-0.5" /> Pending</>
                              )}
                            </Badge>

                            {clip.status === 'error' && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7 text-amber-500 hover:text-amber-600"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        updateClip(clip.id, { status: 'pending' })
                                      }}
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Coba Proses Ulang</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}

                            {clip.status === 'ready' && clip.outputPath && (
                              <TooltipProvider>
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="h-7 w-7"
                                      onClick={(e) => { e.stopPropagation(); handleDownloadClip(clip) }}
                                    >
                                      <Download className="w-3 h-3" />
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Unduh Klip</TooltipContent>
                                </Tooltip>
                              </TooltipProvider>
                            )}

                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={(e) => { e.stopPropagation(); removeClip(clip.id) }}
                            >
                              <X className="w-3 h-3" />
                            </Button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </ScrollArea>
                )}

                {/* Download Actions for Ready Clips */}
                {readyClips.length > 0 && (
                  <div className="mt-4 pt-4 border-t">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        className="bg-gradient-to-r from-rose-500 to-violet-500 hover:from-rose-600 hover:to-violet-600"
                        onClick={handleDownloadAll}
                        disabled={isDownloadingZip}
                      >
                        {isDownloadingZip ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Archive className="w-4 h-4 mr-1" />}
                        Unduh Semua ({readyClips.length})
                      </Button>
                      {selectedReadyCount > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleDownloadSelected}
                          disabled={isDownloadingZip}
                        >
                          {isDownloadingZip ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Download className="w-4 h-4 mr-1" />}
                          Unduh Terpilih ({selectedReadyCount})
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Sidebar - Controls */}
          <div className="space-y-4">
            {/* Auto-Cut Section */}
            <Card className="border-2 border-emerald-200 dark:border-emerald-800">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-500" />
                  Potong Otomatis
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Otomatis potong video menjadi beberapa klip dengan durasi yang sama.
                </p>

                {/* Duration Presets */}
                <div>
                  <Label className="text-xs mb-2 block">Pilih Durasi per Klip</Label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {DURATION_PRESETS.map((preset) => (
                      <button
                        key={preset.value}
                        onClick={() => setSelectedDurationPreset(preset.value)}
                        className={`px-2 py-2 rounded-lg text-xs font-medium transition-all ${
                          selectedDurationPreset === preset.value
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300 ring-1 ring-emerald-400'
                            : 'bg-muted/50 hover:bg-muted text-muted-foreground'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom Duration */}
                <div>
                  <Label className="text-xs mb-1 block">Atau Durasi Custom (detik)</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder="Contoh: 45"
                      value={customDuration}
                      onChange={(e) => setCustomDuration(e.target.value)}
                      min={5}
                      max={600}
                      className="text-sm"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      disabled={!customDuration || Number(customDuration) < 5}
                      onClick={() => {
                        const val = Number(customDuration)
                        if (val >= 5) {
                          setSelectedDurationPreset(val)
                          setCustomDuration('')
                        }
                      }}
                    >
                      Set
                    </Button>
                  </div>
                </div>

                {/* Preview info */}
                {duration > 0 && selectedDurationPreset > 0 && (
                  <div className="bg-emerald-50 dark:bg-emerald-950/20 p-3 rounded-lg">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">Jumlah klip:</span>
                      <span className="font-medium text-emerald-700 dark:text-emerald-300">
                        {Math.ceil(duration / selectedDurationPreset)} klip
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs mt-1">
                      <span className="text-muted-foreground">Durasi per klip:</span>
                      <span className="font-medium text-emerald-700 dark:text-emerald-300">
                        {formatDuration(selectedDurationPreset)}
                      </span>
                    </div>
                  </div>
                )}

                <Button
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                  onClick={handleAutoCut}
                  disabled={duration <= 0}
                >
                  <Zap className="w-4 h-4 mr-1" />
                  Potong Otomatis ({Math.ceil(duration / selectedDurationPreset)} klip)
                </Button>
              </CardContent>
            </Card>

            {/* Manual Clip */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Plus className="w-4 h-4 text-rose-500" />
                  Tambah Klip Manual
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <Label className="text-xs">Nama Klip</Label>
                  <Input
                    placeholder={`Klip ${clips.length + 1}`}
                    value={newClipName}
                    onChange={(e) => setNewClipName(e.target.value)}
                    className="mt-1 text-sm"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Mulai (detik)</Label>
                    <Input
                      type="number"
                      value={newClipStart}
                      onChange={(e) => setNewClipStart(Math.max(0, Number(e.target.value)))}
                      min={0}
                      max={duration}
                      className="mt-1 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Akhir (detik)</Label>
                    <Input
                      type="number"
                      value={newClipEnd}
                      onChange={(e) => setNewClipEnd(Math.min(duration, Number(e.target.value)))}
                      min={newClipStart}
                      max={duration}
                      className="mt-1 text-sm"
                    />
                  </div>
                </div>

                {/* Quick seek buttons */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setNewClipStart(Math.floor(currentTime))}
                  >
                    <SkipBack className="w-3 h-3 mr-1" />
                    Set Mulai
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1 text-xs"
                    onClick={() => setNewClipEnd(Math.ceil(currentTime))}
                  >
                    <SkipForward className="w-3 h-3 mr-1" />
                    Set Akhir
                  </Button>
                </div>

                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>Durasi: {formatDuration(newClipEnd - newClipStart)}</span>
                </div>

                <Button
                  className="w-full bg-rose-600 hover:bg-rose-700"
                  onClick={handleAddManualClip}
                  disabled={newClipEnd <= newClipStart}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Tambah Klip
                </Button>
              </CardContent>
            </Card>

            {/* AI Detection */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-violet-500" />
                  Deteksi AI
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  AI menganalisis video dan merekomendasikan momen terbaik untuk klip pendek berdurasi {formatDuration(selectedDurationPreset)}.
                </p>

                <Button
                  className="w-full bg-violet-600 hover:bg-violet-700"
                  onClick={handleAiDetect}
                  disabled={isAiAnalyzing}
                >
                  {isAiAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                      Menganalisis...
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-4 h-4 mr-1" />
                      Analisis dengan AI
                    </>
                  )}
                </Button>

                {/* AI Suggestions */}
                {aiSuggestions.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-violet-600 dark:text-violet-400">
                        Rekomendasi AI ({aiSuggestions.length})
                      </p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-6"
                        onClick={handleAcceptAllAiSuggestions}
                      >
                        Terima Semua
                      </Button>
                    </div>
                    <ScrollArea className="max-h-48">
                      <div className="space-y-1.5">
                        {aiSuggestions.map((suggestion) => (
                          <div
                            key={suggestion.id}
                            className="p-2 rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-950/20"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">
                                  {suggestion.name}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {formatTime(suggestion.startTime)} - {formatTime(suggestion.endTime)} ({formatDuration(suggestion.endTime - suggestion.startTime)})
                                </p>
                                {suggestion.aiReason && (
                                  <p className="text-[10px] text-muted-foreground mt-1 line-clamp-2">
                                    {suggestion.aiReason}
                                  </p>
                                )}
                              </div>
                              <Button
                                size="sm"
                                variant="outline"
                                className="shrink-0 text-xs h-6 px-2"
                                onClick={() => handleAcceptAiSuggestion(suggestion)}
                              >
                                <Plus className="w-3 h-3" />
                              </Button>
                            </div>
                            {(suggestion as any).viralityScore && (
                              <div className="mt-1.5 flex items-center gap-1">
                                <span className="text-[10px] text-muted-foreground">Viral:</span>
                                <div className="flex gap-0.5">
                                  {Array.from({ length: 10 }).map((_, i) => (
                                    <div
                                      key={i}
                                      className={`w-1.5 h-1.5 rounded-full ${
                                        i < (suggestion as any).viralityScore
                                          ? 'bg-violet-500'
                                          : 'bg-muted'
                                      }`}
                                    />
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Output Settings */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Settings2 className="w-4 h-4 text-amber-500" />
                  Pengaturan Output
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Format Selection */}
                <div>
                  <Label className="text-xs mb-2 block">Format Video</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { value: 'vertical' as const, icon: Smartphone, label: '9:16', desc: 'Vertikal' },
                      { value: 'horizontal' as const, icon: Monitor, label: '16:9', desc: 'Horizontal' },
                      { value: 'square' as const, icon: Square, label: '1:1', desc: 'Square' },
                    ].map((fmt) => (
                      <button
                        key={fmt.value}
                        onClick={() => setOutputFormat(fmt.value)}
                        className={`flex flex-col items-center gap-1 p-2.5 rounded-lg border-2 transition-all ${
                          outputFormat === fmt.value
                            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/20'
                            : 'border-border hover:border-rose-300'
                        }`}
                      >
                        <fmt.icon
                          className={`w-5 h-5 ${
                            outputFormat === fmt.value ? 'text-rose-500' : 'text-muted-foreground'
                          }`}
                        />
                        <span className={`text-xs font-medium ${outputFormat === fmt.value ? 'text-rose-600' : ''}`}>
                          {fmt.label}
                        </span>
                        <span className="text-[10px] text-muted-foreground">{fmt.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Subtitle Toggle */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Subtitles className="w-4 h-4 text-muted-foreground" />
                    <Label className="text-sm">Subtitle Otomatis</Label>
                  </div>
                  <Switch
                    checked={addSubtitles}
                    onCheckedChange={setAddSubtitles}
                  />
                </div>

                <p className="text-[10px] text-muted-foreground">
                  Format {outputFormat === 'vertical' ? '9:16 vertikal' : outputFormat === 'horizontal' ? '16:9 horizontal' : '1:1 square'} akan diterapkan ke semua klip saat pemrosesan.
                </p>
              </CardContent>
            </Card>

            {/* Process Button */}
            <Button
              size="lg"
              className="w-full bg-gradient-to-r from-rose-500 to-violet-500 hover:from-rose-600 hover:to-violet-600 shadow-lg shadow-rose-500/25"
              onClick={handleProcessClips}
              disabled={isProcessing || pendingClips.length === 0}
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Memproses {pendingClips.length} Klip...
                </>
              ) : (
                <>
                  <Scissors className="w-5 h-5 mr-2" />
                  Proses {pendingClips.length} Klip
                </>
              )}
            </Button>

            {pendingClips.length === 0 && clips.length > 0 && readyClips.length > 0 && (
              <div className="text-center">
                <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium mb-2">
                  Semua klip sudah diproses!
                </p>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleDownloadAll}
                  disabled={isDownloadingZip}
                >
                  {isDownloadingZip ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Archive className="w-4 h-4 mr-2" />}
                  Unduh Semua Klip ({readyClips.length})
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
