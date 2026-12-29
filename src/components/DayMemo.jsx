// 하루 메모: 서식·체크리스트를 쓸 수 있는 입력칸 하나. 입력하는 대로 저장됩니다.
// compact: 주·일수 화면의 날짜 열 아래 메모 (박스 없이, 작은 글자)
import RichMemo from './RichMemo.jsx';
import './DayMemo.css';

export default function DayMemo({ value, doc, onChange, compact = false }) {
  return (
    <div className={`day-memo${compact ? ' day-memo--compact' : ''}`}>
      <h2 className={compact ? 'day-memo-title' : 't-title-5'}>메모</h2>
      <RichMemo className="day-memo-input" value={value} doc={doc} onChange={onChange} />
    </div>
  );
}
