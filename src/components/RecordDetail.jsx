// 기록 상세: 업무 / 시간 / 색상 / 메모 / 기록 삭제.
// 일 화면에서는 가운데 패널, 주·일수 화면(5단계)에서는 팝오버 안에서 같은 내용을 씁니다.
// 입력하는 즉시 onChange로 올려 보내서 왼쪽 블록에 바로 반영되고 저장됩니다.
import { useEffect, useRef } from 'react';
import ColorPicker from './ColorPicker.jsx';
import TimeEditPopup from './TimeEditPopup.jsx';
import { formatTimeLabel, formatDuration } from '../lib/time.js';
import './RecordDetail.css';

// timeEdit: 시간 팝업 관련 { draft, records, onOpen, onChange, onCommit, onCancel }. draft가 있으면 팝업이 열린 상태
// variant: 'panel'(일 화면 가운데 패널) | 'popover'(여러 날 화면 팝오버 — 글자·간격이 조금 작고, 제목 옆에 날짜)
export default function RecordDetail({ record, onChange, onDelete, timeEdit, variant = 'panel', dateLabel }) {
  const titleRef = useRef(null);

  // 방금 드래그로 만든(업무 이름이 빈) 기록이면 업무 칸에 바로 입력할 수 있게
  useEffect(() => {
    if (record.title === '') titleRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record.id]);

  function handleDelete() {
    if (window.confirm('삭제할까요?')) onDelete();
  }

  return (
    <div className={`record-detail record-detail--${variant}`}>
      <div className="record-detail-header">
        <h2 className={variant === 'panel' ? 't-title-5' : 'record-detail-title'}>기록 상세</h2>
        {dateLabel && <span className="record-detail-date">{dateLabel}</span>}
      </div>

      <div className="record-detail-field">
        <span className="field-label">업무</span>
        <input
          ref={titleRef}
          className="field"
          value={record.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="업무 입력"
        />
      </div>

      <div className="record-detail-field">
        <span className="field-label">시간</span>
        <div className="record-detail-time">
          {/* 누르면 팝업 열기, 열려 있을 때 다시 누르면 저장하고 닫기 */}
          <button
            type="button"
            className="time-chip"
            data-time-chip
            onClick={timeEdit.draft ? timeEdit.onCommit : timeEdit.onOpen}
          >
            {formatTimeLabel(record.startMin)} – {formatTimeLabel(record.endMin)}
          </button>
          <span className="record-detail-duration">{formatDuration(record.endMin - record.startMin)}</span>
          {timeEdit.draft && (
            <TimeEditPopup
              record={record}
              draft={timeEdit.draft}
              records={timeEdit.records}
              onChange={timeEdit.onChange}
              onCommit={timeEdit.onCommit}
              onCancel={timeEdit.onCancel}
            />
          )}
        </div>
      </div>

      <div className="record-detail-field">
        <span className="field-label">색상</span>
        <ColorPicker value={record.color} onChange={(color) => onChange({ color })} />
      </div>

      <div className="record-detail-field record-detail-memo">
        <span className="field-label">메모</span>
        <textarea
          className="field"
          value={record.memo}
          onChange={(e) => onChange({ memo: e.target.value })}
          placeholder="메모 입력"
        />
      </div>

      <button type="button" className="record-detail-delete" onClick={handleDelete}>
        기록 삭제
      </button>
    </div>
  );
}
