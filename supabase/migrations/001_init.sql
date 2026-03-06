-- PostGIS 활성화 (위치 기반 쿼리)
CREATE EXTENSION IF NOT EXISTS postgis;

-- 사용자 테이블
CREATE TYPE user_role AS ENUM ('user', 'verified', 'admin');

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  toss_id TEXT UNIQUE NOT NULL,
  nickname TEXT NOT NULL,
  role user_role DEFAULT 'user',
  trust_score INT DEFAULT 0,
  report_count INT DEFAULT 0,
  accurate_report_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 흡연구역 테이블
CREATE TYPE zone_type AS ENUM (
  'OFFICIAL_BOOTH', 'E_CIGARETTE_ONLY', 'INDOOR_ROOM',
  'OUTDOOR_DESIGNATED', 'UNOFFICIAL', 'TEMPORARY'
);

CREATE TYPE zone_status AS ENUM (
  'PENDING', 'ACTIVE', 'INFO_DISPUTED', 'CLOSED', 'RELOCATED', 'TEMPORARY_ACTIVE'
);

CREATE TABLE smoking_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  type zone_type NOT NULL,
  status zone_status DEFAULT 'PENDING',
  lat DECIMAL(10,7) NOT NULL,
  lng DECIMAL(10,7) NOT NULL,
  location GEOGRAPHY(POINT, 4326) GENERATED ALWAYS AS (
    ST_SetSRID(ST_MakePoint(lng, lat), 4326)::geography
  ) STORED,
  address TEXT NOT NULL,
  address_detail TEXT,
  description TEXT,
  is_official BOOLEAN DEFAULT false,
  operating_hours JSONB,
  temporary_end_date DATE,
  relocated_to_id UUID REFERENCES smoking_zones(id),
  submitted_by UUID NOT NULL REFERENCES users(id),
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMPTZ,
  last_confirmed_at TIMESTAMPTZ,
  confirm_count INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idx_zones_location ON smoking_zones USING GIST (location);
CREATE INDEX idx_zones_status ON smoking_zones (status);
CREATE INDEX idx_zones_type ON smoking_zones (type);

-- 사진 테이블
CREATE TABLE zone_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES smoking_zones(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES users(id),
  url TEXT NOT NULL,
  is_primary BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 제보 테이블
CREATE TYPE report_type AS ENUM (
  'STILL_EXISTS', 'CLOSED', 'INFO_WRONG', 'PHOTO_WRONG', 'INAPPROPRIATE'
);

CREATE TYPE report_status AS ENUM ('PENDING', 'ACCEPTED', 'REJECTED');

CREATE TABLE zone_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES smoking_zones(id) ON DELETE CASCADE,
  reporter_id UUID NOT NULL REFERENCES users(id),
  report_type report_type NOT NULL,
  detail TEXT,
  status report_status DEFAULT 'PENDING',
  handled_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  -- 동일 사용자 24시간 내 같은 타입 중복 제보 방지
  UNIQUE (zone_id, reporter_id, report_type, (date_trunc('day', created_at)))
);

-- 리뷰 테이블
CREATE TABLE zone_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id UUID NOT NULL REFERENCES smoking_zones(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  content TEXT NOT NULL,
  is_hidden BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (zone_id, user_id)
);

-- 즐겨찾기 테이블
CREATE TABLE zone_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  zone_id UUID NOT NULL REFERENCES smoking_zones(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, zone_id)
);

-- updated_at 자동 갱신 트리거
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_zones_updated_at
  BEFORE UPDATE ON smoking_zones
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 반경 내 구역 조회 함수 (PostGIS)
CREATE OR REPLACE FUNCTION get_zones_nearby(
  user_lat DOUBLE PRECISION,
  user_lng DOUBLE PRECISION,
  radius_meters DOUBLE PRECISION DEFAULT 1000
)
RETURNS TABLE (
  id UUID, name TEXT, type zone_type, status zone_status,
  lat DECIMAL, lng DECIMAL, address TEXT, address_detail TEXT,
  is_official BOOLEAN, last_confirmed_at TIMESTAMPTZ, confirm_count INT,
  created_at TIMESTAMPTZ, distance_meters DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    z.id, z.name, z.type, z.status,
    z.lat, z.lng, z.address, z.address_detail,
    z.is_official, z.last_confirmed_at, z.confirm_count,
    z.created_at,
    ST_Distance(z.location, ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography) AS distance_meters
  FROM smoking_zones z
  WHERE
    z.status IN ('ACTIVE', 'INFO_DISPUTED', 'TEMPORARY_ACTIVE')
    AND ST_DWithin(
      z.location,
      ST_SetSRID(ST_MakePoint(user_lng, user_lat), 4326)::geography,
      radius_meters
    )
  ORDER BY distance_meters ASC;
END;
$$ LANGUAGE plpgsql;
