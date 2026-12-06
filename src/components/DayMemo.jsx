// 하루 메모: 체크리스트 없이 자유 입력 textarea 하나. 입력하는 대로 저장됩니다.
// compact: 주·일수 화면의 날짜 열 아래 메모 (박스 없이, 작은 글자)
import './DayMemo.css';

export default function DayMemo({ value, onChange, compact = false }) {
  return (
    <div className={`day-memo${compact ? ' day-memo--compact' : ''}`}>
      <h2 className={compact ? 'day-memo-title' : 't-title-5'}>메모</h2>
      <textarea
        className="field day-memo-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="메모 입력"
      />
    </div>
  );
}
