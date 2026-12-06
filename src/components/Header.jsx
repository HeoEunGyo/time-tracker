// 상단 헤더: < 날짜 > 오늘 칩 / 오른쪽 보기 선택(일·주·일수)
import ViewMenu from './ViewMenu.jsx';
import chevronLeft from '../assets/icons/chevron-left-20.svg';
import chevronRight from '../assets/icons/chevron-right-20.svg';
import './Header.css';

export default function Header({ title, onPrev, onNext, onToday, days, onDaysChange }) {
  return (
    <header className="header">
      <div className="header-nav">
        <button type="button" className="header-round-btn" aria-label="이전" onClick={onPrev}>
          <img src={chevronLeft} width="20" height="20" alt="" />
        </button>
        <h1 className="header-title">{title}</h1>
        <button type="button" className="header-round-btn" aria-label="다음" onClick={onNext}>
          <img src={chevronRight} width="20" height="20" alt="" />
        </button>
        <button type="button" className="header-today" onClick={onToday}>
          오늘
        </button>
      </div>

      <ViewMenu days={days} onChange={onDaysChange} />
    </header>
  );
}
