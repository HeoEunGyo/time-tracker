// 통계 계산 순수 함수 (4차 4단계)
// 기간(period: { start, end }) 안에 들어온 "기록" 시간을 분 단위로 더해서
// 카테고리 → 업무 이름(title) 순서로 묶습니다. 계획은 통계에 넣지 않습니다.
import { daysBetween } from './date.js';
import { MINUTES_PER_DAY } from './time.js';
import { findCategory, UNCATEGORIZED_COLOR } from './categories.js';
import { periodLength } from './period.js';

export const UNCATEGORIZED_NAME = '미분류';
export const UNTITLED_NAME = '이름 없음'; // 업무 이름이 비어 있는 기록을 묶는 이름

/**
 * 요약의 '전체 시간' (분) = 기간 날 수 × 24시간.
 * 오늘·미래 날짜가 섞여 있어도 그대로 날 수 × 24시간 (단순하게)
 * 일 1440(24시간), 주 10080(168시간), 직접 선택 10일 14400(240시간)
 */
export function periodTotalMin(period) {
  return periodLength(period) * MINUTES_PER_DAY;
}

/**
 * 기록 하나가 기간 안에 걸친 분.
 * 기간 첫날 0시를 0분으로 놓고 기록을 같은 눈금으로 옮긴 뒤, 겹치는 부분만 셉니다.
 * → 기간 경계에 걸치거나 자정을 넘는 기록(endMin > 1440)도 기간 안 부분만 계산됨
 */
export function minutesInPeriod(record, period) {
  const offset = daysBetween(period.start, record.date) * MINUTES_PER_DAY;
  const windowEnd = (daysBetween(period.start, period.end) + 1) * MINUTES_PER_DAY;
  const start = Math.max(offset + record.startMin, 0);
  const end = Math.min(offset + record.endMin, windowEnd);
  return Math.max(end - start, 0);
}

const percentOf = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** 많은 시간 순, 같으면 이름 가나다순 */
const byMinutes = (a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name, 'ko');

/**
 * 기간 통계.
 * 돌려주는 값: {
 *   totalMin,                       기간 안 전체 기록 분
 *   groups: [{                      카테고리 (시간 많은 순, '미분류'는 항상 맨 아래)
 *     id,                           카테고리 id (미분류는 null)
 *     name, color,                  color는 time-xx 이름 (미분류는 null → 화면에서 Text/Disabled)
 *     minutes, percent,             percent = 기간 전체 대비 (반올림)
 *     activities: [{ name, minutes, percent }]  업무 이름별 (시간 많은 순, percent = 그 카테고리 안 비율)
 *   }]
 * }
 */
export function computeStats(records, categories, period) {
  const groups = new Map(); // 카테고리 id(미분류는 null) → { ..., activityMap }
  let totalMin = 0;

  for (const record of records) {
    const minutes = minutesInPeriod(record, period);
    if (minutes <= 0) continue;
    totalMin += minutes;

    const category = findCategory(categories, record.categoryId); // 없거나 지워진 카테고리 → null(미분류)
    const key = category?.id ?? null;
    if (!groups.has(key)) {
      groups.set(key, {
        id: key,
        name: category?.name ?? UNCATEGORIZED_NAME,
        color: category?.color ?? null,
        minutes: 0,
        activityMap: new Map(),
      });
    }
    const group = groups.get(key);
    group.minutes += minutes;
    const title = (record.title ?? '').trim() || UNTITLED_NAME;
    group.activityMap.set(title, (group.activityMap.get(title) ?? 0) + minutes);
  }

  const list = [...groups.values()].map(({ activityMap, ...group }) => ({
    ...group,
    percent: percentOf(group.minutes, totalMin),
    activities: [...activityMap]
      .map(([name, minutes]) => ({ name, minutes, percent: percentOf(minutes, group.minutes) }))
      .sort(byMinutes),
  }));

  const categorized = list.filter((g) => g.id !== null).sort(byMinutes);
  const uncategorized = list.filter((g) => g.id === null);
  return { totalMin, groups: [...categorized, ...uncategorized] };
}

/** 카테고리 색 이름 → CSS 색. 미분류(null)는 회색 Text/Disabled */
export function groupCssColor(color) {
  return `var(--${color ?? UNCATEGORIZED_COLOR})`;
}

/** 분 → '18시간 40분', '7시간', '45분' (0분은 '0분') */
export function formatHoursMinutes(totalMin) {
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h && m) return `${h}시간 ${m}분`;
  if (h) return `${h}시간`;
  return `${m}분`;
}

/**
 * 도넛 조각 각도 (도 단위, 12시 = 0도, 시계 방향).
 * 목록 순서 그대로 이어 붙임 → [{ startAngle, endAngle }]
 */
export function donutAngles(groups, totalMin) {
  let angle = 0;
  return groups.map((group) => {
    const startAngle = angle;
    angle += totalMin > 0 ? (group.minutes / totalMin) * 360 : 0;
    return { startAngle, endAngle: angle };
  });
}
