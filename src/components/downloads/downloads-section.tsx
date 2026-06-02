'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Download, CheckCircle, AlertCircle, Film, Smartphone, Monitor, Square,
  Subtitles, Sparkles, Clock, ChevronLeft, Trash2, RotateCcw, FileVideo,
  Play, CheckSquare, Square as SquareIcon, Loader2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { useAppStore, VideoClip } from '@/store/app-store'

function formatTime(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '00:00'
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

function formatDuration(seconds: number): string {
  if (!seconds || isNaN(seconds)) return '0d'
  if (seconds < 60) return `${Math.round(seconds)}d`
  const mins = Math.floor(seconds / 60)
  const secs = Math.round(seconds % 60)
  return secs > 0 ? `${mins}m ${secs}d` : `${mins}m`
}

export default function DownloadsSection() {
  const { clips, currentProject, setCurrentView, setClips, setCurrentProject, setUploadedVideoUrl } = useAppStore()
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [downloadingIds, setDownloadingIds] = useState<Set<string>>(new Set())

  const readyClips = clips.filter((c) => c.status === 'ready')
  const pendingClips = clips.filter((c) => c.status === 'pending')
  const errorClips = clips.filter((c) => c.status === 'error')

  const handleDownloadClip = async (clip: VideoClip) => {
    if (!clip.outputPath) return
    setDownloadingIds(prev => new Set([...prev, clip.id]))

    try {
      const link = document.createElement('a')
      link.href = `/api/serve?file=${clip.outputPath}&download=true`
      link.download = `${clip.name}.mp4`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    } finally {
      setTimeout(() => {
        setDownloadingIds(prev => {
          const next = new Set(prev)
          next.delete(clip.id)
          return next
        })
      }, 1500)
    }
  }

  const handleDownloadAll = () => {
    readyClips.forEach((clip, idx) => {
      if (clip.outputPath) {
        setTimeout(() => {
          const link = document.createElement('a')
          link.href = `/api/serve?file=${clip.outputPath}&download=true`
          link.download = `${clip.name}.mp4`
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
        }, idx * 500)
      }
    })
  }

  const handleDownloadSelected = () => {
    const selected = readyClips.filter(c => selectedIds.has(c.id))
    selected.forEach((clip, idx) => {
      if (clip.outputPath) {
        setTimeout(() => {
          const link = document.createElement('a')
          link.href = `/api/serve?file=${clip.outputPath}&download=true`
          link.download = `${clip.name}.mp4`
          document.body.appendChild(link)
          link.click()
          document.body.removeChild(link)
        }, idx * 500)
      }
    })
  }

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const selectAll = () => setSelectedIds(new Set(readyClips.map(c => c.id)))
  const deselectAll = () => setSelectedIds(new Set())

  const handleNewProject = () => {
    setClips([])
    setCurrentProject(null)
    setUploadedVideoUrl(null)
    setCurrentView('upload')
  }

  const selectedReadyCount = readyClips.filter(c => selectedIds.has(c.id)).length

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border-b">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setCurrentView('editor')}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="font-semibold text-lg leading-tight">Klip Siap Unduh</h1>
              <p className="text-xs text-muted-foreground">
                {readyClips.length} klip siap &middot; {currentProject?.name || 'Proyek'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {readyClips.length > 0 && (
              <Button size="sm" className="bg-gradient-to-r from-rose-500 to-violet-500" onClick={handleDownloadAll}>
                <Download className="w-4 h-4 mr-1" />
                Unduh Semua ({readyClips.length})
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={handleNewProject}>
              <FileVideo className="w-4 h-4 mr-1" />
              Proyek Baru
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <Card>
            <CardContent className="p-4 text-center">
              <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="text-2xl font-bold">{readyClips.length}</p>
              <p className="text-xs text-muted-foreground">Siap Unduh</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <Clock className="w-8 h-8 text-amber-500 mx-auto mb-2" />
              <p className="text-2xl font-bold">{pendingClips.length}</p>
              <p className="text-xs text-muted-foreground">Pending</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 text-center">
              <AlertCircle className="w-8 h-8 text-destructive mx-auto mb-2" />
              <p className="text-2xl font-bold">{errorClips.length}</p>
              <p className="text-xs text-muted-foreground">Error</p>
            </CardContent>
          </Card>
        </div>

        {/* Ready Clips */}
        {readyClips.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-emerald-500" />
                Klip Siap Unduh
              </h2>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={selectAll}>
                  Pilih Semua
                </Button>
                <Button variant="ghost" size="sm" className="text-xs h-7" onClick={deselectAll}>
                  Batal Pilih
                </Button>
                {selectedReadyCount > 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-xs h-7"
                    onClick={handleDownloadSelected}
                  >
                    <Download className="w-3 h-3 mr-1" />
                    Unduh Terpilih ({selectedReadyCount})
                  </Button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {readyClips.map((clip, index) => (
                <motion.div
                  key={clip.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <Card className={`overflow-hidden hover:shadow-lg transition-all cursor-pointer ${
                    selectedIds.has(clip.id) ? 'ring-2 ring-rose-500 shadow-lg' : ''
                  }`}>
                    {/* Preview Placeholder */}
                    <div
                      className="relative aspect-video bg-gradient-to-br from-rose-100 to-violet-100 dark:from-rose-950/30 dark:to-violet-950/30 flex items-center justify-center"
                      onClick={() => toggleSelect(clip.id)}
                    >
                      <div className="text-center">
                        <Play className="w-10 h-10 text-rose-500/40 mx-auto mb-1" />
                        <p className="text-xs text-rose-600/40 dark:text-rose-400/40 font-medium">
                          {formatDuration(clip.duration)}
                        </p>
                      </div>

                      {/* Selection indicator */}
                      <div className="absolute top-2 left-2">
                        <div className={`w-6 h-6 rounded-md flex items-center justify-center transition-all ${
                          selectedIds.has(clip.id)
                            ? 'bg-rose-500 text-white'
                            : 'bg-white/60 dark:bg-black/40 text-transparent hover:text-white/50'
                        }`}>
                          <CheckSquare className="w-4 h-4" />
                        </div>
                      </div>

                      {/* Format badge */}
                      <Badge
                        className="absolute top-2 right-2"
                        variant="secondary"
                      >
                        {clip.format === 'vertical' ? (
                          <><Smartphone className="w-3 h-3 mr-1" />9:16</>
                        ) : clip.format === 'horizontal' ? (
                          <><Monitor className="w-3 h-3 mr-1" />16:9</>
                        ) : (
                          <><Square className="w-3 h-3 mr-1" />1:1</>
                        )}
                      </Badge>

                      {clip.aiSuggested && (
                        <Badge
                          className="absolute bottom-2 left-2 bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300"
                          variant="secondary"
                        >
                          <Sparkles className="w-3 h-3 mr-1" />
                          AI
                        </Badge>
                      )}

                      {clip.hasSubtitle && (
                        <Badge
                          className="absolute bottom-2 right-2"
                          variant="secondary"
                        >
                          <Subtitles className="w-3 h-3 mr-1" />
                          CC
                        </Badge>
                      )}
                    </div>

                    <CardContent className="p-3">
                      <h3 className="font-semibold text-sm mb-1 truncate">{clip.name}</h3>
                      <p className="text-xs text-muted-foreground mb-3">
                        {formatTime(clip.startTime)} - {formatTime(clip.endTime)} &middot; {formatDuration(clip.duration)}
                      </p>

                      {clip.aiReason && (
                        <p className="text-[10px] text-muted-foreground bg-violet-50 dark:bg-violet-950/20 p-1.5 rounded-md mb-2 line-clamp-2">
                          <Sparkles className="w-2.5 h-2.5 inline mr-1 text-violet-500" />
                          {clip.aiReason}
                        </p>
                      )}

                      <Button
                        className="w-full bg-gradient-to-r from-rose-500 to-violet-500 hover:from-rose-600 hover:to-violet-600"
                        size="sm"
                        onClick={() => handleDownloadClip(clip)}
                        disabled={downloadingIds.has(clip.id)}
                      >
                        {downloadingIds.has(clip.id) ? (
                          <>
                            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                            Mengunduh...
                          </>
                        ) : (
                          <>
                            <Download className="w-3 h-3 mr-1" />
                            Unduh MP4
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        )}

        {/* Error Clips */}
        {errorClips.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-destructive">
              <AlertCircle className="w-5 h-5" />
              Klip Gagal Diproses
            </h2>
            <div className="space-y-2">
              {errorClips.map((clip) => (
                <Card key={clip.id} className="border-destructive/50">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{clip.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatTime(clip.startTime)} - {formatTime(clip.endTime)}
                      </p>
                    </div>
                    <Badge variant="destructive">Gagal</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Pending Clips */}
        {pendingClips.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-amber-500">
              <Clock className="w-5 h-5" />
              Klip Belum Diproses ({pendingClips.length})
            </h2>
            <div className="space-y-2">
              {pendingClips.map((clip) => (
                <Card key={clip.id} className="border-amber-500/50">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{clip.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatTime(clip.startTime)} - {formatTime(clip.endTime)} &middot; {formatDuration(clip.duration)}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-amber-600 border-amber-300">Pending</Badge>
                  </CardContent>
                </Card>
              ))}
            </div>
            <Button
              className="mt-4 bg-gradient-to-r from-rose-500 to-violet-500"
              onClick={() => setCurrentView('editor')}
            >
              <RotateCcw className="w-4 h-4 mr-1" />
              Kembali ke Editor untuk Memproses
            </Button>
          </div>
        )}

        {/* Empty State */}
        {clips.length === 0 && (
          <div className="text-center py-20">
            <Film className="w-20 h-20 text-muted-foreground/30 mx-auto mb-4" />
            <h2 className="text-2xl font-bold mb-2">Belum Ada Klip</h2>
            <p className="text-muted-foreground mb-6">
              Mulai dengan mengunggah video dan menambahkan klip di editor.
            </p>
            <Button
              className="bg-gradient-to-r from-rose-500 to-violet-500"
              onClick={handleNewProject}
            >
              <FileVideo className="w-4 h-4 mr-2" />
              Unggah Video Baru
            </Button>
          </div>
        )}

        {/* Quick Actions */}
        {clips.length > 0 && (
          <div className="mt-12 pt-8 border-t">
            <div className="flex flex-wrap gap-4 justify-center">
              <Button variant="outline" onClick={() => setCurrentView('editor')}>
                <RotateCcw className="w-4 h-4 mr-2" />
                Kembali ke Editor
              </Button>
              {readyClips.length > 0 && (
                <Button
                  className="bg-gradient-to-r from-rose-500 to-violet-500"
                  onClick={handleDownloadAll}
                >
                  <Download className="w-4 h-4 mr-2" />
                  Unduh Semua Klip ({readyClips.length})
                </Button>
              )}
              <Button
                variant="outline"
                onClick={handleNewProject}
              >
                <FileVideo className="w-4 h-4 mr-2" />
                Proyek Baru
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
