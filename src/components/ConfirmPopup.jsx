// 작은 확인 창 (카테고리 삭제 확인). 피그마 시안이 없어 다른 팝업과 같은 카드 모양으로 만듦.
// 누른 행 바로 아래에 뜨고, Esc·바깥 클릭 = 취소 (뒤의 편집 팝업은 그대로)
import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import useLayer, { placeInViewport } from '../hooks/useLayer.js';
import './CategoryEditor.css';

const OFFSET = 8;

// anchorRect: 기준 위치(누른 행), message: 안내 글, confirmLabel: 확인 버튼 글자
export default function ConfirmPopup({ anchorRect, message, confirmLabel, onConfirm, onCancel }) {
  const popRef = useRef(null);
  useLayer(popRef, onCancel);

  // 행 아래, 오른쪽 끝을 행 오른쪽 끝에 맞춤
  useLayoutEffect(() => {
    const pop = popRef.current;
    if (pop) placeInViewport(pop, anchorRect.right - pop.offsetWidth, anchorRect.bottom + OFFSET);
  }, [anchorRect]);

  return createPortal(
    <div className="confirm-popup floating-card" ref={popRef} role="alertdialog" aria-label={message}>
      <p className="confirm-popup-message">{message}</p>
      <div className="confirm-popup-actions">
        <button type="button" className="popup-button" onClick={onCancel}>
          취소
        </button>
        <button type="button" className="popup-button is-primary" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </div>,
    document.body
  );
}
