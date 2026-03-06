import { createClient, SupabaseClient } from '@supabase/supabase-js'

let _client: SupabaseClient | null = null

function getClient(): SupabaseClient {
  if (_client) return _client
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) throw new Error('Supabase env vars not set')
  _client = createClient(url, key)
  return _client
}

export const supabase = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    return (getClient() as any)[prop]
  },
})

// 반경 내 흡연구역 조회 (PostGIS 사용)
export async function getZonesNearby(lat: number, lng: number, radiusMeters = 1000) {
  const { data, error } = await supabase.rpc('get_zones_nearby', {
    user_lat: lat,
    user_lng: lng,
    radius_meters: radiusMeters,
  })
  if (error) throw error
  return data
}

// 지도 뷰포트 내 흡연구역 조회
export async function getZonesInBounds(
  swLat: number,
  swLng: number,
  neLat: number,
  neLng: number
) {
  const { data, error } = await supabase
    .from('smoking_zones')
    .select('*, zone_photos(url, is_primary)')
    .in('status', ['ACTIVE', 'INFO_DISPUTED', 'TEMPORARY_ACTIVE'])
    .gte('lat', swLat)
    .lte('lat', neLat)
    .gte('lng', swLng)
    .lte('lng', neLng)
    .limit(200)
  if (error) throw error
  return data
}

// 흡연구역 상세 조회
export async function getZoneById(id: string) {
  const { data, error } = await supabase
    .from('smoking_zones')
    .select(`
      *,
      zone_photos(*),
      zone_reviews(*, users(nickname)),
      submitter:users!submitted_by(nickname)
    `)
    .eq('id', id)
    .single()
  if (error) throw error
  return data
}

// 제보 등록
export async function submitReport(
  zoneId: string,
  userId: string,
  reportType: string,
  detail?: string
) {
  const { error } = await supabase.from('zone_reports').insert({
    zone_id: zoneId,
    reporter_id: userId,
    report_type: reportType,
    detail: detail ?? null,
  })
  if (error) throw error
}

// 흡연구역 수정
export async function updateZone(id: string, payload: {
  name?: string
  type?: string
  address?: string
  address_detail?: string
  description?: string
  operating_hours?: Record<string, string>
  temporary_end_date?: string
}) {
  const { error } = await supabase.from('smoking_zones').update(payload).eq('id', id)
  if (error) throw error
}

// 흡연구역 삭제
export async function deleteZone(id: string) {
  const { error } = await supabase.from('smoking_zones').delete().eq('id', id)
  if (error) throw error
}

// 사진 업로드 후 zone_photos 레코드 삽입
export async function uploadZonePhoto(
  zoneId: string,
  userId: string,
  dataUri: string,
  isPrimary: boolean
): Promise<string> {
  const res = await fetch(dataUri)
  const blob = await res.blob()
  const ext = blob.type.split('/')[1] || 'jpg'
  const path = `${zoneId}/${Date.now()}.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('zone-photos')
    .upload(path, blob, { contentType: blob.type })
  if (uploadError) throw uploadError

  const { data: { publicUrl } } = supabase.storage.from('zone-photos').getPublicUrl(path)

  const { error: dbError } = await supabase
    .from('zone_photos')
    .insert({ zone_id: zoneId, uploaded_by: userId, url: publicUrl, is_primary: isPrimary })
  if (dbError) throw dbError

  return publicUrl
}

// 흡연구역 등록 (PENDING 상태로)
export async function submitZone(payload: {
  type: string
  lat: number
  lng: number
  address: string
  address_detail?: string
  description?: string
  name?: string
  operating_hours?: Record<string, string>
  temporary_end_date?: string
  submitted_by: string
}) {
  const { data, error } = await supabase
    .from('smoking_zones')
    .insert({ ...payload, status: 'PENDING', is_official: false })
    .select()
    .single()
  if (error) throw error
  return data
}
