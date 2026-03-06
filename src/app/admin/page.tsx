'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SmokingZone, ZoneReport, ZONE_TYPE_META, ZONE_STATUS_META, ZoneStatus } from '@/types'
import { supabase } from '@/lib/supabase'
import { useAppStore } from '@/lib/store'

type Tab = 'pending' | 'reports' | 'all'

const REJECT_REASONS = [
  '위치 정보가 불명확합니다',
  '이미 등록된 구역과 중복됩니다',
  '부적절한 사진이 포함됩니다',
  '흡연구역으로 보기 어렵습니다',
]

export default function AdminPage() {
  const router = useRouter()
  const { user } = useAppStore()
  const [tab, setTab] = useState<Tab>('pending')
  const [pendingZones, setPendingZones] = useState<SmokingZone[]>([])
  const [reports, setReports] = useState<(ZoneReport & { zone_name?: string })[]>([])
  const [allZones, setAllZones] = useState<SmokingZone[]>([])
  const [loading, setLoading] = useState(true)
  const [rejectTarget, setRejectTarget] = useState<string | null>(null)
  const [rejectReasons, setRejectReasons] = useState<Set<string>>(new Set())
  const [rejectNote, setRejectNote] = useState('')

  useEffect(() => {
    if (user?.role !== 'admin') { router.push('/'); return }
    loadData()
  }, [user]) // eslint-disable-line react-hooks/exhaustive-deps

  const loadData = async () => {
    setLoading(true)
    const [pendingRes, reportsRes, allRes] = await Promise.all([
      supabase.from('smoking_zones').select('*, zone_photos(url, is_primary), submitter:users!submitted_by(nickname, trust_score)').eq('status', 'PENDING').order('created_at', { ascending: false }),
      supabase.from('zone_reports').select('*, smoking_zones(name, address)').eq('status', 'PENDING').order('created_at', { ascending: false }).limit(50),
      supabase.from('smoking_zones').select('*').order('created_at', { ascending: false }).limit(100),
    ])
    setPendingZones(pendingRes.data ?? [])
    setReports(reportsRes.data?.map((r: any) => ({
      ...r,
      zone_name: r.smoking_zones?.name ?? r.smoking_zones?.address,
    })) ?? [])
    setAllZones(allRes.data ?? [])
    setLoading(false)
  }

  const approve = async (zoneId: string) => {
    await supabase.from('smoking_zones').update({
      status: 'ACTIVE',
      approved_by: user!.id,
      approved_at: new Date().toISOString(),
    }).eq('id', zoneId)
    setPendingZones((z) => z.filter((x) => x.id !== zoneId))
  }

  const reject = async (zoneId: string) => {
    const reasons = Array.from(rejectReasons).join(', ') + (rejectNote ? ` / ${rejectNote}` : '')
    await supabase.from('smoking_zones').update({ status: 'CLOSED' }).eq('id', zoneId)
    // 실제로는 반려 테이블에 기록하고 알림 발송
    console.log('반려 사유:', reasons)
    setRejectTarget(null)
    setRejectReasons(new Set())
    setRejectNote('')
    setPendingZones((z) => z.filter((x) => x.id !== zoneId))
  }

  const updateZoneStatus = async (zoneId: string, status: ZoneStatus) => {
    await supabase.from('smoking_zones').update({ status }).eq('id', zoneId)
    setAllZones((z) => z.map((x) => x.id === zoneId ? { ...x, status } : x))
  }

  const handleReport = async (reportId: string, action: 'ACCEPTED' | 'REJECTED') => {
    await supabase.from('zone_reports').update({ status: action, handled_by: user!.id }).eq('id', reportId)
    setReports((r) => r.filter((x) => x.id !== reportId))
  }

  if (!user || user.role !== 'admin') return null

  const REPORT_TYPE_LABEL: Record<string, string> = {
    STILL_EXISTS: '아직 있어요',
    CLOSED: '없어졌어요',
    INFO_WRONG: '정보 오류',
    PHOTO_WRONG: '사진 오류',
    INAPPROPRIATE: '부적절',
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-10">
      {/* 헤더 */}
      <div className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => router.push('/my')} className="p-1 -ml-1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <h1 className="font-bold text-base">관리자 패널</h1>
      </div>

      {/* 탭 */}
      <div className="bg-white border-b border-gray-100 flex">
        {([
          { key: 'pending', label: `대기중 (${pendingZones.length})` },
          { key: 'reports', label: `제보 (${reports.length})` },
          { key: 'all', label: '전체 구역' },
        ] as { key: Tab; label: string }[]).map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
              tab === key ? 'text-blue-600 border-blue-600' : 'text-gray-400 border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="w-8 h-8 border-3 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="px-4 py-4 space-y-3">
          {/* 대기 중인 등록 */}
          {tab === 'pending' && (
            pendingZones.length === 0 ? (
              <p className="text-center text-gray-400 py-8 text-sm">대기 중인 등록이 없습니다.</p>
            ) : (
              pendingZones.map((zone: any) => {
                const typeMeta = ZONE_TYPE_META[zone.type as keyof typeof ZONE_TYPE_META]
                const primaryPhoto = zone.zone_photos?.find((p: any) => p.is_primary)?.url ?? zone.zone_photos?.[0]?.url
                return (
                  <div key={zone.id} className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0" style={{ backgroundColor: typeMeta.bgColor }}>
                        {typeMeta.emoji}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-800 truncate">{zone.name ?? zone.address}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{typeMeta.label}</p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          등록자: {zone.submitter?.nickname ?? '알 수 없음'} (신뢰도 {zone.submitter?.trust_score ?? 0}점)
                        </p>
                      </div>
                    </div>

                    {zone.address_detail && (
                      <p className="text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">{zone.address_detail}</p>
                    )}

                    {primaryPhoto && (
                      <img src={primaryPhoto} alt="사진" className="w-full h-32 object-cover rounded-xl" />
                    )}

                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => approve(zone.id)}
                        className="flex-1 py-2.5 bg-green-500 text-white text-sm font-semibold rounded-xl active:scale-95 transition-transform"
                      >
                        ✅ 승인
                      </button>
                      <button
                        onClick={() => setRejectTarget(zone.id)}
                        className="flex-1 py-2.5 bg-red-50 text-red-600 text-sm font-semibold rounded-xl border border-red-100 active:scale-95 transition-transform"
                      >
                        ❌ 반려
                      </button>
                    </div>
                  </div>
                )
              })
            )
          )}

          {/* 제보 처리 */}
          {tab === 'reports' && (
            reports.length === 0 ? (
              <p className="text-center text-gray-400 py-8 text-sm">처리할 제보가 없습니다.</p>
            ) : (
              reports.map((report) => (
                <div key={report.id} className="bg-white rounded-2xl shadow-sm p-4 space-y-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        report.report_type === 'STILL_EXISTS' ? 'bg-green-100 text-green-700' :
                        report.report_type === 'CLOSED' ? 'bg-red-100 text-red-700' :
                        'bg-orange-100 text-orange-700'
                      }`}>
                        {REPORT_TYPE_LABEL[report.report_type] ?? report.report_type}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-gray-800 mt-1.5">{report.zone_name ?? '구역'}</p>
                    {report.detail && (
                      <p className="text-xs text-gray-500 mt-1 bg-gray-50 rounded-lg px-3 py-2">{report.detail}</p>
                    )}
                    <p className="text-xs text-gray-400 mt-1">{new Date(report.created_at).toLocaleDateString('ko-KR')}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleReport(report.id, 'ACCEPTED')}
                      className="flex-1 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl active:scale-95"
                    >
                      처리 완료
                    </button>
                    <button
                      onClick={() => handleReport(report.id, 'REJECTED')}
                      className="flex-1 py-2.5 bg-gray-100 text-gray-600 text-sm font-semibold rounded-xl active:scale-95"
                    >
                      무시
                    </button>
                  </div>
                </div>
              ))
            )
          )}

          {/* 전체 구역 */}
          {tab === 'all' && (
            allZones.map((zone) => {
              const typeMeta = ZONE_TYPE_META[zone.type]
              const statusMeta = ZONE_STATUS_META[zone.status]
              return (
                <div key={zone.id} className="bg-white rounded-xl shadow-sm p-3 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full flex items-center justify-center text-lg shrink-0" style={{ backgroundColor: typeMeta.bgColor }}>
                    {typeMeta.emoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{zone.name ?? zone.address}</p>
                    <p className="text-xs mt-0.5 font-medium" style={{ color: statusMeta.color }}>{statusMeta.label}</p>
                  </div>
                  <select
                    value={zone.status}
                    onChange={(e) => updateZoneStatus(zone.id, e.target.value as ZoneStatus)}
                    className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 outline-none bg-white"
                  >
                    {(['ACTIVE', 'INFO_DISPUTED', 'CLOSED', 'PENDING', 'RELOCATED', 'TEMPORARY_ACTIVE'] as ZoneStatus[]).map((s) => (
                      <option key={s} value={s}>{ZONE_STATUS_META[s].label}</option>
                    ))}
                  </select>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* 반려 모달 */}
      {rejectTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-end z-50">
          <div className="bg-white w-full max-w-[430px] mx-auto rounded-t-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-800">반려 사유 선택</h3>
              <button onClick={() => setRejectTarget(null)} className="text-gray-400">✕</button>
            </div>
            <p className="text-xs text-gray-500 mb-3">등록자에게 전달됩니다.</p>
            <div className="space-y-2 mb-4">
              {REJECT_REASONS.map((reason) => (
                <button
                  key={reason}
                  onClick={() => setRejectReasons((prev) => {
                    const next = new Set(prev)
                    if (next.has(reason)) next.delete(reason)
                    else next.add(reason)
                    return next
                  })}
                  className={`w-full text-left text-sm px-3 py-2.5 rounded-xl border transition-colors ${
                    rejectReasons.has(reason)
                      ? 'border-red-300 bg-red-50 text-red-700'
                      : 'border-gray-100 text-gray-700'
                  }`}
                >
                  {rejectReasons.has(reason) ? '✓ ' : ''}{reason}
                </button>
              ))}
            </div>
            <textarea
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="추가 메시지 (선택)"
              rows={2}
              className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm outline-none resize-none mb-4"
            />
            <button
              onClick={() => reject(rejectTarget)}
              className="w-full py-3.5 bg-red-500 text-white font-semibold rounded-2xl active:scale-[0.98] transition-transform"
            >
              반려 전송
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
