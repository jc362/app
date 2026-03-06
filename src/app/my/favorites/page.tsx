'use client'

import { useRouter } from 'next/navigation'
import { BottomNav } from '@/components/ui/BottomNav'

export default function FavoritesPage() {
  const router = useRouter()

  return (
    <div className="min-h-screen bg-white pb-20">
      {/* 헤더 */}
      <div className="sticky top-0 z-20 bg-white border-b border-gray-100 flex items-center px-4 py-3 gap-3">
        <button onClick={() => router.back()} className="text-gray-700 p-1 -ml-1">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <h1 className="flex-1 font-semibold text-base text-gray-900">즐겨찾기</h1>
      </div>

      {/* 빈 상태 */}
      <div className="flex flex-col items-center justify-center py-24 px-6 text-center">
        <div className="text-5xl mb-4">❤️</div>
        <p className="font-semibold text-gray-700 mb-2">즐겨찾기한 구역이 없어요</p>
        <p className="text-sm text-gray-400 mb-6">흡연구역 상세 페이지에서<br />즐겨찾기를 추가할 수 있어요</p>
        <button
          onClick={() => router.push('/map')}
          className="px-6 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-full active:scale-95 transition-transform"
        >
          지도에서 찾기
        </button>
      </div>

      <BottomNav />
    </div>
  )
}
