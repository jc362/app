import { ZoneStatus } from '@/types'

interface Props {
  status: ZoneStatus
}

export function StatusBanner({ status }: Props) {
  if (status === 'INFO_DISPUTED') {
    return (
      <div className="bg-orange-50 border-l-4 border-orange-400 px-4 py-3 mx-4 my-2 rounded-r-lg">
        <p className="text-sm font-semibold text-orange-700">⚠️ 정보 오류 의심</p>
        <p className="text-xs text-orange-600 mt-0.5">
          다수의 사용자가 이 정보가 잘못됐다고 신고했습니다. 방문 전 확인을 권장합니다.
        </p>
      </div>
    )
  }

  if (status === 'CLOSED') {
    return (
      <div className="bg-red-50 border-l-4 border-red-500 px-4 py-3 mx-4 my-2 rounded-r-lg">
        <p className="text-sm font-semibold text-red-700">❌ 폐쇄된 구역</p>
        <p className="text-xs text-red-600 mt-0.5">
          다수의 사용자가 이 구역이 없어졌다고 신고했습니다.
        </p>
      </div>
    )
  }

  if (status === 'PENDING') {
    return (
      <div className="bg-yellow-50 border-l-4 border-yellow-400 px-4 py-3 mx-4 my-2 rounded-r-lg">
        <p className="text-sm font-semibold text-yellow-700">🔍 검토 중</p>
        <p className="text-xs text-yellow-600 mt-0.5">아직 검토가 완료되지 않은 구역입니다.</p>
      </div>
    )
  }

  return null
}
