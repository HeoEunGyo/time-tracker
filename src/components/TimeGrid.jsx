// 시간 격자: 0~23시 24행. 기록들을 시간 행 조각으로 나눠 각 행에 넘겨줍니다.
// 일 화면과 여러 날 화면(날짜 열 하나)에서 같이 씁니다.
//
// 빈 칸을 드래그하면 새 기록을 만듭니다: 5분 스냅, 다른 기록과 겹치지 않게 그 사이까지만 늘어남.
// 기록 블록의 시작/끝 핸들을 드래그하면 시간을 고칩니다:
//   계산(5분 스냅·최소 5분·겹침 앞에서 멈춤)은 App이 lib/time.js 의 resizeRecord로 하고,
//   여기서는 마우스 위치 → 분만 알려 줍니다. 놓으면 저장, Esc면 취소.
// records 는 이 날짜에 보이는 조각들(getRecordsForDate 결과)입니다.
import { useEffect, useRef, useState } from 'react';
import TimeRow from './TimeRow.jsx';
import { splitByHour, blockShape, snapTo5, formatTime, MINUTES_PER_DAY, MIN_LENGTH } from '../lib/time.js';
import { DEFAULT_COLOR } from '../lib/colors.js';
import { blockColor } from '../lib/categories.js';
import './TimeGrid.css';

export const NEW_RECORD_COLOR = DEFAULT_COLOR; // 드래그로 만든 새 기록에 저장하는 색 (카테고리가 없는 동안 기록은 회색으로 보임)

