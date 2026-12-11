// 카테고리 '색상' 팝업 (피그마 112:4245 '카테고리-색상 (색상 버튼 클릭 시)')
// 편집 팝업의 색 점을 누르면 그 점 바로 아래에 뜹니다.
// 색을 누르면 바로 적용하고 이 팝업만 닫힘. 바깥 클릭·Esc도 이 팝업만 닫힘.
// ('사용 중' 표시와 직접 입력은 이번 범위 밖)
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import useLayer, { placeInViewport } from '../hooks/useLayer.js';
import ColorPicker from './ColorPicker.jsx';
import './CategoryEditor.css';

const OFFSET = 8; // 색 점과 팝업 사이

// anchorRect: 누른 색 점의 위치, value: 지금 색, onPick(color), onClose
export default function ColorPopup({ anchorRect, value, onPick, onClose }) {
  const popRef = useRef(null);
  useLayer(popRef, onClose);

  // 점 아래, 첫 번째 색 원의 왼쪽이 점 왼쪽과 맞도록 (팝업 안쪽 여백 20 + 테두리 1만큼 왼쪽으로)
  useLayoutEffect(() => {
    if (popRef.current) placeInViewport(popRef.current, anchorRect.left - 21, anchorRect.bottom + OFFSET);
  }, [anchorRect]);

  return createPortal(
    <div className="color-popup floating-card" ref={popRef} role="dialog" aria-label="색상">
      <p className="color-popup-title">색상</p>
      <ColorPicker value={value} onChange={onPick} />
    </div>,
    document.body
  );
}
