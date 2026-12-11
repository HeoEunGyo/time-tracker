// 보기 선택 버튼 + 드롭다운 (피그마 113:14960 '선택')
// 기록 화면: 일 / 주 / 일수 › (2일~6일 하위 메뉴)
// 통계 화면: 일 / 주 / 직접 선택 › (누르면 기간 달력 — 5단계)
// items: [{ key, label, selected, onSelect?, sub?: [{ key, label, selected, onSelect }], arrow? }]
//   sub가 있으면 마우스를 올리거나 눌렀을 때 하위 메뉴를 펼침. arrow는 오른쪽 › 표시만
import { useEffect, useRef, useState } from 'react';
import chevronDown from '../assets/icons/chevron-down.svg';
import './ViewMenu.css';

export default function ViewMenu({ label, items }) {
  const [open, setOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(null); // 하위 메뉴가 펼쳐진 항목 key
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

  function choose(onSelect) {
    setOpen(false);
    setSubOpen(null);
    onSelect?.();
  }

  return (
    <div className="view-menu" ref={rootRef}>
      <button
        type="button"
        className="header-view"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setSubOpen(null);
        }}
      >
        <span>{label}</span>
        <img src={chevronDown} width="16" height="16" alt="" />
      </button>

      {open && (
        <div className="view-menu-list" role="menu">
          {items.map((item) =>
            item.sub ? (
              <div key={item.key} className="view-menu-sub-wrap" onMouseEnter={() => setSubOpen(item.key)}>
                <MenuItem
                  selected={item.selected}
                  onClick={() => setSubOpen((v) => (v === item.key ? null : item.key))}
                  arrow
                  active={subOpen === item.key}
                >
                  {item.label}
                </MenuItem>
                {subOpen === item.key && (
                  <div className="view-menu-list view-menu-sub" role="menu">
                    {item.sub.map((sub) => (
                      <MenuItem key={sub.key} selected={sub.selected} onClick={() => choose(sub.onSelect)}>
                        {sub.label}
                      </MenuItem>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <MenuItem
                key={item.key}
                selected={item.selected}
                arrow={item.arrow}
                onClick={() => choose(item.onSelect)}
                onHover={() => setSubOpen(null)}
              >
                {item.label}
              </MenuItem>
            )
          )}
        </div>
      )}
    </div>
  );
}

function MenuItem({ selected, onClick, onHover, arrow, active, children }) {
  return (
    <button
      type="button"
      role="menuitem"
      className={`view-menu-item${selected ? ' is-selected' : ''}${active ? ' is-active' : ''}`}
      onClick={onClick}
      onMouseEnter={onHover}
    >
      <span>{children}</span>
      {/* › : 아래 화살표를 -90도 돌린 16px 아이콘 (피그마와 같음) */}
      {arrow && <img className="view-menu-arrow" src={chevronDown} width="16" height="16" alt="" />}
    </button>
  );
}
