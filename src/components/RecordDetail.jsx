// 기록 상세: 업무 / 시간 / 카테고리 / 메모 / 기록 삭제. (4차: '색상' 칸은 카테고리로 바뀜)
// 일 / 주 / 일수 화면 모두 블록 옆 팝오버(RecordPopover) 안에 들어갑니다.
// 입력하는 즉시 onChange로 올려 보내서 왼쪽 블록에 바로 반영되고 저장됩니다.
import { useEffect, useRef } from 'react';
import CategoryChips from './CategoryChips.jsx';
import RichMemo from './RichMemo.jsx';
import TimeEditPopup from './TimeEditPopup.jsx';
import { titleForCategory } from '../lib/categories.js';
import { formatTimeLabel, formatDuration } from '../lib/time.js';
import './RecordDetail.css';

// timeEdit: 시간 팝업 관련 { draft, records, onOpen, onChange, onCommit, onCancel }. draft가 있으면 팝업이 열린 상태
// dateLabel: 오른쪽 위에 보일 날짜 (예: '12.02 수')
// kindLabel: '기록' 또는 '계획' — 제목('기록 상세')과 삭제 버튼 글자에 씀. 동작은 둘이 똑같음
// categories: 카테고리 목록, onEditCategories: '+ 편집' 칩을 눌렀을 때
export default function RecordDetail({
  record, onChange, onDelete, timeEdit, dateLabel, kindLabel = '기록', categories = [], onEditCategories,
}) {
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
    <div className="record-detail">
      <div className="record-detail-header">
        <h2 className="record-detail-title">{kindLabel} 상세</h2>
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
        <span className="field-label">카테고리</span>
        <CategoryChips
          categories={categories}
          value={record.categoryId}
          // 업무가 비었거나 직전 카테고리 이름 그대로면 업무도 함께 바뀜
          onChange={(categoryId) =>
            onChange({ categoryId, title: titleForCategory(record.title, categories, record.categoryId, categoryId) })
          }
          onEdit={onEditCategories}
        />
      </div>

      <div className="record-detail-field record-detail-memo">
        <span className="field-label">메모</span>
        <RichMemo
          key={record.id}
          className="field"
          value={record.memo}
          doc={record.memoDoc}
          onChange={(memo, memoDoc) => onChange({ memo, memoDoc })}
        />
      </div>

      <button type="button" className="record-detail-delete" onClick={handleDelete}>
        {kindLabel} 삭제
      </button>
    </div>
  );
}
