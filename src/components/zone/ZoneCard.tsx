import Link from 'next/link'
import { SmokingZone, ZONE_TYPE_META, ZONE_STATUS_META } from '@/types'

interface Props {
  zone: SmokingZone
}

export function ZoneCard({ zone }: Props) {
  const typeMeta = ZONE_TYPE_META[zone.type]
  const statusMeta = ZONE_STATUS_META[zone.status]
  const isDisputed = zone.status === 'INFO_DISPUTED'

  return (
    <Link href={`/zone/${zone.id}`} className="block">
      <div className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 active:bg-gray-100 transition-colors border-b border-gray-100">
        {/* 타입 색상 인디케이터 */}
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 text-base"
          style={{ backgroundColor: typeMeta.bgColor }}
        >
          {typeMeta.emoji}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="font-medium text-sm text-gray-900 truncate">
              {zone.name ?? zone.address}
            </p>
            {isDisputed && (
              <span className="shrink-0 text-[10px] bg-orange-100 text-orange-600 font-semibold px-1.5 py-0.5 rounded-full">
                오류의심
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="text-xs text-gray-500">{typeMeta.label}</span>
            <span className="text-gray-300">·</span>
            <span className="text-xs font-medium" style={{ color: statusMeta.color }}>
              {statusMeta.label}
            </span>
          </div>
        </div>

        {/* 거리 */}
        {zone.distance_meters != null && (
          <div className="text-right shrink-0">
            <span className="text-xs text-gray-400">
              {zone.distance_meters < 1000
                ? `${Math.round(zone.distance_meters)}m`
                : `${(zone.distance_meters / 1000).toFixed(1)}km`}
            </span>
          </div>
        )}

        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" className="text-gray-300 shrink-0">
          <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
    </Link>
  )
}
