-- 자동 상태 전환 함수
-- 제보가 임계값을 넘으면 자동으로 상태를 바꾼다.
-- Supabase Edge Function (cron)이나 DB 트리거에서 호출한다.

CREATE OR REPLACE FUNCTION evaluate_zone_status(target_zone_id UUID)
RETURNS VOID AS $$
DECLARE
  info_wrong_count INT;
  closed_count INT;
  still_exists_count INT;
  current_status zone_status;
BEGIN
  SELECT status INTO current_status
  FROM smoking_zones WHERE id = target_zone_id;

  -- 최근 30일 제보 집계
  SELECT
    COUNT(*) FILTER (WHERE report_type = 'INFO_WRONG') INTO info_wrong_count
  FROM zone_reports
  WHERE zone_id = target_zone_id
    AND created_at > now() - INTERVAL '30 days'
    AND status != 'REJECTED';

  SELECT
    COUNT(*) FILTER (WHERE report_type = 'CLOSED') INTO closed_count
  FROM zone_reports
  WHERE zone_id = target_zone_id
    AND created_at > now() - INTERVAL '30 days'
    AND status != 'REJECTED';

  SELECT
    COUNT(*) FILTER (WHERE report_type = 'STILL_EXISTS') INTO still_exists_count
  FROM zone_reports
  WHERE zone_id = target_zone_id
    AND created_at > now() - INTERVAL '30 days'
    AND status != 'REJECTED';

  -- ACTIVE → CLOSED: 없어졌어요 제보 5건 이상, 아직있어요보다 많을 때
  IF current_status IN ('ACTIVE', 'INFO_DISPUTED') AND closed_count >= 5 AND closed_count > still_exists_count THEN
    UPDATE smoking_zones SET status = 'CLOSED', updated_at = now()
    WHERE id = target_zone_id;
    RETURN;
  END IF;

  -- ACTIVE → INFO_DISPUTED: 정보오류 제보 5건 이상, 아직있어요보다 많을 때
  IF current_status = 'ACTIVE' AND info_wrong_count >= 5 AND info_wrong_count > still_exists_count THEN
    UPDATE smoking_zones SET status = 'INFO_DISPUTED', updated_at = now()
    WHERE id = target_zone_id;
    RETURN;
  END IF;

  -- INFO_DISPUTED → ACTIVE: 아직있어요가 다시 우세
  IF current_status = 'INFO_DISPUTED' AND still_exists_count >= 3 AND still_exists_count > info_wrong_count THEN
    UPDATE smoking_zones SET status = 'ACTIVE', updated_at = now()
    WHERE id = target_zone_id;
    RETURN;
  END IF;

  -- STILL_EXISTS 제보 시 last_confirmed_at 갱신
  IF still_exists_count > 0 THEN
    UPDATE smoking_zones SET last_confirmed_at = now(), confirm_count = confirm_count + 1
    WHERE id = target_zone_id AND (last_confirmed_at IS NULL OR last_confirmed_at < now() - INTERVAL '1 day');
  END IF;

END;
$$ LANGUAGE plpgsql;

-- 제보 삽입 후 자동으로 상태 평가
CREATE OR REPLACE FUNCTION trigger_evaluate_zone()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM evaluate_zone_status(NEW.zone_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_report_inserted
  AFTER INSERT ON zone_reports
  FOR EACH ROW EXECUTE FUNCTION trigger_evaluate_zone();

-- 신뢰도 점수 업데이트 함수
CREATE OR REPLACE FUNCTION update_trust_score(target_user_id UUID, delta INT)
RETURNS VOID AS $$
BEGIN
  UPDATE users
  SET trust_score = GREATEST(0, trust_score + delta)
  WHERE id = target_user_id;
END;
$$ LANGUAGE plpgsql;

-- 구역 승인 시 등록자 신뢰도 +10
CREATE OR REPLACE FUNCTION trigger_zone_approved()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.status = 'PENDING' AND NEW.status = 'ACTIVE' THEN
    PERFORM update_trust_score(NEW.submitted_by, 10);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_zone_approved
  AFTER UPDATE OF status ON smoking_zones
  FOR EACH ROW EXECUTE FUNCTION trigger_zone_approved();

-- 제보 처리 시 제보자 신뢰도 조정
CREATE OR REPLACE FUNCTION trigger_report_handled()
RETURNS TRIGGER AS $$
DECLARE
  delta INT;
BEGIN
  IF OLD.status = 'PENDING' AND NEW.status = 'ACCEPTED' THEN
    delta := CASE NEW.report_type
      WHEN 'STILL_EXISTS' THEN 3
      WHEN 'CLOSED'       THEN 5
      WHEN 'INFO_WRONG'   THEN 5
      ELSE 2
    END;
    PERFORM update_trust_score(NEW.reporter_id, delta);
    UPDATE users SET accurate_report_count = accurate_report_count + 1 WHERE id = NEW.reporter_id;
  ELSIF OLD.status = 'PENDING' AND NEW.status = 'REJECTED' THEN
    PERFORM update_trust_score(NEW.reporter_id, -2);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_report_handled
  AFTER UPDATE OF status ON zone_reports
  FOR EACH ROW EXECUTE FUNCTION trigger_report_handled();
