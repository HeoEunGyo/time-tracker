// 일 화면: [시간 라벨] [계획] 8px [기록] │ [메모]
// 계획 칸과 기록 칸은 같은 격자(TimeGrid)를 쓰고 동작도 똑같습니다. 데이터만 따로(App이 저장).
// 블록을 누르면 '기록/계획 상세' 팝오버가 블록 옆에 뜹니다(App에서 그림).
import TimeGrid from './TimeGrid.jsx';
import DayMemo from './DayMemo.jsx';
import './DayView.css';

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

// 콜백은 모두 첫 인자로 종류('plan' / 'record')를 받습니다.
export default function DayView({
  date,
  plans,
  records,
  selectedId,
  selectedKind,
  onSelect,
  onCreate,
  onResizeMove,
  onResizeEnd,
  onMove,
  onMoveEnd,
  dayMemo,
  dayMemoDoc,
  onDayMemoChange,
}) {
  // 칸 하나: 제목 + 격자. 칸 안에서 블록이 아닌 곳을 누르면 선택 해제.
  // data-col-date: 팝오버가 이 칸에서 클릭한 블록을 찾아 옆에 붙도록 (주/일수 화면의 날짜 열과 같은 방식)
  function column(kind, title, items) {
    return (
      <div className="day-view-col" data-col-date={date} onClick={() => onSelect(kind, null)}>
        <h2 className="t-title-5 day-view-col-title">{title}</h2>
        <TimeGrid
          kind={kind}
          date={date}
          records={items}
          selectedId={selectedKind === kind ? selectedId : null} // 선택 표시는 같은 종류 칸에만
          showLabel={false}
          onSelect={(id) => onSelect(kind, id)}
          onCreate={(startMin, endMin) => onCreate(kind, startMin, endMin)}
          onResizeMove={(id, edge, minute) => onResizeMove(kind, id, edge, minute)}
          onResizeEnd={onResizeEnd}
          onMove={(id, delta, dayShift) => onMove(kind, id, delta, dayShift)}
          onMoveEnd={onMoveEnd}
        />
      </div>
    );
  }

  return (
    <div className="day-view">
      <section className="day-view-grid">
        {/* 시간 라벨 00~23: 두 칸이 같이 씀. 제목 높이만큼 비워서 격자 행과 줄을 맞춤 */}
        <div className="day-view-labels" aria-hidden>
          <span className="t-title-5 day-view-col-title">&nbsp;</span>
          {HOURS.map((h) => (
            <span key={h} className="time-row-label">
              {h}
            </span>
          ))}
        </div>
        {column('plan', '계획', plans)}
        {column('record', '기록', records)}
      </section>

      <section className="day-view-memo">
        <DayMemo key={date} value={dayMemo} doc={dayMemoDoc} onChange={onDayMemoChange} />
      </section>
    </div>
  );
}
