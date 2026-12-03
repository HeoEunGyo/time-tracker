// 시간 격자: 0~23시 24행. 기록들을 시간 행 조각으로 나눠 각 행에 넘겨줍니다.
// 일 화면과 여러 날 화면(날짜 열 하나)에서 같이 씁니다.
//
// 빈 칸을 드래그하면 새 기록을 만듭니다: 5분 스냅, 다른 기록과 겹치지 않게 그 사이까지만 늘어남.
// records 는 이 날짜에 보이는 조각들(getRecordsForDate 결과)입니다.
import { useRef, useState } from 'react';
import TimeRow from './TimeRow.jsx';
import { splitByHour, snapTo5, MINUTES_PER_DAY } from '../lib/time.js';
import './TimeGrid.css';

const MIN_LENGTH = 5; // 이보다 짧게 끌면 그냥 클릭으로 봄
import { DEFAULT_COLOR } from '../lib/colors.js';

export const NEW_RECORD_COLOR = DEFAULT_COLOR; // 드래그로 만든 새 기록의 색

export default function TimeGrid({ records, selectedId, onSelect, onCreate, showLabel = true }) {
  const gridRef = useRef(null);
  const justCreated = useRef(false);
  const [drag, setDrag] = useState(null); // { anchor, current, lo, hi }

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
    if (!onCreate || e.button !== 0 || e.target.closest('.record-block')) return;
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
    if (!drag) return;
    const current = Math.min(Math.max(minuteAt(e), drag.lo), drag.hi);
    if (current !== drag.current) setDrag({ ...drag, current });
  }

  function handlePointerUp(e) {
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

  // 드래그 중인 새 기록 미리보기
  const shown = [...records];
  if (drag && Math.abs(drag.current - drag.anchor) >= MIN_LENGTH) {
    shown.push({
      id: '__new__',
      startMin: Math.min(drag.anchor, drag.current),
      endMin: Math.max(drag.anchor, drag.current),
      title: '',
      color: NEW_RECORD_COLOR,
    });
  }

  // 시간(0~23)별로 그 행에 그릴 기록 조각 모으기
  const piecesByHour = Array.from({ length: 24 }, () => []);
  for (const record of shown) {
    splitByHour(record.startMin, record.endMin).forEach((piece, index) => {
      piecesByHour[piece.hour].push({
        ...piece,
        recordId: record.id,
        title: record.title,
        color: record.color,
        selected: record.id === selectedId || record.id === '__new__',
        isFirst: index === 0,
      });
    });
  }

  return (
    <div
      className={`time-grid${drag ? ' is-dragging' : ''}`}
      ref={gridRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => setDrag(null)}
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
    </div>
  );
}
