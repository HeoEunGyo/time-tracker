// 시간 계산 순수 함수 — 화면(React)과 상관없이 숫자만 다룹니다.
// 시간은 모두 "그 날짜 00:00부터 몇 분째인지"로 표현합니다. 예) 13:00 → 780
// 자정을 넘는 기록은 1440(=24:00)보다 큰 값을 씁니다. 예) 다음 날 01:30 → 1530
import { addDays, daysBetween } from './date.js';

export const MINUTES_PER_HOUR = 60;
export const MINUTES_PER_DAY = 24 * 60; // 1440
export const SNAP_STEP = 5;

/**
 * 780 → "13:00", 1530 → "01:30"(다음 날), 1440 → "24:00"
 * 자정을 넘은 시간은 0시부터 다시 셉니다. 단, 딱 1440이면 "24:00"으로 보여줍니다.
 */
export function formatTime(min) {
  const inDay = min === MINUTES_PER_DAY ? min : ((min % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const h = Math.floor(inDay / MINUTES_PER_HOUR);
  const m = inDay % MINUTES_PER_HOUR;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** 1445 → "다음 날 00:05", 780 → "13:00", 1440 → "24:00" (자정을 넘은 시간만 '다음 날'을 붙임) */
export function formatTimeLabel(min) {
  return min > MINUTES_PER_DAY ? `다음 날 ${formatTime(min)}` : formatTime(min);
}

/**
 * 입력칸에 친 글자를 분으로 바꿉니다. 형식이 틀리면 null.
 * "13:07" → 787, "9:05" → 545, "1307" → 787, "24:00" → 1440, "13:7" / "25:00" / "abc" → null
 */
export function parseTimeInput(text) {
  const match = text.trim().match(/^(\d{1,2}):?(\d{2})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (m > 59 || h > 24 || (h === 24 && m > 0)) return null;
  return h * MINUTES_PER_HOUR + m;
}

/** 종료 시간 입력: 시작보다 이르거나 같으면 다음 날로 봅니다. (시작 23:00, "00:30" 입력 → 1470) */
export function resolveEndInput(min, startMin) {
  return min <= startMin ? min + MINUTES_PER_DAY : min;
}

/**
 * 시간을 (startMin, endMin)으로 바꿔도 되는지 확인합니다. 괜찮으면 null, 안 되면 이유:
 *  'range'   — 시작이 00:00 전이거나 그 날짜를 벗어남, 또는 24시간보다 김
 *  'order'   — 시작이 종료보다 뒤(최소 1분)
 *  'overlap' — 다른 기록과 겹침
 */
export function checkTimeRange(record, startMin, endMin, records) {
  if (startMin < 0 || startMin >= MINUTES_PER_DAY) return 'range';
  if (endMin - startMin < 1) return 'order';
  if (endMin - startMin > MINUTES_PER_DAY) return 'range';
  if (isOverlap({ ...record, startMin, endMin }, records)) return 'overlap';
  return null;
}

/** (780, 925) → "13:00~15:25" */
export function formatRange(startMin, endMin) {
  return `${formatTime(startMin)}~${formatTime(endMin)}`;
}

/** 145 → "2시간 25분", 60 → "1시간", 25 → "25분", 0 → "0분" */
export function formatDuration(totalMin) {
  const h = Math.floor(totalMin / MINUTES_PER_HOUR);
  const m = totalMin % MINUTES_PER_HOUR;
  if (h && m) return `${h}시간 ${m}분`;
  if (h) return `${h}시간`;
  return `${m}분`;
}

/**
 * 가장 가까운 5분으로 맞춥니다 (2.5분 기준 반올림).
 * 17 → 15, 18 → 20, 22 → 20, 23 → 25
 */
export function snapTo5(min) {
  return Math.round(min / SNAP_STEP) * SNAP_STEP;
}

/** 기록을 "기준 날짜부터의 절대 분"으로 바꿉니다. 날짜가 달라도 비교할 수 있게 하려고 씁니다. */
function toAbsolute(record, baseDate) {
  const offset = daysBetween(baseDate, record.date) * MINUTES_PER_DAY;
  return { start: offset + record.startMin, end: offset + record.endMin };
}

/**
 * 새 기록(record)이 기존 기록들(records)과 시간이 겹치면 true.
 * - 끝 시간과 다음 시작 시간이 같으면(10:00 끝, 10:00 시작) 겹치지 않음
 * - 같은 id는 "자기 자신"이므로 비교하지 않음 (기록 수정할 때 필요)
 * - 자정을 넘는 기록도 날짜를 따져서 비교 (12/2 23:00~01:00 은 12/3 00:30 시작 기록과 겹침)
 */
export function isOverlap(record, records) {
  const a = toAbsolute(record, record.date);
  return records.some((other) => {
    if (other.id === record.id) return false;
    const b = toAbsolute(other, record.date);
    return a.start < b.end && b.start < a.end;
  });
}

/**
 * 자정을 넘는 기록을 날짜별 조각으로 나눕니다.
 * { date:'2026-12-02', startMin:1380(23:00), endMin:1530(다음 날 01:30) } →
 *   [ { ...기록, date:'2026-12-02', startMin:1380, endMin:1440, continuesToNext:true },
 *     { ...기록, date:'2026-12-03', startMin:0,    endMin:90,   continuesFromPrev:true } ]
 * 조각마다 원래 기록의 id가 그대로 있어서, 어느 조각을 눌러도 같은 기록으로 찾아갈 수 있습니다.
 */
export function splitByDay(record) {
  const pieces = [];
  let dayStart = 0;
  let date = record.date;
  while (dayStart < record.endMin) {
    const dayEnd = dayStart + MINUTES_PER_DAY;
    if (record.startMin < dayEnd) {
      pieces.push({
        ...record,
        date,
        startMin: Math.max(record.startMin, dayStart) - dayStart,
        endMin: Math.min(record.endMin, dayEnd) - dayStart,
        continuesFromPrev: record.startMin < dayStart,
        continuesToNext: record.endMin > dayEnd,
      });
    }
    dayStart = dayEnd;
    date = addDays(date, 1);
  }
  return pieces;
}

/** 전체 기록 중 그 날짜에 보여야 할 조각만 시작 시간 순으로 돌려줍니다 (전날에서 넘어온 조각 포함). */
export function getRecordsForDate(records, date) {
  return records
    .flatMap(splitByDay)
    .filter((piece) => piece.date === date)
    .sort((a, b) => a.startMin - b.startMin);
}

/**
 * 하루 안의 기록 하나를 시간 행(0~23시) 단위 조각으로 나눕니다.
 * 13:00~15:25 → [{hour:13, from:0, to:60}, {hour:14, from:0, to:60}, {hour:15, from:0, to:25}]
 * from/to 는 그 행 안에서의 분(0~60)입니다.
 */
export function splitByHour(startMin, endMin) {
  const pieces = [];
  for (let hour = Math.floor(startMin / 60); hour * 60 < endMin; hour++) {
    const rowStart = hour * 60;
    pieces.push({
      hour,
      from: Math.max(startMin, rowStart) - rowStart,
      to: Math.min(endMin, rowStart + 60) - rowStart,
    });
  }
  return pieces;
}

export const MIN_LENGTH = SNAP_STEP; // 기록 최소 길이 5분

/**
 * 기록 블록의 시작/끝을 마우스로 끌어 시간을 바꿀 때, 실제로 적용될 시간을 계산합니다.
 *  - edge: 'start'(시작 핸들) | 'end'(끝 핸들)
 *  - targetMin: 마우스 위치의 시간 (record.date 00:00부터의 분. 다음 날이면 1440 이상)
 * 규칙: 5분 스냅 / 최소 길이 5분(시작이 끝을 넘거나 같아질 수 없음) /
 *       다른 기록과 겹치기 바로 앞에서 멈춤 / 시작은 그 날짜 00:00~23:55 안, 길이는 24시간까지
 * 돌려주는 값: { startMin, endMin }
 *   예) 13:00~15:25, 끝을 15:32로 끌면 → 13:00~15:30
 *       13:00~15:25, 시작을 10:00으로 끌었는데 앞 기록이 10:40에 끝나면 → 10:40~15:25
 */
export function resizeRecord(record, edge, targetMin, records) {
  const others = records.filter((other) => other.id !== record.id).map((other) => toAbsolute(other, record.date));
  const target = snapTo5(targetMin);
  const clamp = (value, lo, hi) => Math.min(Math.max(value, lo), hi);

  if (edge === 'start') {
    // 앞쪽 한계: 00:00, 그리고 지금 시작보다 앞에서 끝나는 기록 중 가장 늦게 끝나는 것
    const lo = Math.max(0, ...others.filter((o) => o.end <= record.startMin).map((o) => o.end));
    // 뒤쪽 한계: 끝 − 5분, 그리고 그 날짜 안(23:55)
    const hi = Math.min(record.endMin - MIN_LENGTH, MINUTES_PER_DAY - SNAP_STEP);
    return { startMin: clamp(target, lo, hi), endMin: record.endMin };
  }

  // 끝 핸들 — 앞쪽 한계: 시작 + 5분 / 뒤쪽 한계: 시작 + 24시간, 그리고 지금 끝 뒤에서 시작하는 기록 중 가장 이른 것
  const lo = record.startMin + MIN_LENGTH;
  const hi = Math.min(
    record.startMin + MINUTES_PER_DAY,
    ...others.filter((o) => o.start >= record.endMin).map((o) => o.start)
  );
  return { startMin: record.startMin, endMin: clamp(target, lo, hi) };
}
