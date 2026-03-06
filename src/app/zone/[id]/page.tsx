'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { SmokingZone, ZoneReview, ZonePhoto, ZONE_TYPE_META, ZONE_STATUS_META, ReportType } from '@/types'
import { getZoneById, submitReport, deleteZone } from '@/lib/supabase'
import { StatusBanner } from '@/components/ui/StatusBanner'
import { useAppStore } from '@/lib/store'

interface PageProps {
  params: Promise<{ id: string }>
}

const REPORT_TYPES: { type: ReportType; label: string; emoji: string; positive: boolean }[] = [
  { type: 'STILL_EXISTS', label: '아직 있어요', emoji: '✅', positive: true },
  { type: 'CLOSED', label: '없어졌어요', emoji: '❌', positive: false },
  { type: 'INFO_WRONG', label: '정보가 틀려요', emoji: '⚠️', positive: false },
]

export default function ZoneDetailPage({ params }: PageProps) {
  const { id } = use(params)
  const router = useRouter()
  const { user } = useAppStore()
  const [zone, setZone] = useState<(SmokingZone & { zone_photos: ZonePhoto[]; zone_reviews: ZoneReview[] }) | null>(null)
  const [loading, setLoading] = useState(true)
  const [photoIndex, setPhotoIndex] = useState(0)
  const [reporting, setReporting] = useState(false)
  const [reported, setReported] = useState<ReportType | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    getZoneById(id)
      .then(setZone)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [id])

  const handleReport = async (reportType: ReportType) => {
    if (!user) {
      alert('로그인이 필요합니다.')
      return
    }
    setReporting(true)
    try {
      await submitReport(id, user.id, reportType)
      setReported(reportType)
    } catch {
      alert('제보 중 오류가 발생했습니다.')
    } finally {
      setReporting(false)
    }
  }

  const openMapApp = (app: 'kakao' | 'naver') => {
    if (!zone) return
    const { lat, lng, name, address } = zone
    const label = encodeURIComponent(name ?? address)
    const url =
      app === 'kakao'
        ? `https://map.kakao.com/link/map/${label},${lat},${lng}`
        : `https://map.naver.com/v5/search/${encodeURIComponent(name ?? address)}?c=${lng},${lat},15,0,0,0,dh`
    window.open(url, '_blank')
  }

  const handleDelete = async () => {
    if (!confirm('이 흡연구역을 삭제하시겠습니까?')) return
    try {
      await deleteZone(id)
      router.replace('/map')
    } catch {
      alert('삭제 중 오류가 발생했습니다.')
    }
  }

  const isOwnerOrAdmin = zone && user && (zone.submitted_by === user.id || user.role === 'admin')

  const lastConfirmedText = () => {
    if (!zone?.last_confirmed_at) return null
    const days = Math.floor((Date.now() - new Date(zone.last_confirmed_at).getTime()) / 86400000)
    if (days === 0) return '오늘'
    if (days === 1) return '어제'
    return `${days}일 전`
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!zone) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <p className="text-gray-500">구역 정보를 찾을 수 없습니다.</p>
        <button onClick={() => router.back()} className="text-blue-600 text-sm">돌아가기</button>
      </div>
    )
  }

  const typeMeta = ZONE_TYPE_META[zone.type]
  const statusMeta = ZONE_STATUS_META[zone.status]
  const photos = zone.zone_photos ?? []
  const reviews = zone.zone_reviews ?? []
  const confirmedText = lastConfirmedText()
  const isClosed = zone.status === 'CLOSED'

  return (
    <div className="min-h-screen bg-white pb-6">
      {/* 헤더 */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 flex items-center px-4 py-3 gap-3">
        <button onClick={() => router.back()} className="text-gray-700 p-1 -ml-1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <h1 className="flex-1 font-semibold text-base text-gray-900 truncate">
          {zone.name ?? zone.address}
        </h1>
        {isOwnerOrAdmin && (
          <div className="relative">
            <button onClick={() => setMenuOpen((v) => !v)} className="text-gray-400 p-1">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="5" r="1.5" fill="currentColor" />
                <circle cx="12" cy="12" r="1.5" fill="currentColor" />
                <circle cx="12" cy="19" r="1.5" fill="currentColor" />
              </svg>
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-8 z-40 bg-white rounded-xl shadow-xl border border-gray-100 py-1 w-32">
                  <button
                    onClick={() => { setMenuOpen(false); router.push(`/zone/${id}/edit`) }}
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    수정하기
                  </button>
                  <button
                    onClick={() => { setMenuOpen(false); handleDelete() }}
                    className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                  >
                    삭제하기
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* 상태 배너 */}
      <StatusBanner status={zone.status} />

      {/* 사진 */}
      <div className="relative bg-gray-100 aspect-video overflow-hidden" style={{ opacity: isClosed ? 0.5 : 1 }}>
        {photos.length > 0 ? (
          <>
            <img
              src={photos[photoIndex]?.url}
              alt="흡연구역 사진"
              className="w-full h-full object-cover"
            />
            {photos.length > 1 && (
              <>
                <button
                  onClick={() => setPhotoIndex((i) => Math.max(0, i - 1))}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/30 text-white rounded-full flex items-center justify-center"
                >‹</button>
                <button
                  onClick={() => setPhotoIndex((i) => Math.min(photos.length - 1, i + 1))}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/30 text-white rounded-full flex items-center justify-center"
                >›</button>
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-black/40 text-white text-xs px-2 py-0.5 rounded-full">
                  {photoIndex + 1} / {photos.length}
                </div>
              </>
            )}
          </>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm">
            <div className="text-center">
              <div className="text-4xl mb-2">{typeMeta.emoji}</div>
              <p>사진 없음</p>
            </div>
          </div>
        )}
        {isClosed && (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="bg-white rounded-2xl shadow-xl px-6 py-4 text-center mx-6">
              <p className="text-2xl mb-1">❌</p>
              <p className="font-bold text-gray-800">폐쇄된 구역</p>
              <p className="text-xs text-gray-500 mt-1">다수의 사용자가 없어졌다고 신고했습니다.</p>
            </div>
          </div>
        )}
      </div>

      {/* 기본 정보 */}
      <div className="px-4 pt-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span
              className="text-xs font-semibold px-2.5 py-1 rounded-full"
              style={{ backgroundColor: typeMeta.bgColor, color: typeMeta.color }}
            >
              {typeMeta.label}
            </span>
          </div>
          <span className="text-sm font-semibold" style={{ color: statusMeta.color }}>
            {statusMeta.label}
          </span>
        </div>

        {/* 주소 */}
        <div className="flex gap-3">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-gray-400 shrink-0 mt-0.5">
            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="currentColor" opacity="0.3" />
            <circle cx="12" cy="9" r="2.5" fill="currentColor" />
          </svg>
          <div>
            <p className="text-sm text-gray-800">{zone.address}</p>
            {zone.address_detail && (
              <p className="text-xs text-gray-500 mt-0.5">{zone.address_detail}</p>
            )}
          </div>
        </div>

        {/* 운영시간 */}
        {zone.operating_hours && Object.keys(zone.operating_hours).length > 0 && (
          <div className="flex gap-3">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" className="text-gray-400 shrink-0">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
              <path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <div className="text-sm">
              {Object.entries(zone.operating_hours).map(([day, hours]) => (
                <div key={day} className="flex gap-3 text-gray-700">
                  <span className="text-gray-400 w-6">{day}</span>
                  <span>{hours}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 마지막 확인 */}
        {confirmedText && (
          <p className="text-xs text-green-600 bg-green-50 px-3 py-2 rounded-lg">
            ✅ {confirmedText} 누군가 &quot;아직 있어요&quot; 확인했습니다
          </p>
        )}
        {zone.description && (
          <p className="text-sm text-gray-600 bg-gray-50 px-3 py-2 rounded-lg">{zone.description}</p>
        )}
      </div>

      {/* 제보 버튼 */}
      <div className="px-4 mt-5">
        <p className="text-sm font-semibold text-gray-700 mb-3">이 정보가 맞나요?</p>
        {reported ? (
          <div className="bg-blue-50 text-blue-700 text-sm text-center py-3 rounded-xl font-medium">
            제보해주셔서 감사합니다! 🙏
          </div>
        ) : (
          <div className="flex gap-2">
            {REPORT_TYPES.map(({ type, label, emoji }) => (
              <button
                key={type}
                onClick={() => handleReport(type)}
                disabled={reporting}
                className={`flex-1 flex flex-col items-center gap-1 py-3 rounded-xl border text-xs font-medium transition-colors active:scale-95 disabled:opacity-50 ${
                  type === 'STILL_EXISTS'
                    ? 'border-green-200 bg-green-50 text-green-700'
                    : type === 'CLOSED'
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-orange-200 bg-orange-50 text-orange-700'
                }`}
              >
                <span className="text-xl">{emoji}</span>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 길찾기 */}
      <div className="px-4 mt-4 flex gap-2">
        <button
          onClick={() => openMapApp('kakao')}
          className="flex-1 flex items-center justify-center gap-2 bg-yellow-400 text-yellow-900 font-semibold text-sm py-3 rounded-xl active:scale-95 transition-transform"
        >
          🗺 카카오맵
        </button>
        <button
          onClick={() => openMapApp('naver')}
          className="flex-1 flex items-center justify-center gap-2 bg-green-500 text-white font-semibold text-sm py-3 rounded-xl active:scale-95 transition-transform"
        >
          🗺 네이버맵
        </button>
      </div>

      {/* 리뷰 */}
      <div className="px-4 mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-gray-800">리뷰 ({reviews.length})</h2>
          {reviews.length > 0 && (
            <span className="text-sm text-gray-500">
              평균 ★ {(reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)}
            </span>
          )}
        </div>

        {reviews.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">아직 리뷰가 없어요.</p>
        ) : (
          <div className="space-y-3">
            {reviews.slice(0, 5).map((review) => (
              <div key={review.id} className="bg-gray-50 rounded-xl px-3 py-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-medium text-gray-700">{review.user_nickname ?? '익명'}</span>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span key={i} className={i < review.rating ? 'text-yellow-400' : 'text-gray-200'}>★</span>
                    ))}
                  </div>
                </div>
                <p className="text-sm text-gray-600">{review.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
