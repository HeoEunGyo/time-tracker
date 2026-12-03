// 날짜 순수 함수. 날짜는 "2026-12-02" 같은 문자열로 주고받습니다.

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// UTC로 계산해서 서머타임 등 시간대 영향 없이 날짜만 다룹니다.
function parse(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toDateStr(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** ("2026-12-31", 1) → "2027-01-01" */
export function addDays(dateStr, days) {
  const date = parse(dateStr);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateStr(date);
}

/** ("2026-12-02", "2026-12-03") → 1 (뒤 날짜가 며칠 뒤인지) */
export function daysBetween(fromStr, toStr) {
  return Math.round((parse(toStr) - parse(fromStr)) / MS_PER_DAY);
}

/** "2026-12-02" → "2026년 12월 2일 수요일" (일 화면 제목) */
export function formatDayTitle(dateStr) {
  const date = parse(dateStr);
  return `${date.getUTCFullYear()}년 ${date.getUTCMonth() + 1}월 ${date.getUTCDate()}일 ${WEEKDAYS[date.getUTCDay()]}요일`;
}

/** 오늘 날짜 "2026-12-03" (내 컴퓨터 시간 기준) */
export function todayStr() {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

/** 0=일 … 6=토 */
export function weekdayOf(dateStr) {
  return parse(dateStr).getUTCDay();
}

/** "2026-12-02" → "수" */
export function weekdayLabel(dateStr) {
  return WEEKDAYS[weekdayOf(dateStr)];
}

/** "2026-12-02" → "12.02" */
export function formatMonthDay(dateStr) {
  const [, m, d] = dateStr.split('-');
  return `${m}.${d}`;
}

/**
 * 여러 날 화면 상단 제목.
 * ("2026-12-02", 7) → "2026.12.02 ~ 12.08", 연도를 넘으면 ("2026-12-30", 7) → "12.30 ~ 01.05"
 */
export function formatRangeTitle(startStr, days) {
  const endStr = addDays(startStr, days - 1);
  const sameYear = startStr.slice(0, 4) === endStr.slice(0, 4);
  const head = sameYear ? `${startStr.slice(0, 4)}.` : '';
  return `${head}${formatMonthDay(startStr)} ~ ${formatMonthDay(endStr)}`;
}
