'use client'

import { useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, FileVideo, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAppStore } from '@/store/app-store'

export default function UploadSection() {
  const { setCurrentView, setCurrentProject, setUploadedVideoUrl } = useAppStore()
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [uploadedFile, setUploadedFile] = useState<{ name: string; size: string } | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`
  }

  const handleUpload = useCallback(async (file: File) => {
    // Validate file type - check both MIME type and extension
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    const validExts = ['mp4', 'webm', 'mov', 'avi', 'mkv', '3gp', 'flv', 'wmv', 'ts', 'm4v', 'ogv']
    const isTypeValid = file.type.startsWith('video/') || file.type === 'application/octet-stream' || file.type === 'binary/octet-stream' || file.type === ''
    const isExtValid = validExts.includes(ext)

    if (!isTypeValid && !isExtValid) {
      setError(`Format file tidak didukung (${file.type || ext}). Gunakan MP4, WebM, MOV, AVI, atau MKV.`)
      return
    }

    if (file.size > 500 * 1024 * 1024) {
      setError('Ukuran file terlalu besar. Maksimum 500MB.')
      return
    }

    if (file.size === 0) {
      setError('File kosong. Silakan pilih file video yang valid.')
      return
    }

    setError(null)
    setIsUploading(true)
    setUploadProgress(0)

    const formData = new FormData()
    formData.append('video', file)

    try {
      // Calculate estimated upload time based on file size
      // Rough estimate: 10MB/s on average connection
      const estimatedSeconds = Math.max(30, file.size / (10 * 1024 * 1024))
      const totalSteps = 50
      const stepInterval = (estimatedSeconds * 1000) / totalSteps

      // Progress simulation - adaptive to file size
      let currentProgress = 0
      const progressInterval = setInterval(() => {
        // Faster progress for smaller files, slower for larger ones
        const increment = file.size < 50 * 1024 * 1024 ? 5 :
                          file.size < 200 * 1024 * 1024 ? 2 : 1
        currentProgress = Math.min(currentProgress + increment + Math.random() * 2, 90)
        setUploadProgress(currentProgress)
      }, stepInterval)

      console.log('[UPLOAD-FRONTEND] Starting upload for:', file.name, 'Size:', file.size, 'Type:', file.type)

      // Use AbortController for timeout - generous timeout for large files
      // 10 minutes for large files, 2 minutes for small ones
      const timeoutMs = file.size > 100 * 1024 * 1024 ? 600000 : 120000
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs)

      const response = await fetch('/api/projects/upload', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      })

      clearTimeout(timeoutId)
      clearInterval(progressInterval)

      // Check if response is OK first
      if (!response.ok) {
        let errorMsg = `Upload gagal (HTTP ${response.status})`
        try {
          const errorData = await response.json()
          if (errorData.error) {
            errorMsg = errorData.error
          }
        } catch {
          // If we can't parse the error response, use the default message
          if (response.status === 413) {
            errorMsg = 'File terlalu besar untuk diunggah. Coba video yang lebih kecil.'
          } else if (response.status === 400) {
            errorMsg = 'Upload ditolak oleh server. Pastikan file video valid dan coba lagi.'
          } else if (response.status === 504 || response.status === 408) {
            errorMsg = 'Upload timeout. Coba video yang lebih kecil atau koneksi yang lebih stabil.'
          } else if (response.status === 500) {
            errorMsg = 'Terjadi kesalahan server. Silakan coba lagi.'
          }
        }
        throw new Error(errorMsg)
      }

      let data: any
      try {
        data = await response.json()
      } catch (jsonError) {
        console.error('[UPLOAD-FRONTEND] Failed to parse response:', jsonError)
        throw new Error('Server mengembalikan respons yang tidak valid. Coba lagi.')
      }

      console.log('[UPLOAD-FRONTEND] Response:', response.status, data)

      if (!data.success || !data.project) {
        throw new Error(data.error || 'Upload gagal - respons tidak valid dari server')
      }

      setUploadProgress(100)
      setUploadedFile({ name: file.name, size: formatFileSize(file.size) })

      // Set the project and video URL
      setCurrentProject(data.project)
      setUploadedVideoUrl(`/api/serve?file=${data.project.filePath}&type=upload`)

      // Wait a moment then navigate to editor
      setTimeout(() => {
        setCurrentView('editor')
      }, 1200)
    } catch (err: any) {
      console.error('[UPLOAD-FRONTEND] Upload error:', err)
      let errorMsg = err.message || 'Terjadi kesalahan saat mengunggah video'

      // Handle abort/timeout
      if (err.name === 'AbortError') {
        errorMsg = 'Upload terlalu lama (timeout). Coba video yang lebih kecil atau gunakan koneksi yang lebih cepat.'
      }

      setError(errorMsg)
      setIsUploading(false)
      setUploadProgress(0)
    }
  }, [setCurrentView, setCurrentProject, setUploadedVideoUrl])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) handleUpload(file)
    },
    [handleUpload]
  )

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(true)
    },
    []
  )

  const handleDragLeave = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
    },
    []
  )

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) handleUpload(file)
      // Reset input so same file can be selected again
      if (fileInputRef.current) fileInputRef.current.value = ''
    },
    [handleUpload]
  )

  const handleButtonClick = useCallback(() => {
    fileInputRef.current?.click()
  }, [])

  const handleReset = () => {
    setError(null)
    setIsUploading(false)
    setUploadProgress(0)
    setUploadedFile(null)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl"
      >
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Unggah Video</h1>
          <p className="text-muted-foreground">
            Pilih video panjang yang ingin Anda potong menjadi klip pendek
          </p>
        </div>

        <Card className="border-2 border-dashed hover:border-solid transition-all duration-300">
          <CardContent className="p-8">
            <AnimatePresence mode="wait">
              {isUploading ? (
                <motion.div
                  key="uploading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center py-8"
                >
                  {uploadedFile ? (
                    <div className="flex flex-col items-center gap-3">
                      <CheckCircle className="w-16 h-16 text-emerald-500" />
                      <p className="text-lg font-medium">Video Berhasil Diunggah!</p>
                      <p className="text-sm text-muted-foreground">{uploadedFile.name} ({uploadedFile.size})</p>
                      <p className="text-sm text-muted-foreground">Mengalihkan ke editor...</p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-4">
                      <Loader2 className="w-16 h-16 text-rose-500 animate-spin" />
                      <p className="text-lg font-medium">Mengunggah Video...</p>
                      <p className="text-xs text-muted-foreground">File besar mungkin memerlukan waktu beberapa menit</p>
                      <div className="w-full max-w-xs bg-muted rounded-full h-3 overflow-hidden">
                        <motion.div
                          className="bg-gradient-to-r from-rose-500 to-violet-500 h-full rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${uploadProgress}%` }}
                          transition={{ duration: 0.3 }}
                        />
                      </div>
                      <p className="text-sm text-muted-foreground">{Math.round(uploadProgress)}%</p>
                      <p className="text-xs text-muted-foreground">Mohon tunggu, video sedang diproses...</p>
                    </div>
                  )}
                </motion.div>
              ) : (
                <motion.div
                  key="dropzone"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={`relative py-12 transition-colors duration-300 rounded-xl ${
                    isDragging
                      ? 'bg-rose-50 dark:bg-rose-950/20'
                      : ''
                  }`}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  <div className="flex flex-col items-center gap-4">
                    <div
                      className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                        isDragging
                          ? 'bg-rose-100 dark:bg-rose-900/30 scale-110'
                          : 'bg-muted'
                      }`}
                    >
                      <FileVideo
                        className={`w-10 h-10 transition-colors ${
                          isDragging ? 'text-rose-500' : 'text-muted-foreground'
                        }`}
                      />
                    </div>

                    <div className="text-center">
                      <p className="text-lg font-medium mb-1">
                        {isDragging ? 'Lepaskan file di sini' : 'Seret & Lepas Video Anda'}
                      </p>
                      <p className="text-sm text-muted-foreground mb-4">
                        atau klik tombol di bawah untuk memilih file
                      </p>
                    </div>

                    {/* Hidden file input */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/*,.mp4,.webm,.mov,.avi,.mkv,.m4v,.flv,.wmv,.ts"
                      onChange={handleFileSelect}
                      className="hidden"
                    />

                    <Button
                      variant="outline"
                      className="cursor-pointer"
                      onClick={handleButtonClick}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Pilih File Video
                    </Button>

                    <div className="flex flex-wrap gap-2 justify-center mt-2">
                      {['MP4', 'WebM', 'MOV', 'AVI', 'MKV'].map((fmt) => (
                        <span
                          key={fmt}
                          className="text-xs px-2 py-1 bg-muted rounded-md text-muted-foreground"
                        >
                          {fmt}
                        </span>
                      ))}
                      <span className="text-xs px-2 py-1 bg-muted rounded-md text-muted-foreground">
                        Maks 500MB
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 flex items-start gap-2 text-destructive bg-destructive/10 p-4 rounded-lg"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-sm font-medium">Upload Gagal</p>
                  <p className="text-sm mt-1">{error}</p>
                </div>
                <button
                  className="shrink-0"
                  onClick={handleReset}
                >
                  <X className="w-4 h-4" />
                </button>
              </motion.div>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 text-center">
          <Button variant="ghost" onClick={() => setCurrentView('landing')}>
            Kembali ke Beranda
          </Button>
        </div>
      </motion.div>
    </div>
  )
}
