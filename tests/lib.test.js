// 순수 함수 테스트. 실행: npm test
// 각 테스트 이름이 "예시 입력 → 기대 결과" 입니다.
import { moveRecord } from '../src/lib/time.js';
import { textToDoc, docToText, initialDoc } from '../src/lib/memo.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  snapTo5, isOverlap, formatTime, formatRange, formatDuration, splitByDay, getRecordsForDate,
  formatTimeLabel, parseTimeInput, resolveEndInput, checkTimeRange, resizeRecord,
  blockShape, splitByHour, innerCorners,
} from '../src/lib/time.js';
import { normalizeColor } from '../src/lib/colors.js';
import { columnWidth, parsePx, nearestIndex, firstIndex } from '../src/lib/layout.js';
import { addDays, daysBetween, formatRangeTitle, formatMonthDay, weekdayLabel } from '../src/lib/date.js';
import {
  initStorage, loadRecords, saveRecords, loadDayMemos, getDayMemo, setDayMemo, RECORDS_KEY, loadView, saveView,
  loadPlans, savePlans, PLANS_KEY, loadCategories, saveCategories, CATEGORIES_KEY,
} from '../src/lib/storage.js';
import {
  findCategory, blockColor, UNCATEGORIZED_COLOR, toggleCategoryId, colorizeBlocks, nextCategoryColor, addCategory, renameCategory,
  recolorCategory, removeCategory, countBlocksInCategory, clearCategoryFromBlocks, moveCategory, titleForCategory,
} from '../src/lib/categories.js';
import { COLOR_NAMES } from '../src/lib/colors.js';
import {
  mondayOf, dayPeriod, weekPeriod, rangePeriod, periodLength, shiftPeriod, formatPeriodTitle, titleParts, periodFromRecordView,
  recordViewFromPeriod, changePeriodType, periodIncludes, recordViewLabel,
} from '../src/lib/period.js';
import { monthList, monthWeeks, daysInMonth, addMonths, nextSelection, dayMark } from '../src/lib/calendar.js';
import { minutesInPeriod, computeStats, formatHoursMinutes, donutAngles, periodTotalMin, groupCssColor } from '../src/lib/stats.js';

// 테스트용 가짜 localStorage (브라우저 밖에서도 돌리기 위해)
function fakeStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}
const rec = (id, date, startMin, endMin) => ({ id, date, startMin, endMin, title: id, color: 'time-01', memo: '' });
const t = (h, m = 0) => h * 60 + m;

// ---------- snapTo5 ----------
for (const [input, expected] of [[17, 15], [18, 20], [22, 20], [23, 25], [15, 15], [0, 0], [1438, 1440]]) {
  test(`snapTo5(${input}) → ${expected}`, () => assert.equal(snapTo5(input), expected));
}

// ---------- isOverlap ----------
const existing = [rec('a', '2026-12-02', t(9), t(10, 40)), rec('b', '2026-12-02', t(13), t(15, 25))];
test('isOverlap: 10:00~11:00 (09:00~10:40과 겹침) → true', () =>
  assert.equal(isOverlap(rec('n', '2026-12-02', t(10), t(11)), existing), true));
test('isOverlap: 10:40~13:00 (끝=시작, 딱 붙음) → false', () =>
  assert.equal(isOverlap(rec('n', '2026-12-02', t(10, 40), t(13)), existing), false));
test('isOverlap: 12:00~16:00 (13:00~15:25를 감쌈) → true', () =>
  assert.equal(isOverlap(rec('n', '2026-12-02', t(12), t(16)), existing), true));
test('isOverlap: 다른 날짜 같은 시간 → false', () =>
  assert.equal(isOverlap(rec('n', '2026-12-03', t(9), t(10)), existing), false));
test('isOverlap: 자기 자신(id 같음)은 비교 안 함 → false', () =>
  assert.equal(isOverlap(rec('b', '2026-12-02', t(13), t(16)), existing), false));
test('isOverlap: 12/2 23:00~다음날 01:00 vs 12/3 00:30~02:00 → true', () =>
  assert.equal(isOverlap(rec('n', '2026-12-03', t(0, 30), t(2)), [rec('x', '2026-12-02', t(23), t(25))]), true));
test('isOverlap: 12/2 23:00~다음날 01:00 vs 12/3 01:00~02:00 → false', () =>
  assert.equal(isOverlap(rec('n', '2026-12-03', t(1), t(2)), [rec('x', '2026-12-02', t(23), t(25))]), false));

// ---------- formatRange / formatTime ----------
test('formatRange(780, 925) → "13:00~15:25"', () => assert.equal(formatRange(780, 925), '13:00~15:25'));
test('formatRange(540, 640) → "09:00~10:40"', () => assert.equal(formatRange(540, 640), '09:00~10:40'));
test('formatRange(1380, 1530) → "23:00~01:30" (자정 넘김)', () => assert.equal(formatRange(1380, 1530), '23:00~01:30'));
test('formatTime(1440) → "24:00"', () => assert.equal(formatTime(1440), '24:00'));

// ---------- formatDuration ----------
for (const [input, expected] of [[145, '2시간 25분'], [60, '1시간'], [25, '25분'], [150, '2시간 30분'], [0, '0분']]) {
  test(`formatDuration(${input}) → "${expected}"`, () => assert.equal(formatDuration(input), expected));
}

// ---------- splitByDay / getRecordsForDate ----------
test('splitByDay: 하루 안 기록(13:00~15:25) → 조각 1개 그대로', () => {
  const pieces = splitByDay(rec('a', '2026-12-02', t(13), t(15, 25)));
  assert.equal(pieces.length, 1);
  assert.deepEqual([pieces[0].date, pieces[0].startMin, pieces[0].endMin], ['2026-12-02', 780, 925]);
});
test('splitByDay: 12/2 23:00~01:30 → [12/2 23:00~24:00, 12/3 00:00~01:30]', () => {
  const pieces = splitByDay(rec('a', '2026-12-02', t(23), t(25, 30)));
  assert.deepEqual(
    pieces.map((p) => [p.id, p.date, p.startMin, p.endMin, p.continuesFromPrev, p.continuesToNext]),
    [['a', '2026-12-02', 1380, 1440, false, true], ['a', '2026-12-03', 0, 90, true, false]],
  );
});
test('splitByDay: 12/31 22:00~02:00 → 두 번째 조각 날짜는 "2027-01-01"', () => {
  const pieces = splitByDay(rec('a', '2026-12-31', t(22), t(26)));
  assert.deepEqual(pieces.map((p) => p.date), ['2026-12-31', '2027-01-01']);
});
test('splitByDay: 끝이 딱 24:00(1440) → 다음 날 조각 없음', () => {
  assert.equal(splitByDay(rec('a', '2026-12-02', t(22), 1440)).length, 1);
});
test('getRecordsForDate(12/3) → 전날에서 넘어온 00:00~01:30 조각 포함', () => {
  const all = [rec('a', '2026-12-02', t(23), t(25, 30)), rec('b', '2026-12-03', t(9), t(10))];
  assert.deepEqual(getRecordsForDate(all, '2026-12-03').map((p) => [p.id, p.startMin, p.endMin]), [['a', 0, 90], ['b', 540, 600]]);
});

// ---------- date ----------
test('addDays("2026-12-31", 1) → "2027-01-01"', () => assert.equal(addDays('2026-12-31', 1), '2027-01-01'));
test('daysBetween("2026-12-02", "2026-12-03") → 1', () => assert.equal(daysBetween('2026-12-02', '2026-12-03'), 1));