// kind: 'record'(기록) / 'plan'(계획) — 새로 끄는 동안 미리보기 색을 정할 때 씀
// onResizeMove(id, edge, minute) → 적용될 { startMin, endMin } (마우스 옆 시간 표시용)
// onResizeEnd(commit) → true면 저장, false면 원래 시간으로
export default function TimeGrid({ kind = 'record', records, selectedId, onSelect, onCreate, onResizeMove, onResizeEnd, showLabel = true }) {
  const gridRef = useRef(null);
  const justCreated = useRef(false);
  const [drag, setDrag] = useState(null); // 새 기록 만들기: { anchor, current, lo, hi }
  const [resize, setResize] = useState(null); // 시간 고치기: { id, edge, moved, x, y, startMin, endMin }

  /** 마우스 위치 → 그 날 00:00부터 몇 분째인지 (5분 단위) */
  function minuteAt(e) {
    const rows = gridRef.current.querySelectorAll('.time-row-cells');
    const first = rows[0].getBoundingClientRect();
    const hour = Math.floor((e.clientY - first.top) / first.height);
    if (hour < 0) return 0;
    if (hour > 23) return MINUTES_PER_DAY;
    const ratio = Math.min(Math.max((e.clientX - first.left) / first.width, 0), 1);
    return snapTo5(hour * 60 + ratio * 60);
  }

  function handlePointerDown(e) {
    if (e.button !== 0) return;

    // 1) 기록 블록의 시작/끝 핸들 → 시간 고치기 시작
    const handle = e.target.closest('[data-handle]');
    if (handle && onResizeMove) {
      const id = handle.closest('[data-record-id]').dataset.recordId;
      setResize({ id, edge: handle.dataset.handle, moved: false });
      gridRef.current.setPointerCapture(e.pointerId);
      return;
    }

    // 2) 빈 칸 → 새 기록 만들기 시작
    if (!onCreate || e.target.closest('.record-block, .record-link')) return; // 블록·연결 조각 위는 제외
    const anchor = minuteAt(e);
    // 이미 있는 기록 안에서는 시작하지 않음
    if (records.some((r) => r.startMin < anchor && anchor < r.endMin)) return;
    // 앞뒤 기록 사이까지만 늘어날 수 있음 (겹침 금지)
    const lo = Math.max(0, ...records.filter((r) => r.endMin <= anchor).map((r) => r.endMin));
    const hi = Math.min(MINUTES_PER_DAY, ...records.filter((r) => r.startMin >= anchor).map((r) => r.startMin));
    setDrag({ anchor, current: anchor, lo, hi });
    gridRef.current.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e) {
    if (resize) {
      const result = onResizeMove(resize.id, resize.edge, minuteAt(e));
      if (result) setResize({ ...resize, ...result, moved: true, x: e.clientX, y: e.clientY });
      return;
    }
    if (!drag) return;
    const current = Math.min(Math.max(minuteAt(e), drag.lo), drag.hi);
    if (current !== drag.current) setDrag({ ...drag, current });
  }

  function handlePointerUp(e) {
    if (resize) {
      setResize(null);
      justCreated.current = true; // 바로 뒤따르는 click을 막음 (드래그했으면 팝오버를 열지 않음)
      if (resize.moved) onResizeEnd(true);
      else {
        // 움직이지 않고 그냥 눌렀다 뗌 → 보통 클릭처럼 팝오버 열기
        onResizeEnd(false);
        onSelect?.(resize.id);
      }
      return;
    }
    if (!drag) return;
    // 손을 뗀 위치로 마지막 값을 다시 계산 (빠르게 끌면 마지막 move가 화면에 반영되기 전에 끝날 수 있음)
    const current = Math.min(Math.max(minuteAt(e), drag.lo), drag.hi);
    const startMin = Math.min(drag.anchor, current);
    const endMin = Math.max(drag.anchor, current);
    setDrag(null);
    if (endMin - startMin >= MIN_LENGTH) {
      justCreated.current = true; // 바로 뒤따르는 click(빈 칸 클릭 = 선택 해제)을 막기 위해
      onCreate(startMin, endMin);
    }
  }

  // 시간 고치는 중 Esc → 취소하고 원래 시간으로 (팝오버의 Esc 닫기보다 먼저 받아서 여기서 끝냄)
  const resizing = !!resize;
  const latestEnd = useRef(onResizeEnd);
  latestEnd.current = onResizeEnd;
  useEffect(() => {
    if (!resizing) return undefined;
    function handleKeyDown(e) {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setResize(null);
      latestEnd.current(false);
    }
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [resizing]);

  // 드래그 중인 새 기록 미리보기
  const shown = [...records];
  if (drag && Math.abs(drag.current - drag.anchor) >= MIN_LENGTH) {
    shown.push({
      id: '__new__',
      startMin: Math.min(drag.anchor, drag.current),
      endMin: Math.max(drag.anchor, drag.current),
      title: '',
      color: blockColor({ color: NEW_RECORD_COLOR }, [], kind), // 놓은 뒤의 색과 같게
    });
  }

  // 시간(0~23)별로 그 행에 그릴 기록 조각 모으기
  const piecesByHour = Array.from({ length: 24 }, () => []);
  for (const record of shown) {
    const hourPieces = splitByHour(record.startMin, record.endMin);
    const shapes = blockShape(hourPieces, record); // 둥근 모서리·줄 사이 연결·틈 (lib/time.js)
    const canResize = !!onResizeMove && record.id !== '__new__';
    hourPieces.forEach((piece, index) => {
      piecesByHour[piece.hour].push({
        ...piece,
        recordId: record.id,
        title: record.title,
        color: record.color,
        selected: record.id === selectedId || record.id === '__new__' || record.id === resize?.id,
        isFirst: index === 0,
        shape: shapes[index],
        // 핸들: 기록의 진짜 시작/끝이 이 날짜에 있을 때만 (자정을 넘어 이어지는 쪽 끝에는 없음)
        startHandle: canResize && index === 0 && !record.continuesFromPrev,
        endHandle: canResize && index === hourPieces.length - 1 && !record.continuesToNext,
      });
    });
  }

  return (
    <div
      className={`time-grid${drag ? ' is-dragging' : ''}${resize ? ' is-resizing' : ''}`}
      ref={gridRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        setDrag(null);
        if (resize) {
          setResize(null);
          onResizeEnd(false);
        }
      }}
      onClickCapture={(e) => {
        if (justCreated.current) {
          justCreated.current = false;
          e.stopPropagation();
        }
      }}
    >
      {piecesByHour.map((pieces, hour) => (
        <TimeRow key={hour} hour={hour} pieces={pieces} onSelect={onSelect} showLabel={showLabel} />
      ))}

      {/* 시간 고치는 중: 마우스 옆에 바뀌는 시간 (예: 13:00 – 15:30) */}
      {resize?.moved && (
        <div className="time-grid-tip" style={{ left: resize.x + 12, top: resize.y + 16 }}>
          {formatTime(resize.startMin)} – {formatTime(resize.endMin)}
        </div>
      )}
    </div>
  );
}
