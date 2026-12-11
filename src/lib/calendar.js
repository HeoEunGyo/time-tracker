// 기간 '직접 선택' 달력 순수 함수 (5단계)
// 요일은 월요일 시작 (월 화 수 목 금 토 일)
import { addDays, weekdayOf } from './date.js';

export const WEEKDAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'];
export const MONTHS_BEFORE = 24; // 오늘 기준 24개월 전부터
export const MONTHS_AFTER = 12; // 12개월 후까지

const pad = (n) => String(n).padStart(2, '0');

/** (2026, 12) → "2026-12-01" */
export function firstOfMonth(year, month) {
  return `${year}-${pad(month)}-01`;
}

/** 그 달의 날 수. (2026, 2) → 28, (2028, 2) → 29 */
export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** 달 더하기. ({2026, 12}, 1) → {2027, 1} */
export function addMonths({ year, month }, n) {
  const index = year * 12 + (month - 1) + n;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** 달력에 보여 줄 달 목록: 오늘 달 기준 24개월 전 ~ 12개월 후 (모두 37개월) */
export function monthList(todayStr) {
  const [y, m] = todayStr.split('-').map(Number);
  const first = addMonths({ year: y, month: m }, -MONTHS_BEFORE);
  return Array.from({ length: MONTHS_BEFORE + MONTHS_AFTER + 1 }, (_, i) => addMonths(first, i));
}

/**
 * 한 달의 칸: 주(7칸)들의 목록. 그 달이 아닌 칸은 null(빈칸)
 * (2026, 12) → 12/1이 화요일 → 첫 주 [null, "2026-12-01", …, "2026-12-06"]
 */
export function monthWeeks(year, month) {
  const first = firstOfMonth(year, month);
  const blanks = (weekdayOf(first) + 6) % 7; // 월요일 시작: 월 0 … 일 6
  const cells = [
    ...Array(blanks).fill(null),
    ...Array.from({ length: daysInMonth(year, month) }, (_, i) => addDays(first, i)),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/**
 * 날짜를 눌렀을 때의 새 선택 { start, end }
 *  - 아무것도 없음 → 시작일
 *  - 시작일만 있음 → 종료일 (앞 날짜를 누르면 순서를 바꿈, 같은 날을 다시 누르면 그대로)
 *  - 둘 다 있음 → 초기화하고 그 날짜를 새 시작일로
 */
export function nextSelection(selection, dateStr) {
  const { start, end } = selection;
  if (!start || end) return { start: dateStr, end: null };
  if (dateStr === start) return selection;
  return dateStr < start ? { start: dateStr, end: start } : { start, end: dateStr };
}

/**
 * 날짜 칸의 선택 표시
 *  'edge'  : 시작일·종료일 (진한 원). 띠는 rangeStart/rangeEnd로 반쪽만
 *  'inside': 사이 날짜 (연한 띠 전체)
 *  null    : 선택 밖
 * 돌려주는 값: { mark: 'edge' | 'inside' | null, bandLeft: bool, bandRight: bool }
 *  bandLeft/Right: 칸의 왼쪽/오른쪽 절반에 연한 띠를 칠할지 (시작일 가운데 ~ 종료일 가운데)
 */
export function dayMark(selection, dateStr) {
  const { start, end } = selection;
  if (!start) return { mark: null, bandLeft: false, bandRight: false };
  const last = end ?? start;
  if (dateStr < start || dateStr > last) return { mark: null, bandLeft: false, bandRight: false };
  const isEdge = dateStr === start || dateStr === last;
  return {
    mark: isEdge ? 'edge' : 'inside',
    bandLeft: dateStr !== start,
    bandRight: dateStr !== last,
  };
}