// ---------- storage ----------
test('initStorage: 비어 있으면 → 샘플 2개(오전 업무, Claude Code 강의) + 하루 메모 1개 저장', () => {
  const s = fakeStorage();
  const { records, dayMemos } = initStorage(s);
  assert.deepEqual(records.map((r) => r.title), ['오전 업무', 'Claude Code 강의']);
  assert.equal(dayMemos.length, 1);
  assert.equal(loadRecords(s).length, 2); // 실제로 저장소에 들어갔는지
});
test('initStorage: 이미 기록이 있으면 → 샘플 넣지 않음', () => {
  const s = fakeStorage();
  saveRecords([rec('mine', '2026-12-03', t(9), t(10))], s);
  assert.deepEqual(initStorage(s).records.map((r) => r.id), ['mine']);
});
test('initStorage: 기록을 다 지워서 [] 저장된 상태 → 샘플 다시 안 생김', () => {
  const s = fakeStorage();
  saveRecords([], s);
  assert.deepEqual(initStorage(s).records, []);
});
test('saveRecords → loadRecords: 저장한 그대로 불러옴', () => {
  const s = fakeStorage();
  const data = [rec('a', '2026-12-02', t(23), t(25, 30))];
  saveRecords(data, s);
  assert.deepEqual(loadRecords(s), data);
});
test('loadRecords: 저장값이 깨진 JSON → [] (앱이 멈추지 않음)', () => {
  const s = fakeStorage();
  s.setItem(RECORDS_KEY, '{망가진');
  assert.deepEqual(loadRecords(s), []);
});
test('setDayMemo/getDayMemo: 12/3에 "할 일" 저장 → getDayMemo(12/3) = "할 일", 12/4 = ""', () => {
  const memos = setDayMemo(loadDayMemos(fakeStorage()), '2026-12-03', '할 일');
  assert.equal(getDayMemo(memos, '2026-12-03'), '할 일');
  assert.equal(getDayMemo(memos, '2026-12-04'), '');
});
test('setDayMemo: 같은 날짜에 다시 쓰면 → 덮어쓰기(1개 유지), 빈 글이면 → 삭제', () => {
  let memos = setDayMemo([], '2026-12-03', '처음');
  memos = setDayMemo(memos, '2026-12-03', '수정');
  assert.deepEqual(memos, [{ date: '2026-12-03', text: '수정' }]);
  assert.deepEqual(setDayMemo(memos, '2026-12-03', '  '), []);
});

// ---------- 3차: 계획 저장 ----------
test('loadPlans: 저장된 계획 없음 → [] (샘플 안 넣음)', () => assert.deepEqual(loadPlans(fakeStorage()), []));
test('savePlans → loadPlans: 저장한 그대로 불러옴, 키는 "timetraker.plans"', () => {
  const s = fakeStorage();
  const data = [rec('p1', '2026-12-02', t(9), t(10))];
  savePlans(data, s);
  assert.equal(PLANS_KEY, 'timetraker.plans');
  assert.deepEqual(loadPlans(s), data);
});
test('savePlans: 계획을 저장해도 → 기존 기록(timetraker.records) 글자 하나 안 바뀜', () => {
  const s = fakeStorage();
  saveRecords([rec('mine', '2026-12-02', t(9), t(10))], s);
  const before = s.getItem(RECORDS_KEY);
  savePlans([rec('p1', '2026-12-02', t(9), t(10))], s);
  assert.equal(s.getItem(RECORDS_KEY), before);
  assert.deepEqual(loadRecords(s).map((r) => r.id), ['mine']);
});
test('initStorage: 기록이 이미 있는 사용자 → 계획 기능이 생겨도 기록 그대로, 계획은 []', () => {
  const s = fakeStorage();
  saveRecords([rec('mine', '2026-12-02', t(9), t(10))], s);
  assert.deepEqual(initStorage(s).records.map((r) => r.id), ['mine']);
  assert.deepEqual(loadPlans(s), []);
});
test('loadPlans: 깨진 JSON → [], hex 색 → 색 이름으로', () => {
  const s = fakeStorage();
  s.setItem(PLANS_KEY, '{망가진');
  assert.deepEqual(loadPlans(s), []);
  s.setItem(PLANS_KEY, JSON.stringify([{ ...rec('p', '2026-12-02', 0, 60), color: '#E040FB' }]));
  assert.equal(loadPlans(s)[0].color, 'time-03');
});

// ---------- 4단계: 시간 팝업 ----------
for (const [input, expected] of [['13:07', 787], ['9:05', 545], ['1307', 787], ['24:00', 1440], ['13:7', null], ['25:00', null], ['13:60', null], ['abc', null], ['', null]]) {
  test(`parseTimeInput("${input}") → ${expected}`, () => assert.equal(parseTimeInput(input), expected));
}
test('resolveEndInput: 시작 23:00, "00:30" 입력 → 1470 (다음 날 00:30)', () => assert.equal(resolveEndInput(30, t(23)), 1470));
test('resolveEndInput: 시작 13:00, "15:25" 입력 → 925 (같은 날)', () => assert.equal(resolveEndInput(925, t(13)), 925));
test('formatTimeLabel(1445) → "다음 날 00:05"', () => assert.equal(formatTimeLabel(1445), '다음 날 00:05'));
test('formatTimeLabel(1440) → "24:00", formatTimeLabel(925) → "15:25"', () => {
  assert.equal(formatTimeLabel(1440), '24:00');
  assert.equal(formatTimeLabel(925), '15:25');
});
{
  const others = [rec('a', '2026-12-02', t(9), t(10, 40)), rec('b', '2026-12-02', t(13), t(15, 25))];
  const b = others[1];
  test('checkTimeRange: 13:00~15:26 (1분 늘림) → null(가능)', () => assert.equal(checkTimeRange(b, t(13), t(15, 26), others), null));
  test('checkTimeRange: 시작 15:25 = 종료 15:25 (0분) → "order"', () => assert.equal(checkTimeRange(b, t(15, 25), t(15, 25), others), 'order'));
  test('checkTimeRange: 시작 15:24 ~ 종료 15:25 (최소 1분) → null', () => assert.equal(checkTimeRange(b, t(15, 24), t(15, 25), others), null));
  test('checkTimeRange: 시작 10:39 (오전 업무 10:40까지와 겹침) → "overlap"', () => assert.equal(checkTimeRange(b, t(10, 39), t(15, 25), others), 'overlap'));
  test('checkTimeRange: 시작 10:40 (딱 붙음) → null', () => assert.equal(checkTimeRange(b, t(10, 40), t(15, 25), others), null));
  test('checkTimeRange: 오전 업무 시작 -5분 → 08:55 → null, 시작 00:03에서 -5분 → "range"', () => {
    assert.equal(checkTimeRange(others[0], t(8, 55), t(10, 40), others), null);
    assert.equal(checkTimeRange(others[0], -2, t(10, 40), others), 'range');
  });
  test('checkTimeRange: 23:00~23:55 에서 종료 +10분 → 다음 날 00:05(1445) → null', () => {
    const late = rec('c', '2026-12-02', t(23), t(23, 55));
    assert.equal(checkTimeRange(late, t(23), 1445, [late]), null);
  });
  test('checkTimeRange: 다음 날 00:00~01:00 기록이 있으면 종료 다음 날 00:05 → "overlap"', () => {
    const late = rec('c', '2026-12-02', t(23), t(23, 55));
    const nextDay = rec('d', '2026-12-03', 0, t(1));
    assert.equal(checkTimeRange(late, t(23), 1445, [late, nextDay]), 'overlap');
  });
}

// ---------- 5단계: 여러 날 화면 ----------
test('formatRangeTitle("2026-12-02", 7) → "2026.12.02 ~ 12.08"', () => assert.equal(formatRangeTitle('2026-12-02', 7), '2026.12.02 ~ 12.08'));
test('formatRangeTitle("2026-12-02", 3) → "2026.12.02 ~ 12.04"', () => assert.equal(formatRangeTitle('2026-12-02', 3), '2026.12.02 ~ 12.04'));
test('formatRangeTitle("2026-12-30", 7) → "12.30 ~ 01.05" (연도 넘김)', () => assert.equal(formatRangeTitle('2026-12-30', 7), '12.30 ~ 01.05'));
test('formatMonthDay("2026-12-02") → "12.02", weekdayLabel → "수"', () => {
  assert.equal(formatMonthDay('2026-12-02'), '12.02');
  assert.equal(weekdayLabel('2026-12-02'), '수');
});
test('addDays("2026-12-02", -7) → "2026-11-25" (◀ 주 화면)', () => assert.equal(addDays('2026-12-02', -7), '2026-11-25'));
test('loadView: 저장 없음 → 1(일), saveView(3) → 3, 이상한 값 → 1', () => {
  const s = fakeStorage();
  assert.equal(loadView(s), 1);
  saveView(3, s);
  assert.equal(loadView(s), 3);
  s.setItem('timetraker.view', '99');
  assert.equal(loadView(s), 1);
});

// ---------- 색상 새 값 ----------
for (const [input, expected] of [['time-03', 'time-03'], ['#FF5252', 'time-01'], ['#ff6e40', 'time-16'], ['#3B7BE0', 'time-06'], ['#cf4f2a', 'time-16'], ['#DD2C00', 'time-16'], ['#00bfa5', 'time-09'], ['#1FA187', 'time-09'], ['#123456', 'time-06'], [undefined, 'time-06']]) {
  test(`normalizeColor(${JSON.stringify(input)}) → "${expected}"`, () => assert.equal(normalizeColor(input), expected));
}
test('loadRecords: hex로 저장된 기록 → 같은 번호 이름으로, 이름으로 저장된 기록은 그대로', () => {
  const s = fakeStorage();
  s.setItem(RECORDS_KEY, JSON.stringify([{ ...rec('a', '2026-12-02', 0, 60), color: '#E040FB' }, { ...rec('b', '2026-12-02', 60, 120), color: 'time-12' }]));
  assert.deepEqual(loadRecords(s).map((r) => r.color), ['time-03', 'time-12']);
});

