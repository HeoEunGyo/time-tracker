// 보기 선택 버튼 + 드롭다운: 일 / 주 / 일수 > (2일~6일 하위 메뉴)
// days: 1 = 일, 7 = 주, 2~6 = 일수
import { useEffect, useRef, useState } from 'react';
import chevronDown from '../assets/icons/chevron-down.svg';
import chevronRight from '../assets/icons/chevron-right.svg';
import './ViewMenu.css';

const SUB_DAYS = [2, 3, 4, 5, 6];

export function viewLabel(days) {
  if (days === 1) return '일';
  if (days === 7) return '주';
  return `${days}일`;
}

export default function ViewMenu({ days, onChange }) {
  const [open, setOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const rootRef = useRef(null);

  // 바깥을 누르거나 Esc → 닫기
  useEffect(() => {
    if (!open) return undefined;
    function handlePointerDown(e) {
      if (!rootRef.current.contains(e.target)) setOpen(false);
    }
    function handleKeyDown(e) {
      if (e.key === 'Escape') setOpen(false);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  function choose(value) {
    onChange(value);
    setOpen(false);
    setSubOpen(false);
  }

  const isMultiDays = days >= 2 && days <= 6;

  return (
    <div className="view-menu" ref={rootRef}>
      <button
        type="button"
        className="header-view"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setSubOpen(false);
        }}
      >
        <span>{viewLabel(days)}</span>
        <img src={chevronDown} width="16" height="16" alt="" />
      </button>

      {open && (
        <div className="view-menu-list" role="menu">
          <MenuItem selected={days === 1} onClick={() => choose(1)} onHover={() => setSubOpen(false)}>
            일
          </MenuItem>
          <MenuItem selected={days === 7} onClick={() => choose(7)} onHover={() => setSubOpen(false)}>
            주
          </MenuItem>
          <div className="view-menu-sub-wrap" onMouseEnter={() => setSubOpen(true)}>
            <MenuItem selected={isMultiDays} onClick={() => setSubOpen((v) => !v)} hasSub active={subOpen}>
              일수
            </MenuItem>
            {subOpen && (
              <div className="view-menu-list view-menu-sub" role="menu">
                {SUB_DAYS.map((n) => (
                  <MenuItem key={n} selected={days === n} onClick={() => choose(n)}>
                    {n}일
                  </MenuItem>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MenuItem({ selected, onClick, onHover, hasSub, active, children }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`view-menu-item${selected ? ' is-selected' : ''}${active ? ' is-active' : ''}`}
      onClick={onClick}
      onMouseEnter={onHover}
    >
      <span>{children}</span>
      {hasSub && <img src={chevronRight} width="14" height="14" alt="" />}
    </button>
  );
}
