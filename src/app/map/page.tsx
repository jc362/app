'use client'

import { useState, useCallback, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { KakaoMap } from '@/components/map/KakaoMap'
import { ZoneCard } from '@/components/zone/ZoneCard'
import { BottomNav } from '@/components/ui/BottomNav'
import { SmokingZone, ZoneType, ZONE_TYPE_META } from '@/types'
import { getZonesInBounds } from '@/lib/supabase'
import { getCurrentPosition } from '@/lib/toss'
import { useAppStore } from '@/lib/store'

const ZONE_TYPES: ZoneType[] = [
  'OFFICIAL_BOOTH',
  'E_CIGARETTE_ONLY',
  'INDOOR_ROOM',
  'OUTDOOR_DESIGNATED',
  'UNOFFICIAL',
  'ENFORCEMENT_ZONE',
  'PRIVATE_FACILITY',
]

export default function MapPage() {
  const router = useRouter()
  const { mapCenter, setMapCenter, userLocation, setUserLocation } = useAppStore()
  const [zones, setZones] = useState<SmokingZone[]>([])
  const [filteredZones, setFilteredZones] = useState<SmokingZone[]>([])
  const [activeFilters, setActiveFilters] = useState<Set<ZoneType>>(new Set())
  const [onlyActive, setOnlyActive] = useState(true)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const boundsRef = useRef<{ swLat: number; swLng: number; neLat: number; neLng: number } | null>(null)
  const filterScrollRef = useRef<HTMLDivElement>(null)

  const scrollFilters = (dir: 'left' | 'right') => {
    if (!filterScrollRef.current) return
    filterScrollRef.current.scrollBy({ left: dir === 'right' ? 120 : -120, behavior: 'smooth' })
  }

  // 페이지 진입 시 자동 위치 이동
  useEffect(() => {
    if (userLocation) {
      setMapCenter(userLocation)
      return
    }
    getCurrentPosition()
      .then((pos) => {
        setUserLocation(pos)
        setMapCenter(pos)
      })
      .catch(() => {/* 권한 거부 시 기본 위치(서울시청) 유지 */})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const locateMe = useCallback(async () => {
    try {
      const pos = await getCurrentPosition()
      setUserLocation(pos)
      setMapCenter(pos)
    } catch {
      alert('위치 권한이 필요합니다.')
    }
  }, [setUserLocation, setMapCenter])

  const loadZones = useCallback(async (bounds: typeof boundsRef.current) => {
    if (!bounds) return
    setLoading(true)
    try {
      const data = await getZonesInBounds(bounds.swLat, bounds.swLng, bounds.neLat, bounds.neLng)
      setZones(data ?? [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  const handleBoundsChange = useCallback(
    (bounds: { swLat: number; swLng: number; neLat: number; neLng: number }) => {
      boundsRef.current = bounds
      loadZones(bounds)
    },
    [loadZones]
  )

  useEffect(() => {
    let result = zones
    if (activeFilters.size > 0) {
      result = result.filter((z) => activeFilters.has(z.type))
    }
    if (onlyActive) {
      result = result.filter((z) =>
        ['ACTIVE', 'INFO_DISPUTED', 'TEMPORARY_ACTIVE'].includes(z.status)
      )
    }
    setFilteredZones(result)
  }, [zones, activeFilters, onlyActive])

  const toggleFilter = (type: ZoneType) => {
    setActiveFilters((prev) => {
      const next = new Set(prev)
      if (next.has(type)) next.delete(type)
      else next.add(type)
      return next
    })
  }

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!searchQuery.trim() || !window.kakao?.maps?.services) return
    const places = new window.kakao.maps.services.Places()
    places.keywordSearch(searchQuery, (result: any[], status: string) => {
      if (status === window.kakao.maps.services.Status.OK) {
        setMapCenter({ lat: parseFloat(result[0].y), lng: parseFloat(result[0].x) })
      }
    })
  }

  return (
    <div className="flex flex-col h-screen">
      {/* 상단 검색 + 필터 */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-[430px] z-40 px-3 pt-3 pointer-events-none">
        <form onSubmit={handleSearch} className="flex gap-2 pointer-events-auto">
          <div className="flex-1 flex items-center bg-white rounded-2xl shadow-lg border border-gray-100 px-4 py-2.5 gap-2">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-gray-400 shrink-0">
              <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
              <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="주소 또는 지명 검색"
              className="flex-1 text-sm outline-none text-gray-700 placeholder-gray-400 bg-transparent"
            />
          </div>
        </form>

        {/* 필터 칩 */}
        <div className="flex items-center gap-1 mt-2 pointer-events-auto">
          <button
            onClick={() => scrollFilters('left')}
            className="shrink-0 w-7 h-7 bg-white rounded-full shadow border border-gray-100 flex items-center justify-center active:scale-90 transition-transform"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M15 18l-6-6 6-6" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
          <div
            ref={filterScrollRef}
            className="flex gap-2 overflow-x-auto pb-1"
            style={{ scrollbarWidth: 'none', WebkitOverflowScrolling: 'touch' } as React.CSSProperties}
          >
            <button
              onClick={() => setOnlyActive((v) => !v)}
              className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                onlyActive ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200'
              }`}
            >
              운영 중만
            </button>
            {ZONE_TYPES.map((type) => {
              const meta = ZONE_TYPE_META[type]
              const active = activeFilters.has(type)
              return (
                <button
                  key={type}
                  onClick={() => toggleFilter(type)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    active ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-200'
                  }`}
                  style={active ? { backgroundColor: meta.color, borderColor: meta.color } : {}}
                >
                  {meta.label}
                </button>
              )
            })}
          </div>
          <button
            onClick={() => scrollFilters('right')}
            className="shrink-0 w-7 h-7 bg-white rounded-full shadow border border-gray-100 flex items-center justify-center active:scale-90 transition-transform"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path d="M9 18l6-6-6-6" stroke="#6b7280" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* 지도 */}
      <div className="flex-1 relative">
        <KakaoMap
          center={mapCenter}
          zones={filteredZones}
          userLocation={userLocation}
          onZoneClick={(zone) => router.push(`/zone/${zone.id}`)}
          onBoundsChange={handleBoundsChange}
        />

        {loading && (
          <div className="absolute top-24 left-1/2 -translate-x-1/2 bg-white shadow-md rounded-full px-3 py-1.5 text-xs text-gray-500 flex items-center gap-2">
            <span className="w-3 h-3 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            불러오는 중
          </div>
        )}

        {/* 우하단 액션 버튼 */}
        <div className="absolute right-4 bottom-20 flex flex-col gap-2 z-40">
          <button
            onClick={() => router.push('/register')}
            className="flex items-center gap-1.5 bg-blue-600 text-white text-sm font-semibold px-4 py-2.5 rounded-full shadow-lg active:scale-95 transition-transform"
          >
            <span className="text-lg leading-none">+</span>
            등록
          </button>
          <button
            onClick={locateMe}
            className="w-11 h-11 bg-white rounded-full shadow-lg flex items-center justify-center active:scale-95 transition-transform border border-gray-100"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="3" fill="#3b82f6" />
              <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>

      {/* 하단 근처 목록 시트 */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 w-full max-w-[430px] bg-white rounded-t-2xl shadow-2xl transition-transform duration-300 z-30 ${
          sheetOpen ? 'translate-y-0' : 'translate-y-[calc(100%-3.5rem)]'
        }`}
        style={{ bottom: '56px', maxHeight: '60vh' }}
      >
        <button
          className="w-full flex flex-col items-center pt-2.5 pb-2"
          onClick={() => setSheetOpen((v) => !v)}
        >
          <div className="w-8 h-1 bg-gray-300 rounded-full" />
          <p className="text-xs text-gray-500 mt-1.5 font-medium">
            근처 흡연구역 {filteredZones.length}곳
          </p>
        </button>

        <div className="overflow-y-auto" style={{ maxHeight: 'calc(60vh - 3.5rem)' }}>
          {filteredZones.length === 0 ? (
            <p className="text-center py-8 text-gray-400 text-sm">
              이 지역에 등록된 흡연구역이 없어요.
            </p>
          ) : (
            filteredZones.slice(0, 20).map((zone) => <ZoneCard key={zone.id} zone={zone} />)
          )}
        </div>
      </div>

      <BottomNav />
    </div>
  )
}