test('tokens.css 의 --time-01~16 값 = colors.js 지금 팔레트(3차)', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('../src/styles/tokens.css', import.meta.url), 'utf8');
  const fromCss = [...css.matchAll(/--time-(\d\d): (#[0-9a-f]{6});/gi)].map((m) => m[2].toLowerCase());
  assert.equal(fromCss.length, 16);
  fromCss.forEach((hex, i) => assert.equal(normalizeColor(hex), `time-${String(i + 1).padStart(2, '0')}`));
  assert.deepEqual(fromCss.slice(8), ['#00bfa5', '#00c853', '#63d818', '#a5df00', '#fbc900', '#ffab00', '#ff6d00', '#dd2c00']);
});

// ---------- resizeRecord (블록 끝을 끌어 시간 수정) ----------
{
  const day = '2026-12-02';
  const a = rec('a', day, t(9), t(10, 40)); // 오전 업무 09:00~10:40
  const b = rec('b', day, t(13), t(15, 25)); // 강의 13:00~15:25
  const c = rec('c', day, t(17), t(18)); // 17:00~18:00
  const all = [a, b, c];
  const cases = [
    ['끝 15:32로 끌기 → 15:30 (5분 스냅)', b, 'end', t(15, 32), [t(13), t(15, 30)]],
    ['끝 15:33로 끌기 → 15:35 (5분 스냅)', b, 'end', t(15, 33), [t(13), t(15, 35)]],
    ['끝을 다른 줄 16:20으로 → 13:00~16:20', b, 'end', t(16, 20), [t(13), t(16, 20)]],
    ['끝을 17:30(다음 기록 안)까지 → 17:00에서 멈춤', b, 'end', t(17, 30), [t(13), t(17)]],
    ['끝을 시작보다 앞(12:00)으로 → 13:05 (최소 5분)', b, 'end', t(12), [t(13), t(13, 5)]],
    ['시작 12:10으로 끌기 → 12:10~15:25', b, 'start', t(12, 8), [t(12, 10), t(15, 25)]],
    ['시작을 10:00(앞 기록 안)까지 → 10:40에서 멈춤', b, 'start', t(10), [t(10, 40), t(15, 25)]],
    ['시작을 끝보다 뒤(16:00)로 → 15:20 (최소 5분)', b, 'start', t(16), [t(15, 20), t(15, 25)]],
    ['시작을 00:00보다 앞(-20분)으로 → 00:00', a, 'start', -20, [0, t(10, 40)]],
    ['시작을 10:30으로 (앞 기록 끝 10:40과 맞닿은 곳에서 멈춤) → 10:40~15:25', b, 'start', t(10, 30), [t(10, 40), t(15, 25)]],
  ];
  for (const [name, record, edge, target, [startMin, endMin]] of cases) {
    test(`resizeRecord: ${name}`, () => assert.deepEqual(resizeRecord(record, edge, target, all), { startMin, endMin }));
  }
  test('resizeRecord: 23:00~23:55 끝을 24:00(1440)까지 → 23:00~24:00', () =>
    assert.deepEqual(resizeRecord(rec('n', day, t(23), t(23, 55)), 'end', 1440, []), { startMin: t(23), endMin: 1440 }));
  test('resizeRecord: 자정 넘는 23:00~다음 날 01:30, 다음 날 칸에서 끝을 02:00(1560)으로 → 23:00~1560', () =>
    assert.deepEqual(resizeRecord(rec('n', day, t(23), 1530), 'end', 1560, []), { startMin: t(23), endMin: 1560 }));
  test('resizeRecord: 다음 날 00:30에 시작하는 기록이 있으면 23:00~23:55 끝을 01:00(1500)으로 → 1470(다음 날 00:30)에서 멈춤', () =>
    assert.deepEqual(resizeRecord(rec('n', day, t(23), t(23, 55)), 'end', 1500, [rec('m', '2026-12-03', 30, 90)]), { startMin: t(23), endMin: 1470 }));
  test('resizeRecord: 앞 기록이 10:41에 끝나면(1분 단위) 시작을 10:40으로 → 10:41에서 멈춤', () =>
    assert.deepEqual(resizeRecord(b, 'start', t(10, 40), [rec('x', day, t(10), t(10, 41)), b]), { startMin: t(10, 41), endMin: t(15, 25) }));
}

// ---------- 3차 2단계: 블록 모양(둥근 모서리·이어짐·틈) ----------
const shapeOf = (s, e, cont) => blockShape(splitByHour(s, e), cont);
const corners = (shape) => Object.entries(shape.round).filter(([, v]) => v).map(([k]) => k).join(',');
test('blockShape: 13:00~14:00 (한 행 꽉 채움) → 네 모서리 둥글게, 들임 없음, 연결 없음', () => {
  const [a] = shapeOf(t(13), t(14));
  assert.equal(corners(a), 'tl,tr,bl,br');
  assert.deepEqual([a.insetLeft, a.insetRight, a.link], [false, false, null]);
});
test('blockShape: 14:20~14:40 (행 중간) → 네 모서리 둥글게, 양쪽 끝 들임(다른 블록과 2px 틈)', () => {
  const [a] = shapeOf(t(14, 20), t(14, 40));
  assert.equal(corners(a), 'tl,tr,bl,br');
  assert.deepEqual([a.insetLeft, a.insetRight], [true, true]);
});
test('blockShape: 11:00~13:20 (계단) → 11시 위 두 모서리 / 12시 오른쪽 아래 / 13시 아래 두 모서리', () => {
  const [a, b, c] = shapeOf(t(11), t(13, 20));
  assert.equal(corners(a), 'tl,tr');
  assert.equal(corners(b), 'br');
  assert.equal(corners(c), 'bl,br');
});
test('blockShape: 11:00~13:20 → 줄 사이 연결: 12시 0~60, 13시 0~20(오른쪽 끝 들임)', () => {
  const [a, b, c] = shapeOf(t(11), t(13, 20));
  assert.equal(a.link, null);
  assert.deepEqual(b.link, { from: 0, to: 60, insetLeft: false, insetRight: false });
  assert.deepEqual(c.link, { from: 0, to: 20, insetLeft: false, insetRight: true });
  assert.deepEqual([c.insetLeft, c.insetRight], [false, true]);
});
test('blockShape: 07:30~08:40 → 7시 위 두 모서리+오른쪽 아래, 8시 왼쪽 위+아래 두 모서리, 연결 30~40', () => {
  const [a, b] = shapeOf(t(7, 30), t(8, 40));
  assert.equal(corners(a), 'tl,tr,br'); // 왼쪽 아래(30분 지점)는 안쪽으로 꺾이는 모서리 → 각지게
  assert.equal(corners(b), 'tl,bl,br'); // 오른쪽 위(40분 지점)도 안쪽으로 꺾임 → 각지게
  assert.deepEqual(b.link, { from: 30, to: 40, insetLeft: true, insetRight: true });
});
test('blockShape: 08:40~09:30 (위아래가 겹치지 않음) → 연결 없음, 떨어진 두 조각 모두 네 모서리 둥글게', () => {
  const [a, b] = shapeOf(t(8, 40), t(9, 30));
  assert.equal(b.link, null);
  assert.equal(corners(a), 'tl,tr,bl,br');
  assert.equal(corners(b), 'tl,tr,bl,br');
});
test('blockShape: 08:40~09:40 (끝과 시작이 딱 맞닿음, 겹침 0) → 연결 없음, 네 모서리 모두 둥글게', () => {
  const [a, b] = shapeOf(t(8, 40), t(9, 40));
  assert.equal(b.link, null);
  assert.equal(corners(a), 'tl,tr,bl,br');
  assert.equal(corners(b), 'tl,tr,bl,br');
});
test('blockShape: 자정에서 이어지는 조각(00:00~01:30, 전날에서 넘어옴) → 맨 위 모서리는 각지게', () => {
  const [a, b] = shapeOf(0, t(1, 30), { continuesFromPrev: true });
  assert.equal(corners(a), 'br');
  assert.equal(corners(b), 'bl,br');
});
test('blockShape: 다음 날로 이어지는 조각(23:00~24:00) → 아래 모서리는 각지게', () => {
  const [a] = shapeOf(t(23), t(24), { continuesToNext: true });
  assert.equal(corners(a), 'tl,tr');
});

// ---------- 3차 2단계 보완: 안쪽(오목한) 모서리 ----------
test('blockShape 안쪽 모서리: 13:00~14:00 (한 행) → 없음', () => {
  assert.deepEqual(shapeOf(t(13), t(14))[0].fillets, []);
});
test('blockShape 안쪽 모서리: 11:00~13:00 (꽉 찬 두 행, 직사각형) → 없음', () => {
  assert.deepEqual(shapeOf(t(11), t(13)).flatMap((p) => p.fillets), []);
});
test('blockShape 안쪽 모서리: 11:00~13:20 → 13시 행 20분 지점 오른쪽 아래에 1개', () => {
  const [a, b, c] = shapeOf(t(11), t(13, 20));
  assert.deepEqual(a.fillets, []);
  assert.deepEqual(b.fillets, []); // 11시·12시는 폭이 같아 꺾이지 않음
  assert.deepEqual(c.fillets, [{ x: 20, side: 'right', at: 'below' }]);
});
test('blockShape 안쪽 모서리: 07:30~08:40 → 30분 지점 왼쪽(위 행이 좁음) + 40분 지점 오른쪽(아래 행이 좁음)', () => {
  const [, b] = shapeOf(t(7, 30), t(8, 40));
  assert.deepEqual(b.fillets, [
    { x: 30, side: 'left', at: 'above' },
    { x: 40, side: 'right', at: 'below' },
  ]);
});
test('blockShape 안쪽 모서리: 07:00~08:40 (오전 업무) → 40분 지점 오른쪽 아래 1개', () => {
  const [, b] = shapeOf(t(7), t(8, 40));
  assert.deepEqual(b.fillets, [{ x: 40, side: 'right', at: 'below' }]);
});
test('blockShape 안쪽 모서리: 08:40~09:30 (위아래가 떨어짐) → 없음', () => {
  assert.deepEqual(shapeOf(t(8, 40), t(9, 30)).flatMap((p) => p.fillets), []);
});
test('blockShape 안쪽 모서리: 07:30~09:00 → 8시 행 30분 지점 왼쪽 위 1개', () => {
  const [, b] = shapeOf(t(7, 30), t(9));
  assert.deepEqual(b.fillets, [{ x: 30, side: 'left', at: 'above' }]);
});
test('blockShape: 안쪽 모서리가 있는 자리의 바깥 모서리는 각지게(이어짐) — 07:30~08:40 7시 왼쪽 아래, 8시 오른쪽 위', () => {
  const [a, b] = shapeOf(t(7, 30), t(8, 40));
  assert.equal(a.round.bl, false);
  assert.equal(b.round.tr, false);
});
test('innerCorners: 네 가지 경우 직접 확인 — 위 행이 왼쪽으로 넓음 → left/below, 오른쪽으로 넓음 → right/below', () => {
  assert.deepEqual(innerCorners({ from: 0, to: 60 }, { from: 20, to: 40 }, 20, 40), [
    { x: 20, side: 'left', at: 'below' },
    { x: 40, side: 'right', at: 'below' },
  ]);
});
test('innerCorners: 아래 행이 양쪽으로 넓음 → left/above, right/above', () => {
  assert.deepEqual(innerCorners({ from: 20, to: 40 }, { from: 0, to: 60 }, 20, 40), [
    { x: 20, side: 'left', at: 'above' },
    { x: 40, side: 'right', at: 'above' },
  ]);
});
test('blockShape 안쪽 모서리: 07:00~08:59 (계단 한 칸 1분, 직접 입력) → 그리지 않음', () => {
  assert.deepEqual(shapeOf(t(7), t(8, 59)).flatMap((p) => p.fillets), []);
});
test('blockShape 안쪽 모서리: 07:01~08:30 → 1분짜리 왼쪽 계단은 안 그림, 30분 지점 오른쪽 아래만', () => {
  assert.deepEqual(shapeOf(t(7, 1), t(8, 30)).flatMap((p) => p.fillets), [{ x: 30, side: 'right', at: 'below' }]);
});
test('blockShape 안쪽 모서리: 07:58~08:59 (이어지는 폭 1분) → 그리지 않음', () => {
  assert.deepEqual(shapeOf(t(7, 58), t(8, 59)).flatMap((p) => p.fillets), []);
});
test('blockShape 안쪽 모서리: 07:00~08:55 (계단 한 칸 5분 = 최소) → 55분 지점 오른쪽 아래 1개', () => {
  assert.deepEqual(shapeOf(t(7), t(8, 55))[1].fillets, [{ x: 55, side: 'right', at: 'below' }]);
});
test('blockShape 안쪽 모서리: 07:50~08:55 (이어지는 폭 5분 = 최소) → 50분 왼쪽 위 + 55분 오른쪽 아래', () => {
  assert.deepEqual(shapeOf(t(7, 50), t(8, 55))[1].fillets, [
    { x: 50, side: 'left', at: 'above' },
    { x: 55, side: 'right', at: 'below' },
  ]);
});
test('blockShape 안쪽 모서리: 전날에서 이어진 00:00~01:20 → 1시 행 20분 지점 오른쪽 아래 1개', () => {
  const [a, b] = shapeOf(0, t(1, 20), { continuesFromPrev: true });
  assert.deepEqual(a.fillets, []);
  assert.deepEqual(b.fillets, [{ x: 20, side: 'right', at: 'below' }]);
});

// ---------- 3차 3단계: 칸 사이 간격 ----------
test('columnWidth(1372, 7, 8) → (1372 − 48) ÷ 7 = 189.142…', () => assert.ok(Math.abs(columnWidth(1372, 7, 8) - 1324 / 7) < 1e-9));
test('columnWidth(1000, 3, 8) → (1000 − 16) ÷ 3 = 328', () => assert.equal(columnWidth(1000, 3, 8), 328));
test('columnWidth(500, 1, 8) → 500 (칸 1개면 간격 없음)', () => assert.equal(columnWidth(500, 1, 8), 500));
test('columnWidth: 열 폭 × 7 + 간격 × 6 = 전체 폭 (한 화면에 7칸이 딱 들어감)', () => {
  const w = columnWidth(1372, 7, 8);
  assert.ok(Math.abs(w * 7 + 8 * 6 - 1372) < 1e-9);
});
test('columnWidth: 폭 0(아직 안 잼) → 0, 간격이 폭보다 큼 → 0 (음수 안 됨)', () => {
  assert.equal(columnWidth(0, 7, 8), 0);
  assert.equal(columnWidth(20, 7, 8), 0);
});
test('parsePx(" 8px") → 8, parsePx("") → 기본값', () => {
  assert.equal(parsePx(' 8px'), 8);
  assert.equal(parsePx('', 8), 8);
  assert.equal(parsePx(undefined), 0);
});
test('nearestIndex: step 197(열 189 + 간격 8) — x 300 → 2, x 98 → 0, x 99 → 1', () => {
  assert.equal(nearestIndex(300, 197), 2);
  assert.equal(nearestIndex(98, 197), 0);
  assert.equal(nearestIndex(99, 197), 1);
});
test('firstIndex: step 197 — x 196(간격 위에 멈춤) → 0, x 197 → 1, step 0(아직 안 잼) → 0', () => {
  assert.equal(firstIndex(196, 197), 0);
  assert.equal(firstIndex(197, 197), 1);
  assert.equal(firstIndex(500, 0), 0);
});

// ---------- 카테고리 (4차) ----------
const CATS = [
  { id: 'c1', name: '집중시간', color: 'time-08' },
  { id: 'c2', name: '식사', color: 'time-14' },
];
test('findCategory: categoryId 없음 → null (미분류)', () => assert.equal(findCategory(CATS, undefined), null));
test('findCategory: 지워진 카테고리 id → null (미분류)', () => assert.equal(findCategory(CATS, 'gone'), null));
test('findCategory: "c2" → 식사', () => assert.equal(findCategory(CATS, 'c2').name, '식사'));
test('blockColor: 카테고리 없는 기록(저장 색 time-01) → 미분류 회색 text-disabled', () =>
  assert.equal(blockColor({ color: 'time-01' }, CATS, 'record'), 'text-disabled'));
test('blockColor: 카테고리 없는 계획 → 저장된 색 time-01 그대로', () =>
  assert.equal(blockColor({ color: 'time-01' }, CATS, 'plan'), 'time-01'));
test('blockColor: 지워진 카테고리를 가리키는 계획 → 저장된 색 time-01 그대로', () =>
  assert.equal(blockColor({ color: 'time-01', categoryId: 'gone' }, CATS, 'plan'), 'time-01'));
test('blockColor: 카테고리가 있는 계획 → 지금처럼 카테고리 색 time-08', () =>
  assert.equal(blockColor({ color: 'time-01', categoryId: 'c1' }, CATS, 'plan'), 'time-08'));
test('미분류 색: 기록 블록과 통계 화면이 같은 회색', () =>
  assert.equal(groupCssColor(null), `var(--${UNCATEGORIZED_COLOR})`));
test('blockColor: categoryId c1 → 카테고리 색 time-08', () =>
  assert.equal(blockColor({ color: 'time-01', categoryId: 'c1' }, CATS), 'time-08'));
test('blockColor: 카테고리 색을 time-03으로 바꾸면 → 블록도 time-03', () =>
  assert.equal(blockColor({ color: 'time-01', categoryId: 'c1' }, [{ ...CATS[0], color: 'time-03' }]), 'time-03'));
test('blockColor: 지워진 카테고리를 가리키는 기록 → 미분류 회색', () =>
  assert.equal(blockColor({ color: 'time-01', categoryId: 'gone' }, CATS), 'text-disabled'));
test('toggleCategoryId: 미분류에서 c1 클릭 → c1', () => assert.equal(toggleCategoryId(undefined, 'c1'), 'c1'));
test('toggleCategoryId: c1에서 c2 클릭 → c2 (1개만 선택)', () => assert.equal(toggleCategoryId('c1', 'c2'), 'c2'));
test('toggleCategoryId: c1에서 c1 다시 클릭 → undefined (미분류)', () =>
  assert.equal(toggleCategoryId('c1', 'c1'), undefined));

test('loadCategories: 저장된 것 없음 → [] (처음엔 카테고리 없음)', () => assert.deepEqual(loadCategories(fakeStorage()), []));
test('loadCategories: 저장 → 불러오기 하면 같은 값', () => {
  const s = fakeStorage();
  saveCategories(CATS, s);
  assert.deepEqual(loadCategories(s), CATS);
});
test('loadCategories: 깨진 JSON → []', () => {
  const s = fakeStorage();
  s.setItem(CATEGORIES_KEY, '{oops');
  assert.deepEqual(loadCategories(s), []);
});
test('loadCategories: 이름 없는 항목은 빼고, 알 수 없는 색은 기본 색으로', () => {
  const s = fakeStorage();
  s.setItem(CATEGORIES_KEY, JSON.stringify([{ id: 'x' }, { id: 'c9', name: '알바', color: '???' }]));
  assert.deepEqual(loadCategories(s), [{ id: 'c9', name: '알바', color: 'time-06' }]);
});
test('기존 기록(categoryId 없음)을 불러와도 필드가 그대로 → 미분류', () => {
  const s = fakeStorage();
  const old = { id: 'r1', date: '2026-12-02', startMin: 60, endMin: 120, title: '강의', color: 'time-01', memo: '' };
  s.setItem(RECORDS_KEY, JSON.stringify([old]));
  const [loaded] = loadRecords(s);
  assert.deepEqual(loaded, old);
  assert.equal(findCategory(CATS, loaded.categoryId), null);
});
test('미분류로 바꾼 기록(categoryId: undefined)을 저장하면 → categoryId 키가 아예 안 남음', () => {
  const s = fakeStorage();
  saveRecords([{ ...rec('r1', '2026-12-02', 60, 120), categoryId: undefined }], s);
  assert.equal('categoryId' in JSON.parse(s.getItem(RECORDS_KEY))[0], false);
});
test('colorizeBlocks: 결과는 카테고리 색 time-08, 넣은 원래 목록의 color는 time-01 그대로', () => {
  const list = [{ ...rec('r1', '2026-12-02', 60, 120), categoryId: 'c1' }];
  const result = colorizeBlocks(list, CATS);
  assert.equal(result[0].color, 'time-08');
  assert.equal(list[0].color, 'time-01');
});
test('colorizeBlocks: 미분류 기록 → 화면 색만 회색, 원래 기록의 color는 그대로', () => {
  const item = { ...rec('r1', '2026-12-02', 60, 120), color: 'time-01' };
  assert.equal(colorizeBlocks([item], CATS, 'record')[0].color, 'text-disabled');
  assert.equal(item.color, 'time-01');
});
test('colorizeBlocks: 카테고리 없는 계획 → 원래 객체 그대로 (===)', () => {
  const item = rec('p1', '2026-12-02', 60, 120);
  assert.equal(colorizeBlocks([item], CATS, 'plan')[0], item);
});
test('계획에 categoryId를 붙여 저장 → 불러오기: categoryId·color 둘 다 그대로', () => {
  const s = fakeStorage();
  const plan = { ...rec('p1', '2026-12-02', 60, 120), categoryId: 'c1' };
  savePlans([plan], s);
  assert.deepEqual(loadPlans(s), [plan]);
});

// ---------- 4차 2단계: 카테고리 편집 ----------
test('nextCategoryColor: 카테고리 없음 → time-01', () => assert.equal(nextCategoryColor([], COLOR_NAMES), 'time-01'));
test('nextCategoryColor: time-01, time-03 사용 중 → 안 쓴 첫 색 time-02', () =>
  assert.equal(nextCategoryColor([{ color: 'time-01' }, { color: 'time-03' }], COLOR_NAMES), 'time-02'));
test('nextCategoryColor: 16색 모두 사용 → time-01부터 다시', () =>
  assert.equal(nextCategoryColor(COLOR_NAMES.map((color) => ({ color })), COLOR_NAMES), 'time-01'));
test('addCategory: "  운동 " 추가 → 이름 "운동"으로 맨 뒤에', () => {
  const result = addCategory(CATS, { id: 'c9', name: '  운동 ', color: 'time-05' });
  assert.deepEqual(result.at(-1), { id: 'c9', name: '운동', color: 'time-05' });
  assert.equal(result.length, CATS.length + 1);
});
test('addCategory: 빈 이름 "   " → 목록 그대로 (추가 안 함)', () =>
  assert.equal(addCategory(CATS, { id: 'c9', name: '   ', color: 'time-05' }), CATS));
test('addCategory: 이미 있는 id c1 → 목록 그대로 (중복 방지)', () =>
  assert.equal(addCategory(CATS, { id: 'c1', name: '새것', color: 'time-05' }), CATS));
test('renameCategory: c1 → "깊은 집중"', () =>
  assert.equal(findCategory(renameCategory(CATS, 'c1', '깊은 집중'), 'c1').name, '깊은 집중'));
test('renameCategory: 빈 이름 → 원래 이름 그대로', () => assert.equal(renameCategory(CATS, 'c1', '  '), CATS));
test('recolorCategory: c1 → time-12', () =>
  assert.equal(findCategory(recolorCategory(CATS, 'c1', 'time-12'), 'c1').color, 'time-12'));
test('removeCategory: c1 삭제 → c1 없음, 원래 목록은 그대로', () => {
  assert.equal(findCategory(removeCategory(CATS, 'c1'), 'c1'), null);
  assert.ok(findCategory(CATS, 'c1'));
});
test('countBlocksInCategory: c1 기록 2개 + 미분류 1개 → 2', () => {
  const list = [{ categoryId: 'c1' }, { categoryId: 'c1' }, {}];
  assert.equal(countBlocksInCategory(list, 'c1'), 2);
});
test('countBlocksInCategory: 아무도 안 쓰는 카테고리 → 0', () => assert.equal(countBlocksInCategory([{}], 'c1'), 0));
test('clearCategoryFromBlocks: c1 기록 → categoryId 키만 빠지고 업무·색·시간은 그대로, 다른 기록은 같은 객체', () => {
  const a = { ...rec('r1', '2026-12-02', 60, 120), categoryId: 'c1' };
  const b = { ...rec('r2', '2026-12-02', 120, 180), categoryId: 'c2' };
  const [ra, rb] = clearCategoryFromBlocks([a, b], 'c1');
  assert.deepEqual(ra, rec('r1', '2026-12-02', 60, 120));
  assert.equal('categoryId' in ra, false);
  assert.equal(rb, b);
});

// ---------- 카테고리 순서 바꾸기 ----------
const ORDER = ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id, color: 'time-01' }));
const ids = (list) => list.map((c) => c.id).join('');
test('moveCategory: abcd에서 a를 2번 자리로 → bcad', () => assert.equal(ids(moveCategory(ORDER, 'a', 2)), 'bcad'));
test('moveCategory: abcd에서 d를 맨 앞으로 → dabc', () => assert.equal(ids(moveCategory(ORDER, 'd', 0)), 'dabc'));
test('moveCategory: 범위를 넘으면 맨 앞/맨 뒤', () => {
  assert.equal(ids(moveCategory(ORDER, 'b', 99)), 'acdb');
  assert.equal(ids(moveCategory(ORDER, 'b', -5)), 'bacd');
});
test('moveCategory: 같은 자리·없는 id → 목록 그대로', () => {
  assert.equal(moveCategory(ORDER, 'b', 1), ORDER);
  assert.equal(moveCategory(ORDER, 'gone', 0), ORDER);
});
test('moveCategory: 원래 목록과 카테고리 내용은 그대로', () => {
  const moved = moveCategory(ORDER, 'a', 3);
  assert.equal(ids(ORDER), 'abcd');
  assert.equal(moved[3], ORDER[0]);
});
test('moveCategory: 바꾼 순서를 저장 → 불러오기 하면 같은 순서', () => {
  const s = fakeStorage();
  saveCategories(moveCategory(ORDER, 'a', 2), s);
  assert.equal(ids(loadCategories(s)), 'bcad');
});

