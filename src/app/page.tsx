'use client'

import { useRouter } from 'next/navigation'
import { BottomNav } from '@/components/ui/BottomNav'

const SHORTCUTS = [
  {
    label: '지도 보기',
    emoji: '🗺',
    href: '/map',
    color: 'bg-blue-50 text-blue-700 border-blue-100',
  },
  {
    label: '흡연구역 등록',
    emoji: '➕',
    href: '/register',
    color: 'bg-green-50 text-green-700 border-green-100',
  },
  {
    label: '즐겨찾기',
    emoji: '❤️',
    href: '/my/favorites',
    color: 'bg-red-50 text-red-700 border-red-100',
  },
  {
    label: '내 정보',
    emoji: '👤',
    href: '/my',
    color: 'bg-gray-50 text-gray-700 border-gray-100',
  },
]

export default function HomePage() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* 헤더 */}
      <div className="bg-white border-b border-gray-100 px-5 pt-10 pb-6">
        <p className="text-xs text-gray-400 mb-1">흡연지도</p>
        <h1 className="text-2xl font-bold text-gray-900">안녕하세요 👋</h1>
        <p className="text-sm text-gray-500 mt-1">가까운 흡연구역을 찾아보세요.</p>
      </div>

      {/* 바로가기 */}
      <div className="px-5 pt-6">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">바로가기</p>
        <div className="grid grid-cols-2 gap-3">
          {SHORTCUTS.map(({ label, emoji, href, color }) => (
            <button
              key={href}
              onClick={() => router.push(href)}
              className={`flex flex-col items-start gap-2 p-4 rounded-2xl border ${color} active:scale-95 transition-transform`}
            >
              <span className="text-2xl">{emoji}</span>
              <span className="text-sm font-semibold">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <BottomNav />
    </div>
  )
}
