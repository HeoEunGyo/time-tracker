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

/**
 * 한 블록이 시간 행마다 나뉜 조각들(splitByHour 결과)의 "모양"을 정합니다.
 * 계단 모양이어도 한 덩어리로 보이게 하고, 다른 블록과는 틈을 두기 위한 정보입니다.
 *
 * 조각마다 돌려주는 값:
 *  - round: { tl, tr, bl, br }  둥글게 할 모서리 (바깥 모서리만 true. 위/아래 조각과 이어지는 쪽, 안쪽으로 꺾인 모서리는 false)
 *  - insetLeft / insetRight      왼쪽/오른쪽 끝을 틈만큼 들일지 (같은 행에 다른 블록이 붙을 수 있는 쪽 = 행 중간에서 시작·끝나는 쪽)
 *  - link: { from, to, insetLeft, insetRight } | null
 *        바로 위 행 조각과 겹치는 가로 범위(분). 두 행 사이 틈을 이 범위만큼 메워서 줄이 끊겨 보이지 않게 함
 *  - fillets: [{ x, side, at }, ...]  안쪽으로 꺾이는(오목한) 모서리 — 위 행과 이 행이 만나는 곳에서만 생김
 *        x: 꺾이는 지점(분, link의 왼쪽 또는 오른쪽 끝)
 *        side: 'left'  → 꺾이는 지점의 왼쪽에 채움 / 'right' → 오른쪽에 채움
 *        at:   'below' → 위 행 조각이 더 넓어서, 위 행 아래쪽 바깥(이 행 쪽)에 채움
 *              'above' → 이 행 조각이 더 넓어서, 이 행 위쪽 바깥(위 행 쪽)에 채움
 *        화면에서는 이 자리에 반지름 크기의 작은 조각을 칠하고 둥글게 오려서 오목한 곡선을 만듭니다(TimeRow.css)
 *
 * cont.continuesFromPrev / continuesToNext: 자정을 넘어 이어지는 블록이면 그쪽 끝 모서리는 둥글게 하지 않음
 *
 * 예) 11:00~13:20 → 조각 [11시 0~60, 12시 0~60, 13시 0~20]
 *     11시: 위 두 모서리만 둥글게
 *     12시: 오른쪽 아래만 둥글게 (13시 조각이 20분까지라 그 오른쪽이 바깥으로 드러남), link 0~60
 *     13시: 아래 두 모서리만 둥글게, 오른쪽 끝 들임, link 0~20,
 *           fillets [{ x: 20, side: 'right', at: 'below' }]  ← 12시 아래·13시 오른쪽이 만나는 안쪽 꺾임
 */
// 안쪽 꺾임을 그리는 최소 폭(분). 이어지는 폭이나 계단 한 칸이 이보다 좁으면(시간을 1분 단위로 직접 입력한 경우)
// 4px 곡선이 들어갈 자리가 없어 오히려 어색해 보이므로 그리지 않습니다.
export const FILLET_MIN = 5;

/**
 * 위 행 조각(prev)과 이 행 조각(piece)이 이어지는 곳 양 끝의 안쪽 꺾임. 양쪽 끝이 같으면 꺾이지 않음.
 * 참고: splitByHour 조각은 항상 [시작~60], [0~60], [0~끝] 모양이라 실제로는
 *       'left/above'(위 행이 행 중간에서 시작)와 'right/below'(아래 행이 행 중간에서 끝남) 두 가지만 생깁니다.
 *       나머지 두 경우는 모양 계산을 일반적으로 맞춰 두기 위한 대비용입니다.
 */
export function innerCorners(prev, piece, overlapFrom, overlapTo) {
  const fillets = [];
  if (overlapTo - overlapFrom < FILLET_MIN) return fillets;
  const wide = (a, b) => a - b >= FILLET_MIN; // 한쪽이 다른 쪽보다 충분히 넓을 때만
  if (wide(piece.from, prev.from)) fillets.push({ x: overlapFrom, side: 'left', at: 'below' });
  if (wide(prev.from, piece.from)) fillets.push({ x: overlapFrom, side: 'left', at: 'above' });
  if (wide(prev.to, piece.to)) fillets.push({ x: overlapTo, side: 'right', at: 'below' });
  if (wide(piece.to, prev.to)) fillets.push({ x: overlapTo, side: 'right', at: 'above' });
  return fillets;
}

export function blockShape(pieces, { continuesFromPrev = false, continuesToNext = false } = {}) {
  return pieces.map((piece, i) => {
    const prev = pieces[i - 1];
    const next = pieces[i + 1];
    const topOpen = !prev && !continuesFromPrev; // 위쪽이 블록의 진짜 시작
    const bottomOpen = !next && !continuesToNext; // 아래쪽이 블록의 진짜 끝
    const overlapFrom = prev ? Math.max(prev.from, piece.from) : 0;
    const overlapTo = prev ? Math.min(prev.to, piece.to) : 0;
    // 모서리 바로 위(아래)에 같은 블록 조각이 이어져 있으면 각지게, 아니면 바깥 모서리라 둥글게
    // (왼쪽 모서리 x = from, 오른쪽 모서리 x = to 가 위/아래 조각 범위 안에 들어가는지로 판단)
    const coversLeft = (p) => p.from <= piece.from && piece.from < p.to;
    const coversRight = (p) => p.from < piece.to && piece.to <= p.to;
    return {
      round: {
        tl: prev ? !coversLeft(prev) : topOpen,
        tr: prev ? !coversRight(prev) : topOpen,
        bl: next ? !coversLeft(next) : bottomOpen,
        br: next ? !coversRight(next) : bottomOpen,
      },
      insetLeft: piece.from > 0,
      insetRight: piece.to < 60,
      link:
        prev && overlapFrom < overlapTo
          ? { from: overlapFrom, to: overlapTo, insetLeft: overlapFrom > 0, insetRight: overlapTo < 60 }
          : null,
      fillets: prev && overlapFrom < overlapTo ? innerCorners(prev, piece, overlapFrom, overlapTo) : [],
    };
  });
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

/**
 * 블록을 꾹 눌러 옮길 때 적용될 시간. 길이는 그대로, 이동량은 5분 단위.
 *  - deltaMin: 누른 곳에서 마우스가 움직인 시간(분), dayShift: 옮겨 간 날짜 칸 수
 *  - 시작 시간은 그 날짜 00:00~23:55 안에 머묾 (끝은 자정을 넘을 수 있음)
 * 다른 블록과 겹치면 null. 예) 13:00~14:00 을 +32분 → 13:30~14:30
 */
export function moveRecord(record, deltaMin, dayShift, records) {
  const length = record.endMin - record.startMin;
  const moved = record.startMin + snapTo5(deltaMin);
  const startMin = Math.min(Math.max(moved, 0), MINUTES_PER_DAY - SNAP_STEP);
  const next = { date: addDays(record.date, dayShift), startMin, endMin: startMin + length };
  return isOverlap({ ...record, ...next }, records) ? null : next;
}
