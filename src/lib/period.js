// 통계 화면의 "기간" 순수 함수. 기간 = { type, start, end }
//   type: 'day'(일) / 'week'(주: 월~일) / 'range'(직접 선택)
//   start, end: "2026-12-07" 같은 날짜 문자열 (양 끝 포함)
import { addDays, daysBetween, weekdayLabel, weekdayOf } from './date.js';

/** 그 날짜가 속한 주의 월요일. "2026-12-11"(금) → "2026-12-07"(월), "2026-12-13"(일) → "2026-12-07" */
export function mondayOf(dateStr) {
  return addDays(dateStr, -((weekdayOf(dateStr) + 6) % 7));
}

/** 일: 그 하루 */
export function dayPeriod(dateStr) {
  return { type: 'day', start: dateStr, end: dateStr };
}

/** 주: 그 날짜가 속한 월요일~일요일 */
export function weekPeriod(dateStr) {
  const start = mondayOf(dateStr);
  return { type: 'week', start, end: addDays(start, 6) };
}

/** 직접 선택: 두 날짜 (순서가 거꾸로면 바꿈, 같은 날이면 하루) */
export function rangePeriod(a, b = a) {
  return a <= b ? { type: 'range', start: a, end: b } : { type: 'range', start: b, end: a };
}

/** 기간의 날 수 (양 끝 포함). 12/1~12/10 → 10 */
export function periodLength(period) {
  return daysBetween(period.start, period.end) + 1;
}

/** 화살표 이동: 기간 길이만큼 앞(-1)/뒤(+1)로. 일 1일, 주 7일, 직접 선택은 고른 일수만큼 (달 길이는 맞추지 않음) */
export function shiftPeriod(period, direction) {
  const step = periodLength(period) * direction;
  return { ...period, start: addDays(period.start, step), end: addDays(period.end, step) };
}

/** 기간 안에 그 날짜가 있는지 */
export function periodIncludes(period, dateStr) {
  return period.start <= dateStr && dateStr <= period.end;
}

/** "2026-12-10" → { y: 2026, m: 12, dayText: "10일 (목)" } */
function parts(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { y, m, dayText: `${d}일 (${weekdayLabel(dateStr)})` };
}

/**
 * 통계 헤더 제목 (날짜마다 요일을 괄호로).
 *  하루: "2026년 12월 10일 (목)"
 *  같은 달: "2026년 12월 7일 (월) – 13일 (일)"
 *  달이 다름: "2026년 11월 25일 (수) – 12월 5일 (토)"
 *  연도가 다름: "2026년 12월 30일 (수) – 2027년 1월 5일 (화)"
 */
export function formatPeriodTitle(period) {
  const s = parts(period.start);
  const e = parts(period.end);
  const head = `${s.y}년 ${s.m}월 ${s.dayText}`;
  if (period.start === period.end) return head;
  if (s.y !== e.y) return `${head} – ${e.y}년 ${e.m}월 ${e.dayText}`;
  if (s.m !== e.m) return `${head} – ${e.m}월 ${e.dayText}`;
  return `${head} – ${e.dayText}`;
}

/**
 * 통계 기간 제목을 ' – ' 뒤에서 둘로 나눔 → 아주 좁은 화면에서 날짜 중간이 아니라 여기서만 줄이 바뀜
 * '2026년 12월 7일 (월) – 13일 (일)' → ['2026년 12월 7일 (월) – ', '13일 (일)'], 그 외 제목은 통째로 하나
 */
export function titleParts(title) {
  const cut = title.indexOf(' – ');
  return cut < 0 ? [title] : [title.slice(0, cut + 3), title.slice(cut + 3)];
}

/**
 * 기록 화면 → 통계 화면으로 바꿀 때의 기간 (보던 날짜·일수 그대로)
 *  기록 일(1) → 통계 일 (같은 날짜)
 *  기록 주(7) → 통계 주 (보던 날짜가 속한 월~일)
 *  기록 N일(2~6) → 통계 직접 선택 (같은 기간)
 */
export function periodFromRecordView(days, dateStr) {
  if (days === 1) return dayPeriod(dateStr);
  if (days === 7) return weekPeriod(dateStr);
  return rangePeriod(dateStr, addDays(dateStr, days - 1));
}

/**
 * 통계 화면 → 기록 화면으로 바꿀 때의 { days, date }
 *  통계 일 → 기록 일 (같은 날짜)
 *  통계 주·직접 선택 → 이전에 쓰던 기록 보기(prevDays) 그대로, 날짜는 기간의 시작일
 */
export function recordViewFromPeriod(period, prevDays) {
  if (period.type === 'day') return { days: 1, date: period.start };
  return { days: prevDays, date: period.start };
}

/** 기록 화면 보기 이름: 1 = 일, 7 = 주, 2~6 = N일 */
export function recordViewLabel(days) {
  if (days === 1) return '일';
  if (days === 7) return '주';
  return `${days}일`;
}

/** 통계 화면 보기 이름 */
export const STATS_VIEW_LABELS = { day: '일', week: '주', range: '직접 선택' };

/** 통계 보기 메뉴에서 일/주를 고를 때: 지금 기간의 시작일을 기준으로 새 기간 */
export function changePeriodType(period, type) {
  if (type === 'day') return dayPeriod(period.start);
  if (type === 'week') return weekPeriod(period.start);
  return period;
}
