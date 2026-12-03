// 일 화면: [시간 기록] [기록 상세(선택했을 때만)] [메모]
import TimeGrid from './TimeGrid.jsx';
import RecordDetail from './RecordDetail.jsx';
import DayMemo from './DayMemo.jsx';
import './DayView.css';

export default function DayView({ records, selectedRecord, onSelect, onCreate, onUpdate, onDelete, timeEdit, dayMemo, onDayMemoChange }) {
  return (
    <div className="day-view">
      {/* 시간 기록 카드 안에서 기록 블록이 아닌 곳을 누르면 선택 해제 */}
      <section className="card day-view-grid" onClick={() => onSelect(null)}>
        <div className="day-view-grid-header">
          <h2 className="day-view-grid-title">시간 기록</h2>
          <span className="day-view-grid-unit">10분 단위</span>
        </div>
        <TimeGrid records={records} selectedId={selectedRecord?.id} onSelect={onSelect} onCreate={onCreate} />
      </section>

      {selectedRecord && (
        <section className="card day-view-detail">
          <RecordDetail
            record={selectedRecord}
            onChange={(changes) => onUpdate(selectedRecord.id, changes)}
            onDelete={() => onDelete(selectedRecord.id)}
            timeEdit={timeEdit}
          />
        </section>
      )}

      <section className="card day-view-memo">
        <DayMemo value={dayMemo} onChange={onDayMemoChange} />
      </section>
    </div>
  );
}
