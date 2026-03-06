'use client'

import { useState, useEffect, use } from 'react'
import { useRouter } from 'next/navigation'
import { ZoneType, ZONE_TYPE_META } from '@/types'
import { getZoneById, updateZone } from '@/lib/supabase'
import { useAppStore } from '@/lib/store'

interface PageProps {
  params: Promise<{ id: string }>
}

const DAYS = ['월', '화', '수', '목', '금', '토', '일']

const ZONE_TYPES: ZoneType[] = [
  'OFFICIAL_BOOTH', 'E_CIGARETTE_ONLY', 'INDOOR_ROOM',
  'OUTDOOR_DESIGNATED', 'UNOFFICIAL', 'ENFORCEMENT_ZONE', 'PRIVATE_FACILITY',
]

export default function EditZonePage({ params }: PageProps) {
  const { id } = use(params)
  const router = useRouter()
  const { user } = useAppStore()

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const [name, setName] = useState('')
  const [type, setType] = useState<ZoneType>('OFFICIAL_BOOTH')
  const [addressDetail, setAddressDetail] = useState('')
  const [description, setDescription] = useState('')
  const [allDay, setAllDay] = useState(false)
  const [hours, setHours] = useState<Record<string, string>>({})
  const [tempEndDate, setTempEndDate] = useState('')

  useEffect(() => {
    getZoneById(id).then((zone) => {
      if (!zone) return
      // 본인 또는 관리자만 수정 가능
      if (zone.submitted_by !== user?.id && user?.role !== 'admin') {
        router.replace(`/zone/${id}`)
        return
      }
      setName(zone.name ?? '')
      setType(zone.type)
      setAddressDetail(zone.address_detail ?? '')
      setDescription(zone.description ?? '')
      setTempEndDate(zone.temporary_end_date ?? '')
      if (zone.operating_hours) {
        const vals = Object.values(zone.operating_hours as Record<string, string>)
        const is24h = vals.length > 0 && vals.every((v) => v === '00:00-24:00')
        setAllDay(is24h)
        if (!is24h) setHours(zone.operating_hours as Record<string, string>)
      }
    }).catch(console.error).finally(() => setLoading(false))
  }, [id, user, router])

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const operatingHours = allDay
        ? Object.fromEntries(DAYS.map((d) => [d, '00:00-24:00']))
        : hours
      await updateZone(id, {
        name: name || undefined,
        type,
        address_detail: addressDetail || undefined,
        description: description || undefined,
        operating_hours: Object.keys(operatingHours).length > 0 ? operatingHours : undefined,
        temporary_end_date: type === 'ENFORCEMENT_ZONE' && tempEndDate ? tempEndDate : undefined,
      })
      router.push(`/zone/${id}`)
    } catch (err) {
      console.error(err)
      alert('수정 중 오류가 발생했습니다.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 flex items-center px-4 py-3 gap-3">
        <button onClick={() => router.back()} className="p-1 -ml-1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <h1 className="flex-1 font-semibold text-base">구역 정보 수정</h1>
      </div>

      <div className="flex-1 px-4 py-5 space-y-5 overflow-y-auto">
        {/* 이름 */}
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

        {/* 유형 */}
        <div>
          <label className="text-xs font-medium text-gray-500 mb-2 block">흡연구역 유형</label>
          <div className="grid grid-cols-3 gap-2">
            {ZONE_TYPES.map((t) => {
              const meta = ZONE_TYPE_META[t]
              return (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border-2 transition-all ${
                    type === t ? 'border-blue-500 bg-blue-50' : 'border-gray-100 bg-gray-50'
                  }`}
                >
                  <span className="text-xl">{meta.emoji}</span>
                  <span className="text-[10px] font-medium text-gray-700 text-center leading-tight">{meta.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 상세 위치 */}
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

        {/* 설명 */}
        <div>
          <label className="text-xs font-medium text-gray-500 mb-1.5 block">추가 설명 (선택)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="이용 시 참고할 내용"
            rows={3}
            className="w-full border border-gray-200 rounded-xl px-3 py-3 text-sm outline-none focus:border-blue-400 resize-none"
          />
        </div>

        {/* 운영 시간 */}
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

        {/* 임시 종료일 */}
        {type === 'ENFORCEMENT_ZONE' && (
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
      </div>

      <div className="px-4 py-4 border-t border-gray-100 bg-white">
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full py-4 bg-blue-600 text-white font-semibold rounded-2xl disabled:opacity-40 active:scale-[0.98] transition-transform"
        >
          {submitting ? '저장 중...' : '저장하기'}
        </button>
      </div>
    </div>
  )
}
