export type ZoneType =
  | 'OFFICIAL_BOOTH'
  | 'E_CIGARETTE_ONLY'
  | 'INDOOR_ROOM'
  | 'OUTDOOR_DESIGNATED'
  | 'UNOFFICIAL'
  | 'ENFORCEMENT_ZONE'
  | 'PRIVATE_FACILITY'

export type ZoneStatus =
  | 'PENDING'
  | 'ACTIVE'
  | 'INFO_DISPUTED'
  | 'CLOSED'
  | 'RELOCATED'
  | 'TEMPORARY_ACTIVE'

export type UserRole = 'user' | 'verified' | 'admin'

export type ReportType =
  | 'STILL_EXISTS'
  | 'CLOSED'
  | 'INFO_WRONG'
  | 'PHOTO_WRONG'
  | 'INAPPROPRIATE'

export interface User {
  id: string
  toss_id: string
  nickname: string
  role: UserRole
  trust_score: number
  report_count: number
  accurate_report_count: number
  created_at: string
}

export interface SmokingZone {
  id: string
  name: string | null
  type: ZoneType
  status: ZoneStatus
  lat: number
  lng: number
  address: string
  address_detail: string | null
  description: string | null
  is_official: boolean
  operating_hours: Record<string, string> | null
  temporary_end_date: string | null
  relocated_to_id: string | null
  submitted_by: string
  approved_by: string | null
  approved_at: string | null
  last_confirmed_at: string | null
  confirm_count: number
  created_at: string
  updated_at: string
  // Joined fields
  distance_meters?: number
  photo_url?: string | null
}

export interface ZonePhoto {
  id: string
  zone_id: string
  uploaded_by: string
  url: string
  is_primary: boolean
  created_at: string
}

export interface ZoneReport {
  id: string
  zone_id: string
  reporter_id: string
  report_type: ReportType
  detail: string | null
  status: 'PENDING' | 'ACCEPTED' | 'REJECTED'
  created_at: string
}

export interface ZoneReview {
  id: string
  zone_id: string
  user_id: string
  rating: number
  content: string
  is_hidden: boolean
  created_at: string
  // Joined
  user_nickname?: string
}

export const ZONE_TYPE_META: Record<ZoneType, { label: string; color: string; bgColor: string; emoji: string }> = {
  OFFICIAL_BOOTH:    { label: '공식 흡연부스',   color: '#16a34a', bgColor: '#dcfce7', emoji: '🟢' },
  E_CIGARETTE_ONLY:  { label: '전자담배 전용',   color: '#2563eb', bgColor: '#dbeafe', emoji: '🔵' },
  INDOOR_ROOM:       { label: '실내 흡연실',     color: '#ea580c', bgColor: '#ffedd5', emoji: '🟠' },
  OUTDOOR_DESIGNATED:{ label: '야외 지정구역',   color: '#ca8a04', bgColor: '#fef9c3', emoji: '🟡' },
  UNOFFICIAL:        { label: '비공식 흡연구역', color: '#6b7280', bgColor: '#f3f4f6', emoji: '⬜' },
  ENFORCEMENT_ZONE:  { label: '흡연 단속구역',   color: '#dc2626', bgColor: '#fee2e2', emoji: '🚫' },
  PRIVATE_FACILITY:  { label: '고객 전용 시설',   color: '#7c3aed', bgColor: '#ede9fe', emoji: '🏪' },
}

export const ZONE_STATUS_META: Record<ZoneStatus, { label: string; color: string }> = {
  PENDING: { label: '검토 중', color: '#f59e0b' },
  ACTIVE: { label: '운영 중', color: '#16a34a' },
  INFO_DISPUTED: { label: '정보 오류 의심', color: '#f97316' },
  CLOSED: { label: '폐쇄됨', color: '#ef4444' },
  RELOCATED: { label: '이전됨', color: '#8b5cf6' },
  TEMPORARY_ACTIVE: { label: '임시 운영', color: '#9333ea' },
}