// ---------- 카테고리 선택 → 업무 이름 자동 입력 (c1 집중시간, c2 식사) ----------
test('titleForCategory: 빈 업무 + c1 선택 → "집중시간"', () => {
  assert.equal(titleForCategory('', CATS, undefined, 'c1'), '집중시간');
  assert.equal(titleForCategory('  ', CATS, undefined, 'c1'), '집중시간');
});
test('titleForCategory: "집중시간"(c1) → c2 선택 → "식사"', () =>
  assert.equal(titleForCategory('집중시간', CATS, 'c1', 'c2'), '식사'));
test('titleForCategory: 직접 적은 "보고서" → 선택·변경·해제 모두 그대로', () => {
  assert.equal(titleForCategory('보고서', CATS, undefined, 'c1'), '보고서');
  assert.equal(titleForCategory('보고서', CATS, 'c1', 'c2'), '보고서');
  assert.equal(titleForCategory('보고서', CATS, 'c1', undefined), '보고서');
});
test('titleForCategory: 자동 입력 뒤 고친 "집중시간 1부" → 그대로', () =>
  assert.equal(titleForCategory('집중시간 1부', CATS, 'c1', 'c2'), '집중시간 1부'));
test('titleForCategory: 직전 카테고리가 아닌 다른 카테고리 이름("식사")은 직접 적은 것으로 봄', () =>
  assert.equal(titleForCategory('식사', CATS, undefined, 'c1'), '식사'));
