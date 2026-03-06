'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ZoneType, ZONE_TYPE_META } from '@/types'
import { submitZone, uploadZonePhoto } from '@/lib/supabase'
import { useAppStore } from '@/lib/store'
import { getCurrentPosition } from '@/lib/toss'

declare global {
  interface Window { kakao: any }
}

const DAYS = ['월', '화', '수', '목', '금', '토', '일']

const ZONE_TYPES: { type: ZoneType; desc: string }[] = [
  { type: 'OFFICIAL_BOOTH', desc: '지자체·건물주 설치' },
  { type: 'E_CIGARETTE_ONLY', desc: '전자담배만 허용' },
  { type: 'INDOOR_ROOM', desc: '건물 내부' },
  { type: 'OUTDOOR_DESIGNATED', desc: '공원·광장 등' },
  { type: 'UNOFFICIAL', desc: '사실상 흡연 장소' },
  { type: 'ENFORCEMENT_ZONE', desc: '과태료 부과 위험 구역' },
  { type: 'PRIVATE_FACILITY', desc: 'PC방·커피숍 등 고객 전용' },
]

export default function RegisterPage() {
  const router = useRouter()
  const { user, userLocation } = useAppStore()
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markerRef = useRef<any>(null)

  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [selectedPos, setSelectedPos] = useState<{ lat: number; lng: number } | null>(null)
  const [address, setAddress] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedType, setSelectedType] = useState<ZoneType | null>(null)
  const [name, setName] = useState('')
  const [addressDetail, setAddressDetail] = useState('')
  const [description, setDescription] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [hours, setHours] = useState<Record<string, string>>({})
  const [tempEndDate, setTempEndDate] = useState('')
  const [photos, setPhotos] = useState<string[]>([]) // dataUri 배열
  const [submitting, setSubmitting] = useState(false)
  const [locating, setLocating] = useState(false)

  const handleLocateMe = async () => {
    setLocating(true)
    try {
      const pos = await getCurrentPosition()
      if (mapRef.current && markerRef.current) {
        const latlng = new window.kakao.maps.LatLng(pos.lat, pos.lng)
        mapRef.current.setCenter(latlng)
        markerRef.current.setPosition(latlng)
      }
      setSelectedPos(pos)
      reverseGeocode(pos.lat, pos.lng)
    } catch {
      alert('위치 권한이 필요합니다.')
    } finally {
      setLocating(false)
    }
  }
  const [duplicateWarning, setDuplicateWarning] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handlePickPhotos = () => {
    fileInputRef.current?.click()
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 5 - photos.length)
    files.forEach((file) => {
      const reader = new FileReader()
      reader.onload = (ev) => {
        if (ev.target?.result) {
          setPhotos((p) => [...p, ev.target!.result as string].slice(0, 5))
        }
      }
      reader.readAsDataURL(file)
    })
    e.target.value = ''
  }

  // 지도 초기화
  useEffect(() => {
    if (step !== 1 || !mapContainerRef.current) return

    const init = () => {
      if (!window.kakao?.maps) return
      const center = userLocation
        ? new window.kakao.maps.LatLng(userLocation.lat, userLocation.lng)
        : new window.kakao.maps.LatLng(37.5665, 126.978)

      const map = new window.kakao.maps.Map(mapContainerRef.current, {
        center,
        level: 4,
      })
      mapRef.current = map

      const marker = new window.kakao.maps.Marker({ position: center, map })
      markerRef.current = marker
      reverseGeocode(center.getLat(), center.getLng())

      window.kakao.maps.event.addListener(map, 'click', (e: any) => {
        const lat = e.latLng.getLat()
        const lng = e.latLng.getLng()
        marker.setPosition(e.latLng)
        setSelectedPos({ lat, lng })
        reverseGeocode(lat, lng)
      })
    }

    if (window.kakao?.maps) init()
    else setTimeout(init, 500)
  }, [step, userLocation])

  const reverseGeocode = (lat: number, lng: number) => {
    if (!window.kakao?.maps?.services) return
    const geocoder = new window.kakao.maps.services.Geocoder()
    geocoder.coord2Address(lng, lat, (result: any[], status: string) => {
      if (status === window.kakao.maps.services.Status.OK) {
        const road = result[0]?.road_address?.address_name
        const jibun = result[0]?.address?.address_name
        setAddress(road ?? jibun ?? '')
        setSelectedPos({ lat, lng })
      }
    })
  }

  const handleAddressSearch = () => {
    if (!searchQuery.trim() || !window.kakao?.maps?.services) return
    const places = new window.kakao.maps.services.Places()
    places.keywordSearch(searchQuery, (result: any[], status: string) => {
      if (status === window.kakao.maps.services.Status.OK && mapRef.current && markerRef.current) {
        const lat = parseFloat(result[0].y)
        const lng = parseFloat(result[0].x)
        const pos = new window.kakao.maps.LatLng(lat, lng)
        mapRef.current.setCenter(pos)
        markerRef.current.setPosition(pos)
        setSelectedPos({ lat, lng })
        setAddress(result[0].road_address_name || result[0].address_name)
        setDuplicateWarning(false)
      }
    })
  }

  const handleSubmit = async () => {
    if (!selectedPos || !selectedType || !address) return
    if (!user) {
      alert('로그인이 필요합니다.')
      return
    }
    setSubmitting(true)
    try {
      const operatingHours = allDay
        ? Object.fromEntries(DAYS.map((d) => [d, '00:00-24:00']))
        : hours
      const zone = await submitZone({
        type: selectedType,
        lat: selectedPos.lat,
        lng: selectedPos.lng,
        address,
        address_detail: addressDetail || undefined,
        description: description || undefined,
        name: name || undefined,
        operating_hours: Object.keys(operatingHours).length > 0 ? operatingHours : undefined,
        temporary_end_date: selectedType === 'ENFORCEMENT_ZONE' && tempEndDate ? tempEndDate : undefined,
        submitted_by: user.id,
      })
      // 사진 업로드
      if (photos.length > 0) {
        await Promise.all(
          photos.map((dataUri, i) => uploadZonePhoto(zone.id, user.id, dataUri, i === 0))
        )
      }
      alert('등록 요청이 접수됐습니다. 검토 후 게시됩니다.')
      router.push('/map')
    } catch (err) {
      console.error('등록 오류:', err)
      alert('등록 중 오류가 발생했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  const canGoNext = step === 1
    ? selectedPos !== null
    : step === 2
    ? selectedType !== null
    : true

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* 헤더 */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 flex items-center px-4 py-3 gap-3">
        <button onClick={() => step > 1 ? setStep((s) => (s - 1) as 1 | 2 | 3) : router.back()} className="p-1 -ml-1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <h1 className="flex-1 font-semibold text-base">흡연구역 등록</h1>
        <span className="text-sm text-gray-400">{step} / 3</span>
      </div>

      {/* 진행 바 */}
      <div className="h-1 bg-gray-100">
        <div
          className="h-full bg-blue-500 transition-all duration-300"
          style={{ width: `${(step / 3) * 100}%` }}
        />
      </div>

      <div className="flex-1 flex flex-col">
        {/* STEP 1: 위치 선택 */}
        {step === 1 && (
          <div className="flex flex-col flex-1">
            <div className="px-4 py-4">
              <p className="font-semibold text-gray-800 mb-1">1. 위치를 선택해주세요</p>
              <p className="text-xs text-gray-400">지도를 탭하거나 주소를 검색하세요</p>
            </div>

            <div className="flex gap-2 px-4 mb-3">
              <button
                onClick={handleLocateMe}
                disabled={locating}
                className="shrink-0 w-10 h-10 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-center disabled:opacity-50"
                title="현재 위치"
              >
                {locating ? (
                  <span className="w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="3" fill="#3b82f6" />
                    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
              </button>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddressSearch()}
                placeholder="주소 또는 장소 검색..."
                className="flex-1 border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none"
              />
              <button
                onClick={handleAddressSearch}
                className="px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl"
              >
                검색
              </button>
            </div>

            {duplicateWarning && (
              <div className="mx-4 mb-3 bg-yellow-50 border border-yellow-200 rounded-xl px-3 py-2.5 text-xs text-yellow-700">
                ⚠️ 반경 30m 내에 이미 등록된 구역이 있습니다.
              </div>
            )}

            <div ref={mapContainerRef} className="flex-1" style={{ minHeight: 300 }} />

            {address && (
              <div className="px-4 py-3 bg-gray-50 border-t border-gray-100">
                <p className="text-xs text-gray-500">선택된 위치</p>
                <p className="text-sm font-medium text-gray-800 mt-0.5">{address}</p>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: 타입 선택 */}
        {step === 2 && (
          <div className="flex-1 px-4 py-4">
            <p className="font-semibold text-gray-800 mb-1">2. 흡연구역 유형을 선택해주세요</p>
            <p className="text-xs text-gray-400 mb-4">가장 잘 맞는 유형을 선택하세요</p>

            <div className="grid grid-cols-2 gap-3">
              {ZONE_TYPES.map(({ type, desc }) => {
                const meta = ZONE_TYPE_META[type]
                const selected = selectedType === type
                return (
                  <button
                    key={type}
                    onClick={() => setSelectedType(type)}
                    className={`flex flex-col items-center gap-2 p-4 rounded-2xl border-2 transition-all ${
                      selected ? 'border-blue-500 bg-blue-50' : 'border-gray-100 bg-gray-50'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-full flex items-center justify-center text-2xl"
                      style={{ backgroundColor: meta.bgColor }}
                    >
                      {meta.emoji}
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-semibold text-gray-800">{meta.label}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{desc}</p>
                    </div>
                    {selected && (
                      <div className="absolute top-2 right-2 w-5 h-5 bg-blue-500 rounded-full flex items-center justify-center">
                        <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                          <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
                        </svg>
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {/* STEP 3: 상세 정보 */}
        {step === 3 && (
          <div className="flex-1 px-4 py-4 overflow-y-auto space-y-5">
            <p className="font-semibold text-gray-800">3. 상세 정보 입력</p>

            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">구역 이름 (선택)</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="예: 강남역 2번출구 흡연부스"
                className="w-full border border-gray-200 rounded-xl px-3 py-3 text-sm outline-none focus:border-blue-400"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">상세 위치 설명 (선택)</label>
              <input
                type="text"
                value={addressDetail}
                onChange={(e) => setAddressDetail(e.target.value)}
                placeholder="예: 출구 나와서 오른쪽 건물 옆"
                className="w-full border border-gray-200 rounded-xl px-3 py-3 text-sm outline-none focus:border-blue-400"
              />
            </div>

            <div>
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">추가 설명 (선택)</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="이용 시 참고할 내용을 자유롭게 입력해주세요"
                rows={3}
                className="w-full border border-gray-200 rounded-xl px-3 py-3 text-sm outline-none focus:border-blue-400 resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-gray-500">운영 시간</label>
                <button
                  onClick={() => setAllDay((v) => !v)}
                  className={`text-xs px-3 py-1 rounded-full border transition-colors ${
                    allDay ? 'bg-blue-600 text-white border-blue-600' : 'text-gray-600 border-gray-200'
                  }`}
                >
                  24시간
                </button>
              </div>
              {!allDay && (
                <div className="space-y-2">
                  {DAYS.map((day) => (
                    <div key={day} className="flex items-center gap-3">
                      <span className="text-sm text-gray-500 w-4">{day}</span>
                      <input
                        type="text"
                        placeholder="09:00-22:00"
                        value={hours[day] ?? ''}
                        onChange={(e) => setHours((h) => ({ ...h, [day]: e.target.value }))}
                        className="flex-1 border border-gray-200 rounded-lg px-2.5 py-2 text-sm outline-none"
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {selectedType === 'ENFORCEMENT_ZONE' && (
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1.5 block">임시 운영 종료일</label>
                <input
                  type="date"
                  value={tempEndDate}
                  onChange={(e) => setTempEndDate(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-3 text-sm outline-none"
                />
              </div>
            )}

            {/* 사진 */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-medium text-gray-500">사진 (최대 5장, 선택)</label>
                <span className="text-xs text-gray-400">{photos.length}/5</span>
              </div>
              <div className="flex gap-2 flex-wrap">
                {photos.map((uri, i) => (
                  <div key={i} className="relative w-20 h-20">
                    <img src={uri} alt="" className="w-full h-full object-cover rounded-xl" />
                    <button
                      onClick={() => setPhotos((p) => p.filter((_, j) => j !== i))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-gray-800 text-white rounded-full text-xs flex items-center justify-center"
                    >
                      ✕
                    </button>
                    {i === 0 && (
                      <span className="absolute bottom-1 left-1 text-[9px] bg-blue-600 text-white px-1 rounded">대표</span>
                    )}
                  </div>
                ))}
                {photos.length < 5 && (
                  <button
                    onClick={handlePickPhotos}
                    className="w-20 h-20 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center gap-1 text-gray-400 active:bg-gray-50"
                  >
                    <span className="text-2xl leading-none">+</span>
                    <span className="text-[10px]">사진 추가</span>
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />
            </div>
          </div>
        )}
      </div>

      {/* 하단 버튼 */}
      <div className="px-4 py-4 border-t border-gray-100 bg-white">
        {step < 3 ? (
          <button
            onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
            disabled={!canGoNext}
            className="w-full py-4 bg-blue-600 text-white font-semibold rounded-2xl disabled:opacity-40 active:scale-[0.98] transition-transform"
          >
            다음
          </button>
        ) : (
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-4 bg-blue-600 text-white font-semibold rounded-2xl disabled:opacity-40 active:scale-[0.98] transition-transform"
          >
            {submitting ? '등록 중...' : '제출하기 — 검토 후 등록됩니다'}
          </button>
        )}
      </div>
    </div>
  )
}
