'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { BottomNav } from '@/components/ui/BottomNav'
import { ZoneCard } from '@/components/zone/ZoneCard'
import { SmokingZone } from '@/types'
import { supabase, deleteZone } from '@/lib/supabase'
import { useAppStore } from '@/lib/store'

const TRUST_GRADES = [
  { min: 0, max: 19, label: '새내기', color: '#9ca3af' },
  { min: 20, max: 49, label: '탐험가', color: '#f59e0b' },
  { min: 50, max: 99, label: '길잡이', color: '#3b82f6' },
  { min: 100, max: Infinity, label: '베테랑', color: '#8b5cf6' },
]

function getTrustGrade(score: number) {
  return TRUST_GRADES.find((g) => score >= g.min && score <= g.max) ?? TRUST_GRADES[0]
}

export default function MyPage() {
  const router = useRouter()
  const { user, setUser } = useAppStore()
  const [myZones, setMyZones] = useState<SmokingZone[]>([])
  const [reportCount, setReportCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'zones' | 'reports'>('zones')

  useEffect(() => {
    if (!user) { setLoading(false); return }

    Promise.all([
      supabase.from('smoking_zones').select('*').eq('submitted_by', user.id).order('created_at', { ascending: false }),
      supabase.from('zone_reports').select('id', { count: 'exact' }).eq('reporter_id', user.id),
    ]).then(([zonesRes, reportsRes]) => {
      setMyZones(zonesRes.data ?? [])
      setReportCount(reportsRes.count ?? 0)
    }).finally(() => setLoading(false))
  }, [user])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
    router.push('/')
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="flex-1 flex flex-col items-center justify-center px-6 gap-4">
          <div className="text-5xl">🗺️</div>
          <h2 className="text-xl font-bold text-gray-800">로그인이 필요해요</h2>
          <p className="text-sm text-gray-500 text-center">
            흡연구역 등록, 제보, 즐겨찾기를<br />이용하려면 로그인이 필요합니다.
          </p>
          <button
            onClick={() => router.push('/login')}
            className="mt-2 w-full max-w-xs py-4 bg-blue-600 text-white font-semibold rounded-2xl active:scale-[0.98] transition-transform"
          >
            로그인
          </button>
        </div>
        <BottomNav />
      </div>
    )
  }

  const grade = getTrustGrade(user.trust_score)

  return (
    <div className="min-h-screen pb-20">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-4 py-4">
        <h1 className="font-bold text-lg">내 정보</h1>
        {user.role === 'admin' && (
          <Link href="/admin" className="text-xs bg-red-50 text-red-600 font-semibold px-3 py-1.5 rounded-full">
            관리자
          </Link>
        )}
      </div>

      {/* 프로필 카드 */}
      <div className="mx-4 bg-gray-50 rounded-2xl p-5 mb-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
            {user.nickname.charAt(0)}
          </div>
          <div>
            <p className="font-bold text-gray-900 text-lg">{user.nickname}</p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span
                className="text-xs font-semibold px-2 py-0.5 rounded-full text-white"
                style={{ backgroundColor: grade.color }}
              >
                {grade.label}
              </span>
              <span className="text-xs text-gray-500">신뢰도 {user.trust_score}점</span>
            </div>
          </div>
        </div>

        {/* 신뢰도 바 */}
        <div className="mt-4">
          <div className="flex justify-between text-[10px] text-gray-400 mb-1">
            <span>새내기</span><span>탐험가</span><span>길잡이</span><span>베테랑</span>
          </div>
          <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.min((user.trust_score / 100) * 100, 100)}%`,
                backgroundColor: grade.color,
              }}
            />
          </div>
        </div>
      </div>

      {/* 통계 */}
      <div className="mx-4 grid grid-cols-3 gap-3 mb-5">
        {[
          { label: '등록한 구역', value: myZones.length, unit: '곳' },
          { label: '제보 횟수', value: reportCount, unit: '회' },
          { label: '정확한 제보', value: user.accurate_report_count, unit: '회' },
        ].map(({ label, value, unit }) => (
          <div key={label} className="bg-gray-50 rounded-xl p-3 text-center">
            <p className="text-2xl font-bold text-gray-800">{value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{unit}</p>
            <p className="text-[10px] text-gray-500">{label}</p>
          </div>
        ))}
      </div>

      {/* 탭 */}
      <div className="flex border-b border-gray-100 mx-4 mb-4">
        {(['zones', 'reports'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 text-sm py-2.5 font-medium border-b-2 transition-colors ${
              tab === t ? 'text-blue-600 border-blue-600' : 'text-gray-400 border-transparent'
            }`}
          >
            {t === 'zones' ? '내가 등록한 구역' : '즐겨찾기'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-8">
          <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : tab === 'zones' ? (
        myZones.length === 0 ? (
          <div className="text-center py-10 text-gray-400">
            <p className="text-3xl mb-2">📍</p>
            <p className="text-sm">아직 등록한 구역이 없어요.</p>
            <button
              onClick={() => router.push('/register')}
              className="mt-3 text-blue-600 text-sm font-medium"
            >
              첫 번째 구역 등록하기 →
            </button>
          </div>
        ) : (
          <div>
            {myZones.map((zone) => (
              <div key={zone.id} className="relative">
                <ZoneCard zone={zone} />
                <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                  {zone.status === 'PENDING' && (
                    <span className="text-[10px] bg-yellow-100 text-yellow-700 font-semibold px-2 py-0.5 rounded-full">
                      검토중
                    </span>
                  )}
                  <button
                    onClick={() => router.push(`/zone/${zone.id}/edit`)}
                    className="text-[11px] bg-blue-50 text-blue-600 font-semibold px-2 py-1 rounded-lg"
                  >
                    수정
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm('이 구역을 삭제하시겠습니까?')) return
                      try {
                        await deleteZone(zone.id)
                        setMyZones((z) => z.filter((x) => x.id !== zone.id))
                      } catch { alert('삭제 중 오류가 발생했습니다.') }
                    }}
                    className="text-[11px] bg-red-50 text-red-600 font-semibold px-2 py-1 rounded-lg"
                  >
                    삭제
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="text-center py-10 text-gray-400">
          <p className="text-3xl mb-2">♡</p>
          <p className="text-sm">즐겨찾기한 구역이 없어요.</p>
        </div>
      )}

      {/* 로그아웃 */}
      <div className="mx-4 mt-6">
        <button
          onClick={handleLogout}
          className="w-full py-3 text-gray-400 text-sm border border-gray-100 rounded-xl"
        >
          로그아웃
        </button>
      </div>

      <BottomNav />
    </div>
  )
}