test('titleForCategory: "집중시간"(c1) 선택 해제 → 빈 글', () =>
  assert.equal(titleForCategory('집중시간', CATS, 'c1', undefined), ''));
test('titleForCategory: 지워진 카테고리를 가리키던 블록 → 적힌 업무는 그대로', () =>
  assert.equal(titleForCategory('옛 이름', CATS, 'gone', 'c1'), '옛 이름'));

// ---------- 4차 3단계: 통계 기간 ----------
test('mondayOf: 2026-12-11(금) → 2026-12-07(월)', () => assert.equal(mondayOf('2026-12-11'), '2026-12-07'));
test('mondayOf: 2026-12-07(월) → 그대로', () => assert.equal(mondayOf('2026-12-07'), '2026-12-07'));
test('mondayOf: 2026-12-13(일) → 2026-12-07 (일요일은 그 주의 끝)', () => assert.equal(mondayOf('2026-12-13'), '2026-12-07'));
test('mondayOf: 2027-01-01(금) → 2026-12-28 (연도 넘김)', () => assert.equal(mondayOf('2027-01-01'), '2026-12-28'));
test('weekPeriod: 12월 11일 → 12/07 ~ 12/13', () =>
  assert.deepEqual(weekPeriod('2026-12-11'), { type: 'week', start: '2026-12-07', end: '2026-12-13' }));
