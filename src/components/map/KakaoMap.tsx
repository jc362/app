'use client'

import { useEffect, useRef, useCallback } from 'react'
import { SmokingZone, ZONE_TYPE_META } from '@/types'

declare global {
  interface Window {
    kakao: any
    kakaoMapKey: string
  }
}

interface Props {
  center: { lat: number; lng: number }
  level?: number
  zones: SmokingZone[]
  userLocation?: { lat: number; lng: number } | null
  onZoneClick?: (zone: SmokingZone) => void
  onBoundsChange?: (bounds: { swLat: number; swLng: number; neLat: number; neLng: number }) => void
}

export function KakaoMap({ center, level = 5, zones, userLocation, onZoneClick, onBoundsChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<any>(null)
  const markersRef = useRef<any[]>([])
  const userMarkerRef = useRef<any>(null)
  const centerRef = useRef(center)

  // 항상 최신 center를 ref에 유지
  useEffect(() => { centerRef.current = center }, [center])

  // 카카오맵 SDK 동적 로드
  const loadKakaoSDK = useCallback((): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (window.kakao?.maps) {
        resolve()
        return
      }
      const key = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY
      if (!key) {
        reject(new Error('카카오맵 API 키가 설정되지 않았습니다 (NEXT_PUBLIC_KAKAO_MAP_KEY)'))
        return
      }
      const script = document.createElement('script')
      script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${key}&libraries=services,clusterer&autoload=false`
      script.onload = () => window.kakao.maps.load(resolve)
      script.onerror = () => reject(new Error('카카오맵 SDK 로드 실패 — 카카오 개발자 콘솔에서 localhost 도메인 등록 여부를 확인하세요'))
      document.head.appendChild(script)
    })
  }, [])

  // 지도 초기화
  useEffect(() => {
    let mounted = true
    loadKakaoSDK().then(() => {
      if (!mounted || !containerRef.current) return
      const { kakao } = window
      const map = new kakao.maps.Map(containerRef.current, {
        center: new kakao.maps.LatLng(centerRef.current.lat, centerRef.current.lng),
        level,
      })
      mapRef.current = map

      if (onBoundsChange) {
        const emitBounds = () => {
          const bounds = map.getBounds()
          onBoundsChange({
            swLat: bounds.getSouthWest().getLat(),
            swLng: bounds.getSouthWest().getLng(),
            neLat: bounds.getNorthEast().getLat(),
            neLng: bounds.getNorthEast().getLng(),
          })
        }
        kakao.maps.event.addListener(map, 'idle', emitBounds)
        emitBounds()
      }
    }).catch(console.error)

    return () => { mounted = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 중심 이동
  useEffect(() => {
    if (!mapRef.current || !window.kakao?.maps) return
    mapRef.current.setCenter(new window.kakao.maps.LatLng(center.lat, center.lng))
  }, [center])

  // 내 위치 마커
  useEffect(() => {
    if (!mapRef.current || !window.kakao?.maps || !userLocation) return
    const { kakao } = window

    userMarkerRef.current?.setMap(null)

    const el = document.createElement('div')
    el.style.cssText = `
      width:16px;height:16px;border-radius:50%;
      background:#3b82f6;border:3px solid white;
      box-shadow:0 0 0 4px rgba(59,130,246,0.25);
    `
    const overlay = new kakao.maps.CustomOverlay({
      position: new kakao.maps.LatLng(userLocation.lat, userLocation.lng),
      content: el,
      zIndex: 10,
    })
    overlay.setMap(mapRef.current)
    userMarkerRef.current = overlay
  }, [userLocation])

  // 흡연구역 마커 렌더링
  useEffect(() => {
    if (!mapRef.current || !window.kakao?.maps) return
    const { kakao } = window

    markersRef.current.forEach((m) => m.setMap(null))
    markersRef.current = []

    zones.forEach((zone) => {
      const typeMeta = ZONE_TYPE_META[zone.type]
      const isDisputed = zone.status === 'INFO_DISPUTED'
      const isClosed = zone.status === 'CLOSED'
      const color = isClosed ? '#9ca3af' : typeMeta.color

      const el = document.createElement('div')
      el.style.cssText = `
        display: flex;
        flex-direction: column;
        align-items: center;
        cursor: pointer;
        opacity: ${isClosed ? 0.5 : 1};
        filter: drop-shadow(0 2px 4px rgba(0,0,0,0.25));
      `
      el.innerHTML = `
        <div style="
          background: ${color};
          border-radius: 10px;
          padding: 5px 7px;
          display: flex;
          align-items: center;
          gap: 3px;
          white-space: nowrap;
        ">
          <svg width="18" height="18" viewBox="0 0 36 16" fill="none" xmlns="http://www.w3.org/2000/svg">
            <!-- 담배 몸통 -->
            <rect x="0" y="5" width="24" height="6" rx="3" fill="white" opacity="0.9"/>
            <!-- 필터 부분 (주황/갈색) -->
            <rect x="24" y="5" width="8" height="6" rx="1" fill="#f97316"/>
            <!-- 연기 -->
            <path d="M3 4 Q4 1 3 0" stroke="white" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.7"/>
            <path d="M6 4 Q8 0 6 -1" stroke="white" stroke-width="1.2" stroke-linecap="round" fill="none" opacity="0.5"/>
          </svg>
        </div>
        <div style="
          width: 0; height: 0;
          border-left: 5px solid transparent;
          border-right: 5px solid transparent;
          border-top: 6px solid ${color};
          margin-top: -1px;
        "></div>
      `

      const overlay = new kakao.maps.CustomOverlay({
        position: new kakao.maps.LatLng(zone.lat, zone.lng),
        content: el,
        zIndex: isDisputed ? 5 : 3,
        yAnchor: 1,
      })
      overlay.setMap(mapRef.current)

      el.addEventListener('click', () => onZoneClick?.(zone))
      markersRef.current.push(overlay)
    })
  }, [zones, onZoneClick])

  return <div ref={containerRef} id="kakao-map" className="w-full h-full" />
}
