// 일 화면: [시간 기록] │ [메모]
// 기록 블록을 누르면 '기록 상세' 팝오버가 블록 옆에 뜹니다(App에서 그림).
import TimeGrid from './TimeGrid.jsx';
import DayMemo from './DayMemo.jsx';
import './DayView.css';

export default function DayView({ date, records, selectedId, onSelect, onCreate, onResizeMove, onResizeEnd, dayMemo, onDayMemoChange }) {
  return (
    <div className="day-view">
      {/* 시간 기록 영역 안에서 기록 블록이 아닌 곳을 누르면 선택 해제.
          data-col-date: 팝오버가 이 영역에서 클릭한 블록을 찾아 옆에 붙도록 (주/일수 화면의 날짜 열과 같은 방식) */}
      <section className="day-view-grid" data-col-date={date} onClick={() => onSelect(null)}>
        <h2 className="t-title-5">시간 기록</h2>
        <TimeGrid
          records={records}
          selectedId={selectedId}
          onSelect={onSelect}
          onCreate={onCreate}
          onResizeMove={onResizeMove}
          onResizeEnd={onResizeEnd}
        />
      </section>

      <section className="day-view-memo">
        <DayMemo value={dayMemo} onChange={onDayMemoChange} />
      </section>
    </div>
  );
}
