// 앱: 기록 화면(일 / 여러 날: 주, 2~6일) + 통계 화면(일 / 주 / 직접 선택)
// 데이터(기록, 계획, 하루 메모)·보기·날짜·선택을 여기서 관리하고, 바뀔 때마다 localStorage에 저장합니다.
// 계획(kind 'plan')은 일 화면에만 보이고, 기록(kind 'record')과 똑같이 만들기·수정·삭제합니다.
// 두 목록은 따로 저장되며, 블록을 고칠 때는 그 블록이 속한 목록만 바꿉니다.
// 카테고리(4차): 블록 색은 카테고리 색을 따르고, 카테고리가 없으면 기록은 회색(미분류), 계획은 저장된 원래 색을 씁니다.
//   이 색은 화면에 그릴 때만 정하고 기록의 color 값은 바꾸지 않습니다.
import { useEffect, useMemo, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import StatsView from './components/StatsView.jsx';
import DateRangePicker from './components/DateRangePicker.jsx';
import DayView from './components/DayView.jsx';
import MultiDayView from './components/MultiDayView.jsx';
import RecordPopover from './components/RecordPopover.jsx';
import RecordDetail from './components/RecordDetail.jsx';
import CategoryEditor from './components/CategoryEditor.jsx';
import { NEW_RECORD_COLOR } from './components/TimeGrid.jsx';
import { addDays, daysBetween, formatDayTitle, formatRangeTitle, formatMonthDay, weekdayLabel, todayStr } from './lib/date.js';
import { getRecordsForDate, isOverlap, resizeRecord, moveRecord, MINUTES_PER_DAY } from './lib/time.js';
import {
  initStorage, saveRecords, loadPlans, savePlans, saveDayMemos, getDayMemo, getDayMemoDoc, setDayMemo, loadView, saveView, createId,
  loadCategories, saveCategories,
} from './lib/storage.js';
import {
  colorizeBlocks, addCategory, renameCategory, recolorCategory, removeCategory, countBlocksInCategory,
  clearCategoryFromBlocks, moveCategory,
} from './lib/categories.js';
import {
  formatPeriodTitle, shiftPeriod, periodFromRecordView, recordViewFromPeriod, changePeriodType, dayPeriod,
  recordViewLabel, STATS_VIEW_LABELS,
} from './lib/period.js';
import { BREAKPOINTS } from './lib/breakpoints.js';
import useMaxWidth from './hooks/useMaxWidth.js';
import './App.css';

export default function App() {
  const [initial] = useState(() => initStorage());
  const [records, setRecords] = useState(initial.records);
  const [plans, setPlans] = useState(() => loadPlans());
  const [dayMemos, setDayMemos] = useState(initial.dayMemos);
  const [categories, setCategories] = useState(() => loadCategories());
  const [days, setDays] = useState(() => loadView()); // 기록 화면 보기: 1 = 일, 7 = 주, 2~6 = 일수
  const [mode, setMode] = useState('record'); // 'record'(기록) / 'stats'(통계). 저장하지 않음
  const [period, setPeriod] = useState(() => dayPeriod(todayStr())); // 통계 기간 { type, start, end }. 저장하지 않음
  const [rangePickerOpen, setRangePickerOpen] = useState(false); // 기간 '직접 선택' 달력
  const [date, setDate] = useState(todayStr); // 일 화면의 날짜 / 여러 날 화면의 첫 날짜
  const [selectedId, setSelectedId] = useState(null);
  const [selectedKind, setSelectedKind] = useState('record'); // 선택한 블록이 계획('plan')인지 기록('record')인지
  const [popoverDate, setPopoverDate] = useState(null); // 클릭한 블록이 있는 날짜(열) — 팝오버를 그 블록 옆에 띄우기 위해
  // 시간 팝업에서 수정 중인 임시 값 { id, kind, startMin, endMin }. null이면 팝업 닫힘
  const [timeDraft, setTimeDraft] = useState(null);
  // 블록 끝을 끌어 시간 고치는 중인 임시 값 { id, kind, startMin, endMin }. 놓으면 저장, Esc면 버림
  const [resizeDraft, setResizeDraft] = useState(null);
  const [categoryEditOpen, setCategoryEditOpen] = useState(false); // '카테고리 편집' 팝업
  const resizeDraftRef = useRef(null);
  // 블록을 꾹 눌러 옮기는 중인 임시 값 { id, kind, date, startMin, endMin }. 놓으면 저장, Esc면 버림
  const [moveDraft, setMoveDraft] = useState(null);
  const moveDraftRef = useRef(null);
  const multiRef = useRef(null);
  const isStats = mode === 'stats';
  const isDay = days === 1;
  // 반응형: 기준 폭 이하이면 맨 바깥에 class를 붙임 (기준 숫자는 lib/breakpoints.js)
  const isStacked = useMaxWidth(BREAKPOINTS.stacked);
  const isHeaderTwoRows = useMaxWidth(isStats ? BREAKPOINTS.statsHeaderTwoRows : BREAKPOINTS.headerTwoRows);

  // 바뀌면 바로 저장 → 새로고침해도 그대로 남음 (임시 값은 확정 전이라 저장하지 않음)
  useEffect(() => saveRecords(records), [records]);
  useEffect(() => savePlans(plans), [plans]);
  useEffect(() => saveDayMemos(dayMemos), [dayMemos]);
  useEffect(() => saveCategories(categories), [categories]);

  // 화면용 색 입히기: 카테고리 색 → 없으면 기록은 회색, 계획은 원래 색 (저장되는 records/plans의 color는 그대로)
  const coloredRecords = useMemo(() => colorizeBlocks(records, categories, 'record'), [records, categories]);
  const coloredPlans = useMemo(() => colorizeBlocks(plans, categories, 'plan'), [plans, categories]);

  // 화면에 보일 기록: 시간 수정 중이면 임시 값을 덮어씌워 미리보기
  // (블록 끝을 끄는 중이어도 마찬가지)
  const drafts = [timeDraft, resizeDraft, moveDraft].filter(Boolean);
  // 임시 값은 같은 종류 목록에만 덮어씌움
  const withDrafts = (list, kind) => {
    const mine = drafts.filter((d) => d.kind === kind);
    if (!mine.length) return list;
    return list.map((item) =>
      mine.reduce((r, d) => (d.id === r.id ? { ...r, date: d.date ?? r.date, startMin: d.startMin, endMin: d.endMin } : r), item)
    );
  };
  const shownRecords = withDrafts(coloredRecords, 'record');
  const shownPlans = withDrafts(coloredPlans, 'plan');

  // 종류('plan' / 'record')별 목록과 바꾸는 함수
  const listOf = (kind) => (kind === 'plan' ? plans : records);
  const setListOf = (kind) => (kind === 'plan' ? setPlans : setRecords);

  // 선택된 블록은 날짜로 자르기 전 "원래 블록"을 넘김 (자정 넘는 블록도 시간이 온전히 보이도록)
  const selectedRecord =
    (selectedKind === 'plan' ? shownPlans : shownRecords).find((item) => item.id === selectedId) ?? null;

  function select(id, colDate = null, kind = 'record') {
    setTimeDraft(null); // 다른 블록을 고르면 수정 중이던 시간은 버림
    setCategoryEditOpen(false); // 카테고리 편집 팝업은 기록 상세와 함께 닫힘
    setSelectedId(id);
    setSelectedKind(kind);
    setPopoverDate(colDate);
  }

  // 그 종류의 목록만 바꿈 (계획을 고쳐도 기록 목록은 그대로)
  function updateBlock(kind, id, changes) {
    setListOf(kind)((prev) => prev.map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }

  function deleteBlock(kind, id) {
    setListOf(kind)((prev) => prev.filter((item) => item.id !== id));
    select(null);
  }

  // 드래그로 새 블록 만들기 → 만든 블록을 바로 선택 (업무 칸에 입력할 수 있게). 겹침은 같은 종류끼리만 검사
  function createBlock(kind, recordDate, startMin, endMin) {
    const item = { id: createId(), date: recordDate, startMin, endMin, title: '', color: NEW_RECORD_COLOR, memo: '' };
    if (isOverlap(item, listOf(kind))) return;
    setListOf(kind)((prev) => [...prev, item]);
    select(item.id, recordDate, kind);
  }

  function commitTimeDraft() {
    if (timeDraft) updateBlock(timeDraft.kind, timeDraft.id, { startMin: timeDraft.startMin, endMin: timeDraft.endMin });
    setTimeDraft(null);
  }

  // 팝오버 닫기: 업무·색상·메모는 입력할 때 이미 저장됨. 시간 팝업이 열려 있었다면 확정 또는 취소
  function closePopover({ commitTime }) {
    if (commitTime) commitTimeDraft();
    select(null);
  }

  // 블록 시작/끝 핸들 끌기. kind = 'plan' / 'record', gridDate = 끌고 있는 격자(날짜 열)의 날짜,
  // minute = 그 격자에서 마우스 위치(분)
  const resize = {
    move(kind, id, gridDate, edge, minute) {
      const list = listOf(kind);
      const record = list.find((r) => r.id === id); // 끌기 전 원래 블록 기준으로 계산
      if (!record) return null;
      // 격자 날짜 기준 분 → 블록 날짜 기준 분 (자정 넘는 블록을 다음 날 칸에서 끌 때 +1440)
      const target = minute + daysBetween(record.date, gridDate) * MINUTES_PER_DAY;
      const draft = { id, kind, ...resizeRecord(record, edge, target, list) };
      resizeDraftRef.current = draft;
      setResizeDraft(draft);
      return draft;
    },
    end(commit) {
      const draft = resizeDraftRef.current;
      // → localStorage 저장 (끌던 블록의 종류 목록만)
      if (commit && draft) updateBlock(draft.kind, draft.id, { startMin: draft.startMin, endMin: draft.endMin });
      resizeDraftRef.current = null;
      setResizeDraft(null);
    },
  };

  // 블록 옮기기. deltaMin = 누른 곳에서 움직인 분, dayShift = 옮겨 간 날짜 칸 수
  const moving = {
    move(kind, id, deltaMin, dayShift) {
      const list = listOf(kind);
      const record = list.find((r) => r.id === id); // 옮기기 전 원래 블록 기준
      if (!record) return null;
      const next = moveRecord(record, deltaMin, dayShift, list);
      if (!next) return null; // 겹치는 자리
      if (selectedId) select(null); // 옮기는 동안 상세 창은 닫음
      const draft = { id, kind, ...next };
      moveDraftRef.current = draft;
      setMoveDraft(draft);
      return draft;
    },
    end(commit) {
      const draft = moveDraftRef.current;
      if (commit && draft) {
        updateBlock(draft.kind, draft.id, { date: draft.date, startMin: draft.startMin, endMin: draft.endMin });
      }
      moveDraftRef.current = null;
      setMoveDraft(null);
    },
  };

  // ---------- 카테고리 편집 (할 때마다 바로 저장) ----------
  const categoryEdit = {
    onAdd: (name, color) => setCategories((prev) => addCategory(prev, { id: createId('c'), name, color })),
    onRename: (id, name) => setCategories((prev) => renameCategory(prev, id, name)),
    onRecolor: (id, color) => setCategories((prev) => recolorCategory(prev, id, color)),
    onMove: (id, toIndex) => setCategories((prev) => moveCategory(prev, id, toIndex)),
    // 삭제: 카테고리만 지우고, 그 카테고리를 쓰던 기록은 categoryId만 빼서 미분류로 (기록은 그대로)
    // 계획은 건드리지 않음: 지워진 카테고리를 가리키는 계획은 화면에서 저장된 원래 색으로 보임
    onDelete: (id) => {
      setCategories((prev) => removeCategory(prev, id));
      setRecords((prev) => clearCategoryFromBlocks(prev, id));
    },
    countRecords: (id) => countBlocksInCategory(records, id),
  };

  const timeEdit = {
    draft: timeDraft,
    records: listOf(selectedKind), // 겹침 검사는 같은 종류끼리
    onOpen: () =>
      selectedRecord &&
      setTimeDraft({ id: selectedRecord.id, kind: selectedKind, startMin: selectedRecord.startMin, endMin: selectedRecord.endMin }),
    onChange: ({ startMin, endMin }) => setTimeDraft((prev) => ({ ...prev, startMin, endMin })),
    onCommit: commitTimeDraft,
    onCancel: () => setTimeDraft(null),
  };

  // ---------- 날짜 이동 ----------
  function goTo(target) {
    if (isDay) setDate(target);
    else multiRef.current?.scrollToDate(target); // 스크롤이 끝나면 맨 앞 날짜가 date로 들어옴
  }

  function changeDays(n) {
    select(null);
    setDays(n);
    saveView(n);
  }

  // ---------- 기록 ↔ 통계 전환 (기간 유지 규칙은 lib/period.js) ----------
  function changeMode(next) {
    select(null);
    if (next === 'stats') {
      setPeriod(periodFromRecordView(days, date));
    } else {
      const view = recordViewFromPeriod(period, days);
      // 통계 '일'에서 돌아오면 기록도 '일' 보기가 되고, 기록 보기라서 저장됨 (기록 일 ↔ 통계 일 규칙)
      if (view.days !== days) changeDays(view.days);
      setDate(view.date);
    }
    setRangePickerOpen(false);
    setMode(next);
  }

  const recordTitle = isDay ? formatDayTitle(date) : formatRangeTitle(date, days);

  // 보기 선택 메뉴 (화면별로 항목이 다름)
  const recordViewItems = [
    { key: 'day', label: '일', selected: days === 1, onSelect: () => changeDays(1) },
    { key: 'week', label: '주', selected: days === 7, onSelect: () => changeDays(7) },
    {
      key: 'days',
      label: '일수',
      selected: days >= 2 && days <= 6,
      sub: [2, 3, 4, 5, 6].map((n) => ({ key: n, label: `${n}일`, selected: days === n, onSelect: () => changeDays(n) })),
    },
  ];
  const changeType = (type) => setPeriod((p) => changePeriodType(p, type));
  const statsViewItems = [
    { key: 'day', label: STATS_VIEW_LABELS.day, selected: period.type === 'day', onSelect: () => changeType('day') },
    { key: 'week', label: STATS_VIEW_LABELS.week, selected: period.type === 'week', onSelect: () => changeType('week') },
    // 직접 선택: 기간 달력을 엶
    {
      key: 'range',
      label: STATS_VIEW_LABELS.range,
      selected: period.type === 'range',
      arrow: true,
      onSelect: () => setRangePickerOpen(true),
    },
  ];

  const headerProps = isStats
    ? {
        title: formatPeriodTitle(period),
        onPrev: () => setPeriod((p) => shiftPeriod(p, -1)),
        onNext: () => setPeriod((p) => shiftPeriod(p, 1)),
        viewLabel: STATS_VIEW_LABELS[period.type],
        viewItems: statsViewItems,
      }
    : {
        title: recordTitle,
        onPrev: () => goTo(addDays(date, -days)),
        onNext: () => goTo(addDays(date, days)),
        onToday: () => goTo(todayStr()),
        viewLabel: recordViewLabel(days),
        viewItems: recordViewItems,
      };

  return (
    <div className={`app${isStacked ? ' is-stacked' : ''}${isHeaderTwoRows ? ' is-header-2rows' : ''}`}>
      <Header mode={mode} onModeChange={changeMode} {...headerProps} />
      {isStats ? (
        <main className="app-body is-stats">
          {/* key: 기간이 바뀌면 펼친 카테고리를 모두 접음 */}
          <StatsView key={`${period.start}~${period.end}`} records={records} categories={categories} period={period} />
        </main>
      ) : (
        // 기록 화면
        <main
          className={`app-body${isDay ? ' is-day' : ''}`} // is-day: 좁은 화면(is-stacked) 규칙을 일 화면에만 적용
          onClick={(e) => {
            // 영역 바깥 빈 배경을 눌러도 선택 해제 (일 화면)
            if (isDay && (e.target === e.currentTarget || e.target.classList.contains('day-view'))) select(null);
          }}
        >
          {isDay ? (
            <DayView
              date={date}
              plans={getRecordsForDate(shownPlans, date)}
              records={getRecordsForDate(shownRecords, date)}
              selectedId={selectedId}
              selectedKind={selectedKind}
              onSelect={(kind, id) => select(id, date, kind)}
              onCreate={(kind, startMin, endMin) => createBlock(kind, date, startMin, endMin)}
              onResizeMove={(kind, id, edge, minute) => resize.move(kind, id, date, edge, minute)}
              onResizeEnd={resize.end}
              onMove={moving.move}
              onMoveEnd={moving.end}
              dayMemo={getDayMemo(dayMemos, date)}
              dayMemoDoc={getDayMemoDoc(dayMemos, date)}
              onDayMemoChange={(text, doc) => setDayMemos((prev) => setDayMemo(prev, date, text, doc))}
            />
          ) : (
            <MultiDayView
              key={days} // 보기(일수)가 바뀌면 새로 그림
              ref={multiRef}
              days={days}
              date={date}
              records={shownRecords}
              dayMemos={dayMemos}
              selectedId={selectedId}
              onDateChange={setDate}
              onSelect={(id, colDate) => select(id, colDate)}
              onCreate={(d, s, e) => createBlock('record', d, s, e)}
              onResizeMove={(id, d, edge, minute) => resize.move('record', id, d, edge, minute)}
              onResizeEnd={resize.end}
              onMove={(id, delta, dayShift) => moving.move('record', id, delta, dayShift)}
              onMoveEnd={moving.end}
              onDayMemoChange={(d, text, doc) => setDayMemos((prev) => setDayMemo(prev, d, text, doc))}
              onHorizontalScroll={() => selectedId && closePopover({ commitTime: true })}
            />
          )}
        </main>
      )}

      {/* 기간 '직접 선택' 달력: 보기 선택 버튼 아래에 뜸. [완료]면 그 기간으로, 닫으면 그대로 */}
      {isStats && rangePickerOpen && (
        <DateRangePicker
          period={period}
          today={todayStr()}
          anchor={document.querySelector('.view-menu')}
          onSelect={(next) => {
            setPeriod(next);
            setRangePickerOpen(false);
          }}
          onClose={() => setRangePickerOpen(false)}
        />
      )}

      {/* 기록 상세 팝오버: 일 / 주 / 일수 화면 공통. 클릭한 블록 옆에 뜸 */}
      {selectedRecord && (
        <RecordPopover
          recordId={selectedRecord.id}
          anchorDates={[popoverDate, selectedRecord.date].filter(Boolean)}
          label={`${selectedKind === 'plan' ? '계획' : '기록'} 상세`}
          timeEditOpen={!!timeDraft}
          onClose={closePopover}
        >
          <RecordDetail
            record={selectedRecord}
            kindLabel={selectedKind === 'plan' ? '계획' : '기록'}
            dateLabel={`${formatMonthDay(selectedRecord.date)} ${weekdayLabel(selectedRecord.date)}`}
            onChange={(changes) => updateBlock(selectedKind, selectedRecord.id, changes)}
            categories={categories}
            onEditCategories={() => setCategoryEditOpen(true)}
            onDelete={() => deleteBlock(selectedKind, selectedRecord.id)}
            timeEdit={timeEdit}
          />
        </RecordPopover>
      )}

      {/* 카테고리 편집 팝업: 기록 상세 팝오버 옆에 뜸 */}
      {selectedRecord && categoryEditOpen && (
        <CategoryEditor categories={categories} {...categoryEdit} onClose={() => setCategoryEditOpen(false)} />
      )}
    </div>
  );
}
