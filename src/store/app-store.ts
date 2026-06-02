import { create } from 'zustand'

export type AppView = 'landing' | 'upload' | 'editor' | 'downloads'

export interface VideoProject {
  id: string
  name: string
  fileName: string
  filePath: string
  fileSize: number
  duration: number
  width: number
  height: number
  thumbnail?: string
  status: string
}

export interface VideoClip {
  id: string
  projectId: string
  name: string
  startTime: number
  endTime: number
  duration: number
  outputPath?: string
  format: 'vertical' | 'horizontal' | 'square'
  hasSubtitle: boolean
  subtitlePath?: string
  status: string
  aiSuggested: boolean
  aiReason?: string
}

export interface TimelineMarker {
  id: string
  startTime: number
  endTime: number
  label?: string
}

interface AppState {
  // Navigation
  currentView: AppView
  setCurrentView: (view: AppView) => void

  // Project
  currentProject: VideoProject | null
  setCurrentProject: (project: VideoProject | null) => void

  // Clips
  clips: VideoClip[]
  setClips: (clips: VideoClip[]) => void
  addClip: (clip: VideoClip) => void
  removeClip: (id: string) => void
  updateClip: (id: string, updates: Partial<VideoClip>) => void

  // Timeline
  markers: TimelineMarker[]
  addMarker: (marker: TimelineMarker) => void
  removeMarker: (id: string) => void
  updateMarker: (id: string, updates: Partial<TimelineMarker>) => void
  clearMarkers: () => void

  // Processing
  isProcessing: boolean
  setIsProcessing: (processing: boolean) => void
  processingProgress: number
  setProcessingProgress: (progress: number) => void
  processingMessage: string
  setProcessingMessage: (message: string) => void

  // AI
  aiSuggestions: VideoClip[]
  setAiSuggestions: (suggestions: VideoClip[]) => void
  isAiAnalyzing: boolean
  setIsAiAnalyzing: (analyzing: boolean) => void

  // Settings
  outputFormat: 'vertical' | 'horizontal' | 'square'
  setOutputFormat: (format: 'vertical' | 'horizontal' | 'square') => void
  addSubtitles: boolean
  setAddSubtitles: (add: boolean) => void

  // Upload
  uploadedVideoUrl: string | null
  setUploadedVideoUrl: (url: string | null) => void
}

export const useAppStore = create<AppState>((set) => ({
  // Navigation
  currentView: 'landing',
  setCurrentView: (view) => set({ currentView: view }),

  // Project
  currentProject: null,
  setCurrentProject: (project) => set({ currentProject: project }),

  // Clips
  clips: [],
  setClips: (clips) => set({ clips }),
  addClip: (clip) => set((state) => ({ clips: [...state.clips, clip] })),
  removeClip: (id) => set((state) => ({ clips: state.clips.filter((c) => c.id !== id) })),
  updateClip: (id, updates) =>
    set((state) => ({
      clips: state.clips.map((c) => (c.id === id ? { ...c, ...updates } : c)),
    })),

  // Timeline
  markers: [],
  addMarker: (marker) => set((state) => ({ markers: [...state.markers, marker] })),
  removeMarker: (id) => set((state) => ({ markers: state.markers.filter((m) => m.id !== id) })),
  updateMarker: (id, updates) =>
    set((state) => ({
      markers: state.markers.map((m) => (m.id === id ? { ...m, ...updates } : m)),
    })),
  clearMarkers: () => set({ markers: [] }),

  // Processing
  isProcessing: false,
  setIsProcessing: (processing) => set({ isProcessing: processing }),
  processingProgress: 0,
  setProcessingProgress: (progress) => set({ processingProgress: progress }),
  processingMessage: '',
  setProcessingMessage: (message) => set({ processingMessage: message }),

  // AI
  aiSuggestions: [],
  setAiSuggestions: (suggestions) => set({ aiSuggestions: suggestions }),
  isAiAnalyzing: false,
  setIsAiAnalyzing: (analyzing) => set({ isAiAnalyzing: analyzing }),

  // Settings
  outputFormat: 'vertical',
  setOutputFormat: (format) => set({ outputFormat: format }),
  addSubtitles: false,
  setAddSubtitles: (add) => set({ addSubtitles: add }),

  // Upload
  uploadedVideoUrl: null,
  setUploadedVideoUrl: (url) => set({ uploadedVideoUrl: url }),
}))