test('rangePeriod: 거꾸로 (12/10, 12/01) → 12/01 ~ 12/10', () =>
  assert.deepEqual(rangePeriod('2026-12-10', '2026-12-01'), { type: 'range', start: '2026-12-01', end: '2026-12-10' }));
test('periodLength: 12/01 ~ 12/10 → 10', () => assert.equal(periodLength(rangePeriod('2026-12-01', '2026-12-10')), 10));
test('shiftPeriod: 일 12/06 다음 → 12/07', () => assert.equal(shiftPeriod(dayPeriod('2026-12-06'), 1).start, '2026-12-07'));
test('shiftPeriod: 주 12/07~13 이전 → 11/30~12/06', () =>
  assert.deepEqual(shiftPeriod(weekPeriod('2026-12-11'), -1), { type: 'week', start: '2026-11-30', end: '2026-12-06' }));
test('shiftPeriod: 직접 선택 14일(12/01~14) 다음 → 12/15~28', () =>
  assert.deepEqual(shiftPeriod(rangePeriod('2026-12-01', '2026-12-14'), 1), { type: 'range', start: '2026-12-15', end: '2026-12-28' }));
test('shiftPeriod: 직접 선택 31일(12/01~31) 다음 → 2027-01-01~31 (31일 이동)', () =>
  assert.deepEqual(shiftPeriod(rangePeriod('2026-12-01', '2026-12-31'), 1), { type: 'range', start: '2027-01-01', end: '2027-01-31' }));
test('shiftPeriod: 직접 선택 하루 → 하루씩', () => assert.equal(shiftPeriod(rangePeriod('2026-12-05'), 1).start, '2026-12-06'));
test('formatPeriodTitle: 하루 → "2026년 12월 10일 (목)"', () =>
  assert.equal(formatPeriodTitle(dayPeriod('2026-12-10')), '2026년 12월 10일 (목)'));
test('formatPeriodTitle: 주 → "2026년 12월 7일 (월) – 13일 (일)"', () =>
  assert.equal(formatPeriodTitle(weekPeriod('2026-12-11')), '2026년 12월 7일 (월) – 13일 (일)'));
test('formatPeriodTitle: 직접 선택(같은 달) → "2026년 12월 1일 (화) – 10일 (목)"', () =>
  assert.equal(formatPeriodTitle(rangePeriod('2026-12-01', '2026-12-10')), '2026년 12월 1일 (화) – 10일 (목)'));
test('formatPeriodTitle: 달이 다름 → "2026년 11월 25일 (수) – 12월 5일 (토)"', () =>
  assert.equal(formatPeriodTitle(rangePeriod('2026-11-25', '2026-12-05')), '2026년 11월 25일 (수) – 12월 5일 (토)'));
test('formatPeriodTitle: 연도가 다름 → "2026년 12월 30일 (수) – 2027년 1월 5일 (화)"', () =>
  assert.equal(formatPeriodTitle(rangePeriod('2026-12-30', '2027-01-05')), '2026년 12월 30일 (수) – 2027년 1월 5일 (화)'));
test('formatPeriodTitle: 직접 선택 하루 → 일과 같은 형식 "2026년 12월 1일 (화)"', () =>
  assert.equal(formatPeriodTitle(rangePeriod('2026-12-01')), '2026년 12월 1일 (화)'));
test('titleParts: 기간 제목 → 2조각("–" 뒤에서 나눔), 하루 제목 → 1조각', () => {
  assert.deepEqual(titleParts(formatPeriodTitle(weekPeriod('2026-12-11'))), ['2026년 12월 7일 (월) – ', '13일 (일)']);
  assert.deepEqual(titleParts(formatPeriodTitle(dayPeriod('2026-12-10'))), ['2026년 12월 10일 (목)']);
});
test('periodFromRecordView: 기록 일 12/11 → 통계 일 12/11', () =>
  assert.deepEqual(periodFromRecordView(1, '2026-12-11'), dayPeriod('2026-12-11')));
test('periodFromRecordView: 기록 주(12/11부터 7일) → 통계 주 12/07~13', () =>
  assert.deepEqual(periodFromRecordView(7, '2026-12-11'), weekPeriod('2026-12-11')));
test('periodFromRecordView: 기록 3일(12/11~) → 통계 직접 선택 12/11~13', () =>
  assert.deepEqual(periodFromRecordView(3, '2026-12-11'), rangePeriod('2026-12-11', '2026-12-13')));
test('recordViewFromPeriod: 통계 일 12/06 → 기록 일 12/06', () =>
  assert.deepEqual(recordViewFromPeriod(dayPeriod('2026-12-06'), 7), { days: 1, date: '2026-12-06' }));
