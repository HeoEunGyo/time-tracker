// '기록 상세' 팝오버 — 일 / 주 / 일수 화면 공통 (피그마 '기록 상세 팝오버 (블록 클릭 시)')
// 클릭한 기록 블록 옆에 뜨고, 화면 밖으로 잘리지 않게 위치를 맞춥니다.
//  - 기본: 블록 오른쪽 16px, 세로는 블록 가운데에 맞춤 (피그마와 같음)
//  - 오른쪽 공간이 모자라면 블록 왼쪽에
//  - 위아래도 화면 안으로
// 페이지 위에 직접 띄우기 위해 document.body에 그립니다(portal) → 세로 스크롤해도 블록을 따라감.
import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { hasOpenLayer } from '../hooks/useLayer.js';
import './RecordPopover.css';

const OFFSET = 16; // 블록과 팝오버 사이
const MARGIN = 16; // 화면 가장자리 여유

/**
 * 그 날짜 열에서 이 블록들을 모두 감싸는 사각형.
 * 일 화면은 같은 날짜 영역이 두 개(계획, 기록)라서, 그 날짜의 영역을 모두 찾아봅니다.
 */
function findBlockRect(recordId, dates) {
  for (const date of dates) {
    const blocks = document.querySelectorAll(`[data-col-date="${date}"] [data-record-id="${recordId}"]`);
    if (!blocks.length) continue;
    const rects = [...blocks].map((b) => b.getBoundingClientRect());
    return {
      left: Math.min(...rects.map((r) => r.left)),
      right: Math.max(...rects.map((r) => r.right)),
      top: Math.min(...rects.map((r) => r.top)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    };
  }
  return null;
}

// label: 화면 읽기 프로그램용 이름 ('기록 상세' / '계획 상세')
export default function RecordPopover({ recordId, anchorDates, timeEditOpen, onClose, label = '기록 상세', children }) {
  const popRef = useRef(null);

  // 그릴 때마다(시간이 바뀌어 블록 크기가 달라져도) 위치 다시 계산
  useLayoutEffect(() => {
    function place() {
      const pop = popRef.current;
      const rect = findBlockRect(recordId, anchorDates);
      if (!pop || !rect) return;
      const w = pop.offsetWidth;
      const h = pop.offsetHeight;
      const vw = document.documentElement.clientWidth;
      const vh = window.innerHeight;

      let left = rect.right + OFFSET;
      if (left + w > vw - MARGIN) left = rect.left - OFFSET - w; // 오른쪽이 모자라면 왼쪽
      left = Math.max(MARGIN, Math.min(left, vw - MARGIN - w));

      let top = (rect.top + rect.bottom) / 2 - h / 2;
      top = Math.max(MARGIN, Math.min(top, vh - MARGIN - h));

      pop.style.left = `${left + window.scrollX}px`;
      pop.style.top = `${top + window.scrollY}px`;
    }
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  });

  // 최신 값을 ref에 담아 두고 문서 리스너는 한 번만
  const latest = useRef({ onClose, timeEditOpen });
  latest.current = { onClose, timeEditOpen };

  useEffect(() => {
    function handlePointerDown(e) {
      // 카테고리 편집 같은 위 층 창이 떠 있으면 그 창이 바깥 클릭을 처리 (이 팝오버는 그대로)
      if (hasOpenLayer()) return;
      const target = e.target;
      if (popRef.current?.contains(target)) return; // 팝오버 안
      if (target.closest('[data-record-id]')) return; // 다른 기록 블록 → 그 기록 선택으로 바뀜
      // 격자 칸을 누르면: 수정 중인 시간은 버리고 닫기(4단계 규칙). 그 밖의 곳: 저장하고 닫기
      latest.current.onClose({ commitTime: !target.closest('.time-grid') });
    }
    function handleKeyDown(e) {
      // 시간 팝업이 열려 있으면 Esc는 시간 팝업만 취소
      // 위 층 창이 떠 있으면 Esc는 그 창만 닫음
      if (e.key === 'Escape' && !latest.current.timeEditOpen && !hasOpenLayer()) latest.current.onClose({ commitTime: false });
    }
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return createPortal(
    <div className="record-popover" ref={popRef} role="dialog" aria-label={label}>
      {children}
    </div>,
    document.body
  );
}
