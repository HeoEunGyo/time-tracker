// 시간 세부 설정 팝업 (피그마 '시간 수정 팝오버')
// 행마다 [라벨] [-5분] [-1분] [시간 입력칸] [+1분] [+5분]. 1분 단위로 조절하고 5분 스냅은 하지 않습니다.
//
// 바꾼 값은 draft(임시 값)로만 올려 보내서 격자에 미리보기로 보이고, 확정/취소는 App이 처리합니다.
//  - 팝업 바깥(격자 제외)을 누르면 → onCommit (저장하고 닫기)
//  - 격자의 칸이나 기록을 누르면, 또는 Esc → onCancel (원래 시간으로)
import { useEffect, useRef, useState } from 'react';
import { formatTime, parseTimeInput, resolveEndInput, checkTimeRange } from '../lib/time.js';
import './TimeEditPopup.css';

const STEPS = [-5, -1, +1, +5];

const REASON_TEXT = {
  order: '시작은 종료보다 앞이어야 해요',
  range: '이 범위로는 바꿀 수 없어요',
  overlap: '다른 기록과 겹쳐요',
};

export default function TimeEditPopup({ record, draft, records, onChange, onCommit, onCancel }) {
  const popupRef = useRef(null);
  const [editing, setEditing] = useState(null); // { field: 'startMin' | 'endMin', text }
  const [message, setMessage] = useState('');

  // 최신 콜백을 ref에 담아 두고, 문서 전체 리스너는 한 번만 붙입니다.
  const handlers = useRef({ onCommit, onCancel });
  handlers.current = { onCommit, onCancel };

  useEffect(() => {
    function handlePointerDown(e) {
      const target = e.target;
      if (popupRef.current?.contains(target)) return; // 팝업 안
      if (target.closest('[data-time-chip]')) return; // 시간 버튼은 자기가 처리(열기/닫기)
      if (target.closest('.time-grid')) handlers.current.onCancel(); // 다른 칸·다른 기록 → 취소
      else handlers.current.onCommit(); // 그 밖의 빈 영역 → 저장
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') handlers.current.onCancel();
    }
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  /** field를 value로 바꾼 결과가 규칙에 맞는지 (맞으면 null) */
  function check(field, value) {
    const next = { ...draft, [field]: value };
    return checkTimeRange(record, next.startMin, next.endMin, records);
  }

  function apply(field, value) {
    onChange({ ...draft, [field]: value });
    setMessage('');
  }

  /** 입력칸 글자 → 분. 형식이 틀리면 null */
  function textToValue(field, text) {
    const min = parseTimeInput(text);
    if (min === null) return null;
    if (field === 'startMin') return min === 1440 ? null : min;
    return resolveEndInput(min, draft.startMin);
  }

  function handleType(field, text) {
    setEditing({ field, text });
    // "13:07"처럼 형식이 완성되고 규칙에도 맞으면 바로 미리보기.
    // ':' 없이 "1307"로 칠 때는 중간값("130" = 01:30)이 튀지 않도록 입력을 마칠 때만 적용
    if (!text.includes(':')) return;
    const value = textToValue(field, text);
    if (value !== null && value !== draft[field] && !check(field, value)) apply(field, value);
  }

  // 입력을 마칠 때(포커스가 빠지거나 Enter): 틀린 값이면 이전 값으로 되돌림
  function finishTyping(field) {
    if (editing?.field !== field) return;
    const value = textToValue(field, editing.text);
    setEditing(null);
    if (value === null) return setMessage('시간 형식이 맞지 않아요 (예: 13:07)');
    if (value === draft[field]) return;
    const reason = check(field, value);
    if (reason) setMessage(`${REASON_TEXT[reason]} — 이전 값으로 되돌렸어요`);
    else apply(field, value);
  }

  function renderRow(field, label) {
    const value = draft[field];
    const isNextDay = value > 1440;
    const inputs = STEPS.map((step) => {
      const reason = check(field, value + step);
      return (
        <button
          key={step}
          type="button"
          className="time-edit-step"
          disabled={!!reason}
          title={reason ? REASON_TEXT[reason] : undefined}
          onClick={() => apply(field, value + step)}
        >
          {step > 0 ? `+${step}분` : `${step}분`}
        </button>
      );
    });

    return (
      <div className="time-edit-row">
        <span className="time-edit-label">{label}</span>
        <div className="time-edit-controls">
          {inputs.slice(0, 2)}
          <label className="time-edit-input">
            {isNextDay && <span className="time-edit-next-day">다음 날</span>}
            <input
              value={editing?.field === field ? editing.text : formatTime(value)}
              onFocus={(e) => {
                setEditing({ field, text: formatTime(value) });
                e.target.select();
              }}
              onChange={(e) => handleType(field, e.target.value)}
              onBlur={() => finishTyping(field)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.target.blur();
              }}
              aria-label={`${label} 시간`}
              inputMode="numeric"
              maxLength={5}
            />
          </label>
          {inputs.slice(2)}
        </div>
      </div>
    );
  }

  return (
    <div className="time-edit-popup" ref={popupRef} role="dialog" aria-label="시간 수정">
      {renderRow('startMin', '시작')}
      {renderRow('endMin', '종료')}
      {message && <p className="time-edit-message">{message}</p>}
    </div>
  );
}
