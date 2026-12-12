// 상단 헤더 (피그마 113:14839)
//   왼쪽: [< 날짜 >] (기록 화면은 [오늘] 칩도) + [기록 | 통계] 토글
//   오른쪽: 보기 선택 (메뉴 항목은 App이 화면별로 넘겨줌)
import ViewMenu from './ViewMenu.jsx';
import { titleParts } from '../lib/period.js';
import chevronLeft from '../assets/icons/chevron-left-20.svg';
import chevronRight from '../assets/icons/chevron-right-20.svg';
import './Header.css';

const MODES = [
  { key: 'record', label: '기록' },
  { key: 'stats', label: '통계' },
];

// mode: 'record' / 'stats', onModeChange(mode)
// onToday: 있으면 [오늘] 칩을 보여 줌 (통계 화면에는 없음 — 피그마)
// viewLabel, viewItems: 보기 선택 버튼 글자와 메뉴 항목 (ViewMenu 참고)
export default function Header({ title, onPrev, onNext, onToday, mode, onModeChange, viewLabel, viewItems }) {
  return (
    <header className="header">
      <div className="header-left">
        <div className="header-nav">
          <button type="button" className="header-round-btn" aria-label="이전" onClick={onPrev}>
            <img src={chevronLeft} width="20" height="20" alt="" />
          </button>
          <h1 className="header-title">
            {titleParts(title).map((part) => (
              <span key={part}>{part}</span>
            ))}
          </h1>
          <button type="button" className="header-round-btn" aria-label="다음" onClick={onNext}>
            <img src={chevronRight} width="20" height="20" alt="" />
          </button>
          {onToday && (
            <button type="button" className="header-today" onClick={onToday}>
              오늘
            </button>
          )}
        </div>

        {/* [기록 | 통계] 토글: 선택된 쪽만 흰 배경 */}
        <div className="header-mode" role="tablist" aria-label="화면 전환">
          {MODES.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={mode === key}
              className={`header-mode-btn${mode === key ? ' is-selected' : ''}`}
              onClick={() => mode !== key && onModeChange(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <ViewMenu label={viewLabel} items={viewItems} />
    </header>
  );
}
