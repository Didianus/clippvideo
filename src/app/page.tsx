'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { useAppStore } from '@/store/app-store'
import LandingPage from '@/components/landing/landing-page'
import UploadSection from '@/components/upload/upload-section'
import EditorSection from '@/components/editor/editor-section'
import DownloadsSection from '@/components/downloads/downloads-section'

export default function Home() {
  const { currentView } = useAppStore()

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={currentView}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3 }}
      >
        {currentView === 'landing' && (
          <LandingPage onGetStarted={() => useAppStore.getState().setCurrentView('upload')} />
        )}
        {currentView === 'upload' && <UploadSection />}
        {currentView === 'editor' && <EditorSection />}
        {currentView === 'downloads' && <DownloadsSection />}
      </motion.div>
    </AnimatePresence>
  )
}
