// 앱: 일 화면 / 여러 날 화면(주, 2~6일)
// 데이터(기록, 하루 메모)·보기·날짜·선택을 여기서 관리하고, 바뀔 때마다 localStorage에 저장합니다.
import { useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import DayView from './components/DayView.jsx';
import MultiDayView from './components/MultiDayView.jsx';
import RecordPopover from './components/RecordPopover.jsx';
import RecordDetail from './components/RecordDetail.jsx';
import { NEW_RECORD_COLOR } from './components/TimeGrid.jsx';
import { addDays, daysBetween, formatDayTitle, formatRangeTitle, formatMonthDay, weekdayLabel, todayStr } from './lib/date.js';
import { getRecordsForDate, isOverlap, resizeRecord, MINUTES_PER_DAY } from './lib/time.js';
import {
  initStorage, saveRecords, saveDayMemos, getDayMemo, setDayMemo, loadView, saveView, createId,
} from './lib/storage.js';
import { BREAKPOINTS } from './lib/breakpoints.js';
import useMaxWidth from './hooks/useMaxWidth.js';
import './App.css';

export default function App() {
  const [initial] = useState(() => initStorage());
  const [records, setRecords] = useState(initial.records);
  const [dayMemos, setDayMemos] = useState(initial.dayMemos);
  const [days, setDays] = useState(() => loadView()); // 1 = 일, 7 = 주, 2~6 = 일수
  const [date, setDate] = useState(todayStr); // 일 화면의 날짜 / 여러 날 화면의 첫 날짜
  const [selectedId, setSelectedId] = useState(null);
  const [popoverDate, setPopoverDate] = useState(null); // 클릭한 블록이 있는 날짜(열) — 팝오버를 그 블록 옆에 띄우기 위해
  // 시간 팝업에서 수정 중인 임시 값 { id, startMin, endMin }. null이면 팝업 닫힘
  const [timeDraft, setTimeDraft] = useState(null);
  // 블록 끝을 끌어 시간 고치는 중인 임시 값 { id, startMin, endMin }. 놓으면 저장, Esc면 버림
  const [resizeDraft, setResizeDraft] = useState(null);
  const resizeDraftRef = useRef(null);
  const multiRef = useRef(null);
  const isDay = days === 1;
  // 반응형: 기준 폭 이하이면 맨 바깥에 class를 붙임 (기준 숫자는 lib/breakpoints.js)
  const isStacked = useMaxWidth(BREAKPOINTS.stacked);
  const isHeaderTwoRows = useMaxWidth(BREAKPOINTS.headerTwoRows);

  // 바뀌면 바로 저장 → 새로고침해도 그대로 남음 (임시 값은 확정 전이라 저장하지 않음)
  useEffect(() => saveRecords(records), [records]);
  useEffect(() => saveDayMemos(dayMemos), [dayMemos]);

  // 화면에 보일 기록: 시간 수정 중이면 임시 값을 덮어씌워 미리보기
  // (블록 끝을 끄는 중이어도 마찬가지)
  const drafts = [timeDraft, resizeDraft].filter(Boolean);
  const shownRecords = drafts.length
    ? records.map((record) => drafts.reduce((r, d) => (d.id === r.id ? { ...r, ...d } : r), record))
    : records;

  // 선택된 기록은 날짜로 자르기 전 "원래 기록"을 넘김 (자정 넘는 기록도 시간이 온전히 보이도록)
  const selectedRecord = shownRecords.find((record) => record.id === selectedId) ?? null;

  function select(id, colDate = null) {
    setTimeDraft(null); // 다른 기록을 고르면 수정 중이던 시간은 버림
    setSelectedId(id);
    setPopoverDate(colDate);
  }

  function updateRecord(id, changes) {
    setRecords((prev) => prev.map((record) => (record.id === id ? { ...record, ...changes } : record)));
  }

  function deleteRecord(id) {
    setRecords((prev) => prev.filter((record) => record.id !== id));
    select(null);
  }

  // 드래그로 새 기록 만들기 → 만든 기록을 바로 선택 (업무 칸에 입력할 수 있게)
  function createRecord(recordDate, startMin, endMin) {
    const record = { id: createId(), date: recordDate, startMin, endMin, title: '', color: NEW_RECORD_COLOR, memo: '' };
    if (isOverlap(record, records)) return;
    setRecords((prev) => [...prev, record]);
    select(record.id, recordDate);
  }

  function commitTimeDraft() {
    if (timeDraft) updateRecord(timeDraft.id, { startMin: timeDraft.startMin, endMin: timeDraft.endMin });
    setTimeDraft(null);
  }

  // 팝오버 닫기: 업무·색상·메모는 입력할 때 이미 저장됨. 시간 팝업이 열려 있었다면 확정 또는 취소
  function closePopover({ commitTime }) {
    if (commitTime) commitTimeDraft();
    select(null);
  }

  // 블록 시작/끝 핸들 끌기. gridDate = 끌고 있는 격자(날짜 열)의 날짜, minute = 그 격자에서 마우스 위치(분)
  const resize = {
    move(id, gridDate, edge, minute) {
      const record = records.find((r) => r.id === id); // 끌기 전 원래 기록 기준으로 계산
      if (!record) return null;
      // 격자 날짜 기준 분 → 기록 날짜 기준 분 (자정 넘는 기록을 다음 날 칸에서 끌 때 +1440)
      const target = minute + daysBetween(record.date, gridDate) * MINUTES_PER_DAY;
      const draft = { id, ...resizeRecord(record, edge, target, records) };
      resizeDraftRef.current = draft;
      setResizeDraft(draft);
      return draft;
    },
    end(commit) {
      const draft = resizeDraftRef.current;
      if (commit && draft) updateRecord(draft.id, { startMin: draft.startMin, endMin: draft.endMin }); // → localStorage 저장
      resizeDraftRef.current = null;
      setResizeDraft(null);
    },
  };

  const timeEdit = {
    draft: timeDraft,
    records,
    onOpen: () =>
      selectedRecord &&
      setTimeDraft({ id: selectedRecord.id, startMin: selectedRecord.startMin, endMin: selectedRecord.endMin }),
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

  const title = isDay ? formatDayTitle(date) : formatRangeTitle(date, days);

  return (
    <div className={`app${isStacked ? ' is-stacked' : ''}${isHeaderTwoRows ? ' is-header-2rows' : ''}`}>
      <Header
        title={title}
        onPrev={() => goTo(addDays(date, -days))}
        onNext={() => goTo(addDays(date, days))}
        onToday={() => goTo(todayStr())}
        days={days}
        onDaysChange={changeDays}
      />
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
            records={getRecordsForDate(shownRecords, date)}
            selectedId={selectedId}
            onSelect={(id) => select(id, date)}
            onCreate={(startMin, endMin) => createRecord(date, startMin, endMin)}
            onResizeMove={(id, edge, minute) => resize.move(id, date, edge, minute)}
            onResizeEnd={resize.end}
            dayMemo={getDayMemo(dayMemos, date)}
            onDayMemoChange={(text) => setDayMemos((prev) => setDayMemo(prev, date, text))}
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
            onCreate={createRecord}
            onResizeMove={resize.move}
            onResizeEnd={resize.end}
            onDayMemoChange={(d, text) => setDayMemos((prev) => setDayMemo(prev, d, text))}
            onHorizontalScroll={() => selectedId && closePopover({ commitTime: true })}
          />
        )}
      </main>

      {/* 기록 상세 팝오버: 일 / 주 / 일수 화면 공통. 클릭한 블록 옆에 뜸 */}
      {selectedRecord && (
        <RecordPopover
          recordId={selectedRecord.id}
          anchorDates={[popoverDate, selectedRecord.date].filter(Boolean)}
          timeEditOpen={!!timeDraft}
          onClose={closePopover}
        >
          <RecordDetail
            record={selectedRecord}
            dateLabel={`${formatMonthDay(selectedRecord.date)} ${weekdayLabel(selectedRecord.date)}`}
            onChange={(changes) => updateRecord(selectedRecord.id, changes)}
            onDelete={() => deleteRecord(selectedRecord.id)}
            timeEdit={timeEdit}
          />
        </RecordPopover>
      )}
    </div>
  );
}
