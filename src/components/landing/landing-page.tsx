'use client'

import { motion } from 'framer-motion'
import { Scissors, Sparkles, Subtitles, Smartphone, Download, Zap, ArrowRight, Play } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

interface LandingPageProps {
  onGetStarted: () => void
}

const features = [
  {
    icon: Scissors,
    title: 'Pemotongan Presisi',
    description: 'Potong video panjang menjadi klip pendek dengan kontrol timeline yang presisi. Pilih momen tepat yang ingin Anda ekstrak.',
    color: 'from-rose-500 to-orange-500',
  },
  {
    icon: Sparkles,
    title: 'Deteksi Momen AI',
    description: 'AI secara otomatis mendeteksi momen menarik, lucu, dan berpotensi viral dalam video Anda. Hemat waktu pencarian manual.',
    color: 'from-violet-500 to-purple-500',
  },
  {
    icon: Subtitles,
    title: 'Subtitle Otomatis',
    description: 'Buat subtitle otomatis menggunakan teknologi speech-to-text. Tingkatkan aksesibilitas dan engagement konten Anda.',
    color: 'from-emerald-500 to-teal-500',
  },
  {
    icon: Smartphone,
    title: 'Konversi Format',
    description: 'Konversi video ke format vertikal 9:16, horizontal 16:9, atau square 1:1. Siap untuk semua platform media sosial.',
    color: 'from-amber-500 to-yellow-500',
  },
  {
    icon: Download,
    title: 'Unduh Langsung',
    description: 'Unduh klip yang sudah diproses langsung ke perangkat Anda. Format MP4 berkualitas tinggi siap diunggah.',
    color: 'from-cyan-500 to-blue-500',
  },
  {
    icon: Zap,
    title: 'Proses Cepat',
    description: 'Ditenagai oleh FFmpeg untuk pemrosesan video yang cepat dan efisien. Batch processing untuk beberapa klip sekaligus.',
    color: 'from-pink-500 to-rose-500',
  },
]

const platforms = [
  { name: 'TikTok', format: '9:16', color: 'bg-black' },
  { name: 'Instagram Reels', format: '9:16', color: 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400' },
  { name: 'YouTube Shorts', format: '9:16', color: 'bg-red-600' },
]

export default function LandingPage({ onGetStarted }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-rose-50 via-violet-50 to-cyan-50 dark:from-rose-950/20 dark:via-violet-950/20 dark:to-cyan-950/20" />
        <div className="absolute inset-0">
          <div className="absolute top-20 left-10 w-72 h-72 bg-rose-300/20 rounded-full blur-3xl animate-pulse" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-violet-300/20 rounded-full blur-3xl animate-pulse delay-1000" />
          <div className="absolute top-40 right-1/3 w-64 h-64 bg-cyan-300/20 rounded-full blur-3xl animate-pulse delay-500" />
        </div>

        <div className="relative container mx-auto px-4 py-20 md:py-32">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-center max-w-4xl mx-auto"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', duration: 0.8 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-rose-100 dark:bg-rose-900/30 text-rose-700 dark:text-rose-300 text-sm font-medium mb-8"
            >
              <Sparkles className="w-4 h-4" />
              Didukung Kecerdasan Buatan
            </motion.div>

            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6">
              Ubah Video Panjang Jadi{' '}
              <span className="bg-gradient-to-r from-rose-500 via-violet-500 to-cyan-500 bg-clip-text text-transparent">
                Klip Viral
              </span>
            </h1>

            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto leading-relaxed">
              ClipCraft membantu Anda memotong video panjang menjadi klip pendek yang siap viral untuk TikTok, Instagram Reels, dan YouTube Shorts. Didukung AI untuk deteksi momen terbaik secara otomatis.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Button
                size="lg"
                onClick={onGetStarted}
                className="text-lg px-8 py-6 bg-gradient-to-r from-rose-500 to-violet-500 hover:from-rose-600 hover:to-violet-600 shadow-lg shadow-rose-500/25 transition-all duration-300 hover:shadow-xl hover:shadow-rose-500/30 hover:-translate-y-0.5"
              >
                <Play className="w-5 h-5 mr-2" />
                Mulai Sekarang
              </Button>
              <Button variant="outline" size="lg" className="text-lg px-8 py-6">
                Lihat Demo
              </Button>
            </div>
          </motion.div>

          {/* Platform badges */}
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-wrap gap-3 justify-center mt-16"
          >
            {platforms.map((platform) => (
              <div
                key={platform.name}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-white/80 dark:bg-white/5 backdrop-blur-sm border border-border/50 shadow-sm"
              >
                <div className={`w-3 h-3 rounded-full ${platform.color}`} />
                <span className="text-sm font-medium">{platform.name}</span>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                  {platform.format}
                </span>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 md:py-28">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Semua yang Anda Butuhkan
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Fitur lengkap untuk mengubah video panjang menjadi konten pendek yang menarik dan siap dipublikasikan di platform media sosial.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
              >
                <Card className="h-full border-border/50 hover:border-border hover:shadow-lg transition-all duration-300 group">
                  <CardContent className="p-6">
                    <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-300`}>
                      <feature.icon className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                    <p className="text-muted-foreground text-sm leading-relaxed">{feature.description}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section className="py-20 md:py-28 bg-muted/30">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Cara Kerja
            </h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Tiga langkah sederhana untuk mengubah video panjang menjadi konten pendek yang viral.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {[
              {
                step: '01',
                title: 'Unggah Video',
                description: 'Upload video panjang Anda melalui drag & drop atau file picker. Mendukung format MP4, WebM, MOV, AVI, dan MKV hingga 500MB.',
                icon: '📁',
              },
              {
                step: '02',
                title: 'Pilih & Proses',
                description: 'Pilih bagian video secara manual di timeline atau gunakan AI untuk mendeteksi momen terbaik secara otomatis. Atur format dan subtitle.',
                icon: '✂️',
              },
              {
                step: '03',
                title: 'Unduh Klip',
                description: 'Unduh klip pendek yang sudah diproses langsung ke perangkat Anda. Siap diunggah ke TikTok, Reels, atau YouTube Shorts.',
                icon: '📥',
              },
            ].map((item, index) => (
              <motion.div
                key={item.step}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: index * 0.15 }}
                className="text-center"
              >
                <div className="text-5xl mb-4">{item.icon}</div>
                <div className="text-sm font-bold text-rose-500 mb-2">{item.step}</div>
                <h3 className="text-xl font-bold mb-3">{item.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{item.description}</p>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.5 }}
            className="text-center mt-12"
          >
            <Button
              size="lg"
              onClick={onGetStarted}
              className="text-lg px-8 py-6 bg-gradient-to-r from-rose-500 to-violet-500 hover:from-rose-600 hover:to-violet-600"
            >
              Mulai Clipping
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>ClipCraft &mdash; Video Clipper AI untuk Content Creator</p>
        </div>
      </footer>
    </div>
  )
}