test('recordViewFromPeriod: 통계 주 12/07~13, 이전 기록 보기 3일 → 3일 보기, 12/07부터', () =>
  assert.deepEqual(recordViewFromPeriod(weekPeriod('2026-12-11'), 3), { days: 3, date: '2026-12-07' }));
test('recordViewFromPeriod: 직접 선택 12/01~10, 이전 기록 보기 주 → 주 보기, 12/01부터', () =>
  assert.deepEqual(recordViewFromPeriod(rangePeriod('2026-12-01', '2026-12-10'), 7), { days: 7, date: '2026-12-01' }));
test('changePeriodType: 직접 선택 12/01~10 → 주 → 11/30~12/06', () =>
  assert.deepEqual(changePeriodType(rangePeriod('2026-12-01', '2026-12-10'), 'week'), weekPeriod('2026-12-01')));
test('changePeriodType: 주 12/07~13 → 일 → 12/07', () =>
  assert.deepEqual(changePeriodType(weekPeriod('2026-12-11'), 'day'), dayPeriod('2026-12-07')));
test('nextCategoryColor: 16색 다 쓰고 17개째 → time-02 (time-01부터 차례로 다시)', () =>
  assert.equal(nextCategoryColor([...COLOR_NAMES, 'time-01'].map((color) => ({ color })), COLOR_NAMES), 'time-02'));
test('loadCategories: 같은 id가 두 번 저장돼 있으면 → 첫 번째만', () => {
  const s = fakeStorage();
  s.setItem(CATEGORIES_KEY, JSON.stringify([CATS[0], { ...CATS[0], name: '중복' }]));
  assert.deepEqual(loadCategories(s), [CATS[0]]);
});

test('weekPeriod + formatPeriodTitle: 2026-12-30 → "2026년 12월 28일 (월) – 2027년 1월 3일 (일)" (연도 넘는 주)', () =>
  assert.equal(formatPeriodTitle(weekPeriod('2026-12-30')), '2026년 12월 28일 (월) – 2027년 1월 3일 (일)'));
test('periodFromRecordView: 기록 6일(2026-12-29~) → 직접 선택 12/29~2027-01-03', () =>
  assert.deepEqual(periodFromRecordView(6, '2026-12-29'), rangePeriod('2026-12-29', '2027-01-03')));
test('periodIncludes: 12/07~13 안에 12/13 → true, 12/14 → false', () => {
  assert.equal(periodIncludes(weekPeriod('2026-12-11'), '2026-12-13'), true);
  assert.equal(periodIncludes(weekPeriod('2026-12-11'), '2026-12-14'), false);
});
test('recordViewLabel: 1 → 일, 7 → 주, 3 → 3일', () =>
  assert.deepEqual([1, 7, 3].map(recordViewLabel), ['일', '주', '3일']));

// ---------- 4차 4단계: 통계 계산 ----------
const P = (start, end = start) => ({ type: 'range', start, end });
const R = (date, startMin, endMin, title, categoryId) => ({ id: `${date}-${startMin}`, date, startMin, endMin, title, color: 'time-01', memo: '', categoryId });
test('minutesInPeriod: 12/02 09:00~10:30, 기간 12/02 → 90', () => assert.equal(minutesInPeriod(R('2026-12-02', t(9), t(10, 30)), P('2026-12-02')), 90));
test('minutesInPeriod: 기간 밖(12/01) 기록 → 0', () => assert.equal(minutesInPeriod(R('2026-12-01', t(9), t(10)), P('2026-12-02')), 0));
test('minutesInPeriod: 자정 넘는 12/01 23:00~익일 01:00, 기간 12/02 → 60 (기간 안 부분만)', () =>
  assert.equal(minutesInPeriod(R('2026-12-01', t(23), t(25)), P('2026-12-02')), 60));
test('minutesInPeriod: 자정 넘는 12/02 23:00~익일 01:00, 기간 12/02 → 60', () =>
  assert.equal(minutesInPeriod(R('2026-12-02', t(23), t(25)), P('2026-12-02')), 60));
test('minutesInPeriod: 자정 넘는 12/02 23:00~익일 01:00, 기간 12/02~03 → 120', () =>
  assert.equal(minutesInPeriod(R('2026-12-02', t(23), t(25)), P('2026-12-02', '2026-12-03')), 120));
test('minutesInPeriod: 기간 마지막 날 12/08 23:30~익일 00:30, 주 12/02~08 → 30', () =>
  assert.equal(minutesInPeriod(R('2026-12-08', t(23, 30), t(24, 30)), P('2026-12-02', '2026-12-08')), 30));

const SCATS = [
  { id: 'focus', name: '집중시간', color: 'time-08' },
  { id: 'meal', name: '식사', color: 'time-04' },
];
const SREC = [
  R('2026-12-02', t(9), t(11), 'Claude Code 강의', 'focus'), // 120
  R('2026-12-02', t(13), t(14), ' Claude Code 강의 ', 'focus'), // 60 (앞뒤 공백 → 같은 업무)
  R('2026-12-02', t(14), t(15), '디자인 리뷰', 'focus'), // 60
  R('2026-12-02', t(12), t(13), '점심', 'meal'), // 60
  R('2026-12-02', t(15), t(16), '산책', undefined), // 60 미분류
  R('2026-12-02', t(16), t(16, 30), '정리', 'deleted'), // 30 지워진 카테고리 → 미분류
  R('2026-12-05', t(9), t(10), '기간 밖', 'meal'),
];
test('computeStats: 전체 390분, 카테고리 순서 집중시간(240) → 식사(60) → 미분류(90, 더 커도 맨 아래)', () => {
  const r = computeStats(SREC, SCATS, P('2026-12-02'));
  assert.equal(r.totalMin, 390);
  assert.deepEqual(r.groups.map((g) => [g.name, g.minutes]), [['집중시간', 240], ['식사', 60], ['미분류', 90]]);
});
test('computeStats: 미분류 = categoryId 없음 + 지워진 카테고리, 색은 null(화면에서 회색)', () => {
  const un = computeStats(SREC, SCATS, P('2026-12-02')).groups.at(-1);
  assert.equal(un.id, null);
  assert.equal(un.color, null);
  assert.deepEqual(un.activities.map((a) => a.name), ['산책', '정리']);
});
test('computeStats: 업무 이름 앞뒤 공백은 같은 업무로 → "Claude Code 강의" 180분, 카테고리 안 75%', () => {
  const focus = computeStats(SREC, SCATS, P('2026-12-02')).groups[0];
  assert.deepEqual(focus.activities[0], { name: 'Claude Code 강의', minutes: 180, percent: 75 });
  assert.deepEqual(focus.activities[1], { name: '디자인 리뷰', minutes: 60, percent: 25 });
});
test('computeStats: 카테고리 % = 기간 전체 대비 (240/390 → 62%)', () =>
  assert.equal(computeStats(SREC, SCATS, P('2026-12-02')).groups[0].percent, 62));
test('computeStats: 업무 이름이 비면 "이름 없음"으로 묶음', () =>
  assert.equal(computeStats([R('2026-12-02', t(9), t(10), '  ')], [], P('2026-12-02')).groups[0].activities[0].name, '이름 없음'));
test('computeStats: 기간에 기록 없음 → totalMin 0, groups []', () =>
  assert.deepEqual(computeStats(SREC, SCATS, P('2026-12-20')), { totalMin: 0, groups: [] }));
test('computeStats: 옛 기록(categoryId 키 없음)도 미분류로 계산', () => {
  const old = { id: 'o', date: '2026-12-02', startMin: 0, endMin: 30, title: '옛', color: '#FF5252', memo: '' };
  assert.equal(computeStats([old], SCATS, P('2026-12-02')).groups[0].name, '미분류');
});
test('formatHoursMinutes: 1120 → "18시간 40분"', () => assert.equal(formatHoursMinutes(1120), '18시간 40분'));
test('formatHoursMinutes: 420 → "7시간"', () => assert.equal(formatHoursMinutes(420), '7시간'));
test('formatHoursMinutes: 45 → "45분"', () => assert.equal(formatHoursMinutes(45), '45분'));
test('donutAngles: 75% + 25% → [0~270], [270~360] (12시부터 시계 방향)', () =>
  assert.deepEqual(donutAngles([{ minutes: 3 }, { minutes: 1 }], 4), [
    { startAngle: 0, endAngle: 270 },
    { startAngle: 270, endAngle: 360 },
  ]));

