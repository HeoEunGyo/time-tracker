// 겹쳐 뜨는 작은 창(카테고리 편집 → 색상 / 삭제 확인)을 "층"으로 관리합니다.
// 규칙: 바깥 클릭·Esc는 맨 위에 떠 있는 창 하나만 닫습니다.
//  - 바깥 클릭: 맨 위 창의 바깥을 누르면 그 창만 닫힘 (누른 곳의 클릭 자체는 그대로 동작)
//  - Esc: 맨 위 창만 닫힘
// 기록 상세 팝오버는 hasOpenLayer()가 true인 동안 바깥 클릭·Esc에 반응하지 않습니다.
import { useEffect, useRef } from 'react';

const stack = []; // 열린 순서대로 쌓인 층 (마지막이 맨 위)

/** 지금 떠 있는 층이 하나라도 있는지 */
export function hasOpenLayer() {
  return stack.length > 0;
}

/**
 * ref: 이 창의 DOM, onDismiss: 바깥 클릭·Esc로 닫힐 때 부를 함수
 * 창을 여는 버튼(예: '+ 편집')에는 data-layer-opener를 붙여 두면, 그 버튼을 눌러도 '바깥 클릭'으로 닫히지 않음
 * (닫혔다가 같은 클릭으로 다시 열리며 깜빡이는 것 방지)
 */
export default function useLayer(ref, onDismiss) {
  const latest = useRef(onDismiss);
  latest.current = onDismiss;

  useEffect(() => {
    const layer = { ref };
    stack.push(layer);
    const isTop = () => stack[stack.length - 1] === layer;

    function handlePointerDown(e) {
      if (!isTop() || ref.current?.contains(e.target) || e.target.closest?.('[data-layer-opener]')) return;
      e.stopImmediatePropagation(); // 처리 끝 → 뒤에 등록된 다른 창(기록 상세 팝오버 등)은 반응하지 않음
      latest.current();
    }
    function handleKeyDown(e) {
      if (e.key !== 'Escape' || !isTop()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      latest.current();
    }
    document.addEventListener('pointerdown', handlePointerDown, true);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown, true);
      document.removeEventListener('keydown', handleKeyDown);
      stack.splice(stack.indexOf(layer), 1);
    };
  }, [ref]);
}

export const MARGIN = 16; // 화면 가장자리 여유

/**
 * 창을 화면 좌표(left, top)에 놓되, 화면 밖으로 나가지 않게 안쪽으로 밀어 넣습니다.
 * position: absolute 창이라 페이지 스크롤만큼 더해서 적습니다 (기록 상세 팝오버와 같은 방식).
 */
export function placeInViewport(pop, left, top) {
  const vw = document.documentElement.clientWidth;
  const vh = window.innerHeight;
  const x = Math.max(MARGIN, Math.min(left, vw - MARGIN - pop.offsetWidth));
  const y = Math.max(MARGIN, Math.min(top, vh - MARGIN - pop.offsetHeight));
  pop.style.left = `${x + window.scrollX}px`;
  pop.style.top = `${y + window.scrollY}px`;
}
