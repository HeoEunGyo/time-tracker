// 순수 함수 테스트. 실행: npm test
// 각 테스트 이름이 "예시 입력 → 기대 결과" 입니다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  snapTo5, isOverlap, formatTime, formatRange, formatDuration, splitByDay, getRecordsForDate,
  formatTimeLabel, parseTimeInput, resolveEndInput, checkTimeRange, resizeRecord,
} from '../src/lib/time.js';
import { normalizeColor } from '../src/lib/colors.js';
import { addDays, daysBetween, formatRangeTitle, formatMonthDay, weekdayLabel } from '../src/lib/date.js';
import {
  initStorage, loadRecords, saveRecords, loadDayMemos, getDayMemo, setDayMemo, RECORDS_KEY, loadView, saveView,
  loadPlans, savePlans, PLANS_KEY,
} from '../src/lib/storage.js';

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