// ---------- 4차 5단계: 기간 직접 선택 달력 ----------
test('monthList: 오늘 2026-12-11 → 2024-12 ~ 2027-12 (37개월)', () => {
  const list = monthList('2026-12-11');
  assert.equal(list.length, 37);
  assert.deepEqual(list[0], { year: 2024, month: 12 });
  assert.deepEqual(list.at(-1), { year: 2027, month: 12 });
});
test('addMonths: 2026-12 + 1 → 2027-01, 2026-01 - 1 → 2025-12', () => {
  assert.deepEqual(addMonths({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
  assert.deepEqual(addMonths({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
});
test('daysInMonth: 2026-02 → 28, 2028-02 → 29, 2026-12 → 31', () =>
  assert.deepEqual([daysInMonth(2026, 2), daysInMonth(2028, 2), daysInMonth(2026, 12)], [28, 29, 31]));
test('monthWeeks: 2026-12 (1일 화요일) → 첫 주 [빈칸, 1일 … 6일], 5주', () => {
  const weeks = monthWeeks(2026, 12);
  assert.equal(weeks.length, 5);
  assert.deepEqual(weeks[0], [null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
  assert.deepEqual(weeks[4], ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', null, null, null]);
});
test('monthWeeks: 2026-11 (1일 일요일) → 첫 주는 빈칸 6개 + 1일', () =>
  assert.deepEqual(monthWeeks(2026, 11)[0], [null, null, null, null, null, null, '2026-11-01']));
test('nextSelection: 빈 상태에서 12/5 → 시작일 12/5', () =>
  assert.deepEqual(nextSelection({ start: null, end: null }, '2026-12-05'), { start: '2026-12-05', end: null }));
test('nextSelection: 시작 12/5에서 12/10 → 12/5 ~ 12/10', () =>
  assert.deepEqual(nextSelection({ start: '2026-12-05', end: null }, '2026-12-10'), { start: '2026-12-05', end: '2026-12-10' }));
test('nextSelection: 시작 12/5에서 앞 날짜 12/1 → 순서 바꿔 12/1 ~ 12/5', () =>
  assert.deepEqual(nextSelection({ start: '2026-12-05', end: null }, '2026-12-01'), { start: '2026-12-01', end: '2026-12-05' }));
test('nextSelection: 두 날짜 선택된 상태에서 12/20 → 초기화, 시작 12/20', () =>
  assert.deepEqual(nextSelection({ start: '2026-12-01', end: '2026-12-05' }, '2026-12-20'), { start: '2026-12-20', end: null }));
test('nextSelection: 시작일을 다시 누르면 그대로 (하루 선택)', () =>
  assert.deepEqual(nextSelection({ start: '2026-12-05', end: null }, '2026-12-05'), { start: '2026-12-05', end: null }));
const SEL = { start: '2026-11-25', end: '2026-12-05' };
test('dayMark: 시작일 11/25 → 진한 원, 오른쪽 반만 띠', () =>
  assert.deepEqual(dayMark(SEL, '2026-11-25'), { mark: 'edge', bandLeft: false, bandRight: true }));
test('dayMark: 사이 11/30 → 띠 전체 (달이 바뀌어도 이어짐)', () =>
  assert.deepEqual(dayMark(SEL, '2026-11-30'), { mark: 'inside', bandLeft: true, bandRight: true }));
test('dayMark: 종료일 12/05 → 진한 원, 왼쪽 반만 띠', () =>
  assert.deepEqual(dayMark(SEL, '2026-12-05'), { mark: 'edge', bandLeft: true, bandRight: false }));
test('dayMark: 범위 밖 12/06 → 표시 없음', () => assert.equal(dayMark(SEL, '2026-12-06').mark, null));
test('dayMark: 하루만 선택 → 진한 원, 띠 없음', () =>
  assert.deepEqual(dayMark({ start: '2026-12-05', end: null }, '2026-12-05'), { mark: 'edge', bandLeft: false, bandRight: false }));
test('nextSelection: 열 때 하루 기간(시작=종료)을 미리 표시한 상태에서 12/10 → 새 시작일 12/10', () =>
  assert.deepEqual(nextSelection({ start: '2026-12-05', end: '2026-12-05' }, '2026-12-10'), { start: '2026-12-10', end: null }));
test('dayMark: 시작=종료(하루 기간) → 진한 원, 띠 없음', () =>
  assert.deepEqual(dayMark({ start: '2026-12-05', end: '2026-12-05' }, '2026-12-05'), { mark: 'edge', bandLeft: false, bandRight: false }));

// ---------- 4차 6단계: 통계 상단 요약 ----------
test('periodTotalMin: 일 → 24시간', () => assert.equal(formatHoursMinutes(periodTotalMin(P('2026-12-11'))), '24시간'));
test('periodTotalMin: 주 12/07~13 → 168시간', () =>
  assert.equal(formatHoursMinutes(periodTotalMin({ type: 'week', start: '2026-12-07', end: '2026-12-13' })), '168시간'));
test('periodTotalMin: 직접 선택 10일 12/01~10 → 240시간', () =>
  assert.equal(formatHoursMinutes(periodTotalMin(P('2026-12-01', '2026-12-10'))), '240시간'));
test('periodTotalMin: 해 넘김 12/28~01/03 → 168시간', () =>
  assert.equal(periodTotalMin(P('2026-12-28', '2027-01-03')), 168 * 60));
test('periodTotalMin: 미래 날짜가 섞여도 날 수 × 24시간 (12/10~12/20 → 264시간)', () =>
  assert.equal(periodTotalMin(P('2026-12-10', '2026-12-20')), 264 * 60));
test('formatHoursMinutes: 3150 → "52시간 30분"', () => assert.equal(formatHoursMinutes(3150), '52시간 30분'));
test('기록된 시간 = 카테고리별 시간의 합 (미분류 포함, 390분)', () => {
  const r = computeStats(SREC, SCATS, P('2026-12-02'));
  assert.equal(r.groups.reduce((sum, g) => sum + g.minutes, 0), r.totalMin);
  assert.equal(r.totalMin, 390);
});
test('기록된 시간 = 카테고리별 합: 기간 경계·자정 넘김 기록이 섞인 주', () => {
  const recs = [
    ...SREC,
    R('2026-12-01', t(23), t(25), '전날 밤', 'focus'), // 기간 앞날 → 12/02 0~1시 60분만
    R('2026-12-08', t(23, 30), t(24, 30), '마지막 밤', 'meal'), // 마지막 날 → 30분만
    R('2026-12-04', t(22), t(26), '야간', undefined), // 기간 안 자정 넘김 → 240분 전부
  ];
  const r = computeStats(recs, SCATS, P('2026-12-02', '2026-12-08'));
  assert.equal(r.groups.reduce((sum, g) => sum + g.minutes, 0), r.totalMin);
  assert.equal(r.totalMin, 390 + 60 + 60 + 30 + 240); // SREC의 12/05 기록(60분)은 이 주(12/02~08)에 포함됨
});

// ---------- 블록 옮기기 / 메모 서식 ----------
const blockA = { id: 'a', date: '2026-12-30', startMin: 780, endMin: 840 };
const blockB = { id: 'b', date: '2026-12-30', startMin: 900, endMin: 960 };

test('옮기기: 길이는 그대로, 5분 단위', () => {
  assert.deepEqual(moveRecord(blockA, 32, 0, [blockA, blockB]), { date: '2026-12-30', startMin: 810, endMin: 870 });
});
test('옮기기: 겹치면 null, 딱 붙는 건 가능', () => {
  assert.equal(moveRecord(blockA, 90, 0, [blockA, blockB]), null);
  assert.equal(moveRecord(blockA, 60, 0, [blockA, blockB]).endMin, 900);
});
test('옮기기: 다른 날짜로, 시작은 그 날 안', () => {
  assert.deepEqual(moveRecord(blockA, -2000, 2, [blockA]), { date: '2027-01-01', startMin: 0, endMin: 60 });
});
test('메모: 예전 글은 그대로 문서가 됨', () => {
  assert.equal(docToText(textToDoc('첫 줄\n\n셋째 줄')), '첫 줄\n\n셋째 줄');
});
test('메모: 글이 서식 정보와 다르면 글을 따름', () => {
  assert.equal(docToText(initialDoc('새 글', textToDoc('옛 글'))), '새 글');
});
test('메모: 빈 체크리스트도 하루 메모로 남음', () => {
  const doc = { type: 'doc', content: [{ type: 'taskList', content: [{ type: 'taskItem', content: [{ type: 'paragraph' }] }] }] };
  assert.equal(setDayMemo([], '2026-12-30', '☐ ', doc).length, 1);
  assert.equal(setDayMemo([], '2026-12-30', '', doc).length, 1);
});
