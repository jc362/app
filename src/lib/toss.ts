'use client'

// 디바이스 네이티브 기능 래퍼 (브라우저 표준 Geolocation API 사용)

// 현재 위치 가져오기
export async function getCurrentPosition(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      reject,
      { enableHighAccuracy: true, timeout: 10000 }
    )
  })
}

// 실시간 위치 추적
export function watchPosition(
  callback: (pos: { lat: number; lng: number }) => void
): () => void {
  const id = navigator.geolocation.watchPosition((pos) =>
    callback({ lat: pos.coords.latitude, lng: pos.coords.longitude })
  )
  return () => navigator.geolocation.clearWatch(id)
}
