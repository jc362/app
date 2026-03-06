import { create } from 'zustand'
import { User } from '@/types'

interface AppStore {
  user: User | null
  setUser: (user: User | null) => void

  userLocation: { lat: number; lng: number } | null
  setUserLocation: (loc: { lat: number; lng: number } | null) => void

  mapCenter: { lat: number; lng: number }
  setMapCenter: (center: { lat: number; lng: number }) => void

  mapLevel: number
  setMapLevel: (level: number) => void

  selectedZoneId: string | null
  setSelectedZoneId: (id: string | null) => void
}

export const useAppStore = create<AppStore>((set) => ({
  user: null,
  setUser: (user) => set({ user }),

  userLocation: null,
  setUserLocation: (loc) => set({ userLocation: loc }),

  // 기본 중심: 서울 시청
  mapCenter: { lat: 37.5665, lng: 126.978 },
  setMapCenter: (center) => set({ mapCenter: center }),

  mapLevel: 5,
  setMapLevel: (level) => set({ mapLevel: level }),

  selectedZoneId: null,
  setSelectedZoneId: (id) => set({ selectedZoneId: id }),
}))
