// '카테고리 편집' 팝업 (피그마 105:10164 '카테고리 상세 (+편집 클릭 시)')
// 기록 상세 팝오버의 '+ 편집' 칩을 누르면 팝오버 오른쪽에 뜹니다 (자리가 없으면 왼쪽).
//  - 행: 색 점(누르면 색상 팝업) / 이름(눌러서 바로 수정) / 휴지통(누르면 삭제 확인)
//  - 행 왼쪽 손잡이: 잡고 위아래로 끌면 순서 바꾸기. 놓으면 저장, Esc면 취소
//  - 마지막 행 '내용 입력': Enter → 새 카테고리 추가, 입력칸은 비워진 채 맨 아래 유지
//  - 닫기: [완료] 버튼, 바깥 클릭, Esc (모두 같음). 닫힐 때 수정 중인 이름·입력 중인 새 이름도 저장
// 수정·추가·삭제는 할 때마다 바로 App의 카테고리 목록에 반영 → 바로 저장됩니다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useLayer, { placeInViewport, MARGIN } from '../hooks/useLayer.js';
import { nextCategoryColor } from '../lib/categories.js';
import { COLOR_NAMES } from '../lib/colors.js';
import ColorPopup from './ColorPopup.jsx';
import ConfirmPopup from './ConfirmPopup.jsx';
import trashIcon from '../assets/icons/trash-20.svg';
import './CategoryEditor.css';

const GAP = 20; // 기록 상세 팝오버와 편집 팝업 사이 (피그마 두 프레임 사이 간격)
const NEW_ROW = 'new'; // 색상 팝업을 '내용 입력' 행에서 열었을 때의 표시

// categories: 카테고리 목록
// onAdd(name, color), onRename(id, name), onRecolor(id, color), onDelete(id), onMove(id, toIndex)
// countRecords(id): 그 카테고리를 쓰는 기록 수 (휴지통을 누른 순간 셈)
// onClose: 팝업 닫기
export default function CategoryEditor({ categories, onAdd, onRename, onRecolor, onDelete, onMove, countRecords, onClose }) {
  const popRef = useRef(null);
  const [editing, setEditing] = useState(null); // 이름 수정 중 { id, text, original }
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(null); // '내용 입력' 행에서 고른 색. null이면 기본 색
  const [colorFor, setColorFor] = useState(null); // 색상 팝업 { id | NEW_ROW, rect: 누른 점 위치 }
  const [confirm, setConfirm] = useState(null); // 삭제 확인 { id, count, rect: 누른 행 위치 }
  const listRef = useRef(null);
  // 순서 바꾸는 중 { id, from, to, startY, dy, height }. 놓기 전까지는 행을 옮겨 보여 주기만 함
  const [drag, setDrag] = useState(null);

  const defaultColor = newColor ?? nextCategoryColor(categories, COLOR_NAMES);

  // 닫힐 때(어떤 방법이든) 아직 저장 안 된 이름 수정·새 이름을 저장하기 위해 최신 값을 ref에 보관
  const pending = useRef({});
  pending.current = { editing, newName, defaultColor, onRename, onAdd };

  /** 이름 수정 확정: 빈 이름이면 저장하지 않음(원래 이름으로 돌아감). 두 번 불려도 한 번만 저장 */
  function commitEditing() {
    const { editing: current, onRename: rename } = pending.current;
    if (!current) return;
    pending.current.editing = null;
    setEditing(null);
    // 빈 이름이거나 원래 이름 그대로면 저장하지 않음
    if (current.text.trim() && current.text.trim() !== current.original) rename(current.id, current.text);
  }

  /** '내용 입력' 확정: 빈 이름이면 추가 안 함 */
  function commitNew() {
    const { newName: name, defaultColor: color, onAdd: add } = pending.current;
    if (!name.trim()) return;
    pending.current.newName = '';
    setNewName('');
    setNewColor(null);
    add(name, color);
  }

  // 팝업이 사라질 때 남은 수정 내용 저장 (X·바깥 클릭·Esc, 기록 팝오버가 닫히는 경우 모두)
  useEffect(
    () => () => {
      commitEditing();
      commitNew();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useLayer(popRef, onClose);

  // 기록 상세 팝오버 오른쪽(GAP)에 위쪽을 맞춰 놓기. 오른쪽이 모자라면 왼쪽
  useLayoutEffect(() => {
    function place() {
      const pop = popRef.current;
      const anchor = document.querySelector('.record-popover')?.getBoundingClientRect();
      if (!pop || !anchor) return;
      const vw = document.documentElement.clientWidth;
      let left = anchor.right + GAP;
      if (left + pop.offsetWidth > vw - MARGIN) left = anchor.left - GAP - pop.offsetWidth;
      placeInViewport(pop, left, anchor.top);
    }
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  });

  // ---------- 순서 바꾸기 ----------
  /** 목록 맨 위에서 잰 마우스 높이 (끄는 동안 화면이 스크롤돼도 어긋나지 않게) */
  const yInList = (e) => e.clientY - listRef.current.getBoundingClientRect().top;

  function startDrag(e, id, from) {
    if (e.button !== 0 || drag) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const height = e.currentTarget.closest('.category-editor-row').offsetHeight;
    setDrag({ id, from, to: from, startY: yInList(e), dy: 0, height });
  }

  function moveDrag(e) {
    if (!drag) return;
    // 첫 행 ~ 마지막 카테고리 행 사이에서만 움직임 ('내용 입력' 행 아래로는 못 감)
    const min = -drag.from * drag.height;
    const max = (categories.length - 1 - drag.from) * drag.height;
    const dy = Math.min(Math.max(yInList(e) - drag.startY, min), max);
    setDrag({ ...drag, dy, to: drag.from + Math.round(dy / drag.height) });
  }

  function endDrag() {
    if (!drag) return;
    setDrag(null);
    if (drag.to !== drag.from) onMove(drag.id, drag.to);
  }

  // 끄는 중 Esc → 순서 바꾸기만 취소 (팝업의 Esc 닫기보다 먼저 받아서 여기서 끝냄)
  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return undefined;
    function handleKeyDown(e) {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setDrag(null);
    }
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [dragging]);

  /** 끄는 동안 행이 보일 위치: 잡은 행은 마우스를 따라가고, 지나친 행은 한 칸씩 비켜 줌 */
  function rowStyle(id, index) {
    if (!drag) return undefined;
    if (id === drag.id) return { transform: `translateY(${drag.dy}px)` };
    let shift = 0;
    if (index > drag.from && index <= drag.to) shift = -drag.height;
    if (index < drag.from && index >= drag.to) shift = drag.height;
    return { transform: `translateY(${shift}px)` };
  }

  function openColor(id, e) {
    setColorFor({ id, rect: e.currentTarget.getBoundingClientRect() });
  }

  function pickColor(color) {
    if (colorFor.id === NEW_ROW) setNewColor(color);
    else onRecolor(colorFor.id, color);
    setColorFor(null);
  }

  function askDelete(id, e) {
    const rect = e.currentTarget.closest('.category-editor-row').getBoundingClientRect();
    setConfirm({ id, count: countRecords(id), rect });
  }

  const colorValue = colorFor?.id === NEW_ROW ? defaultColor : categories.find((c) => c.id === colorFor?.id)?.color;

  return createPortal(
    <>
      <div className="category-editor floating-card" ref={popRef} role="dialog" aria-label="카테고리 편집">
        <h3 className="category-editor-title">카테고리 편집</h3>

        <ul className={`category-editor-list${drag ? ' is-sorting' : ''}`} ref={listRef}>
          {categories.map((category, index) => (
            <li
              key={category.id}
              className={`category-editor-row${drag?.id === category.id ? ' is-dragging' : ''}`}
              style={rowStyle(category.id, index)}
            >
              <span
                className="category-editor-handle"
                title="끌어서 순서 바꾸기"
                onPointerDown={(e) => startDrag(e, category.id, index)}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={() => setDrag(null)}
              />
              <button
                type="button"
                className="category-editor-dot"
                style={{ '--dot-color': `var(--${category.color})` }}
                aria-label={`${category.name} 색상 바꾸기`}
                onClick={(e) => openColor(category.id, e)}
              />
              <input
                className="category-editor-name"
                value={editing?.id === category.id ? editing.text : category.name}
                aria-label="카테고리 이름"
                onFocus={() => setEditing({ id: category.id, text: category.name, original: category.name })}
                onChange={(e) => setEditing({ id: category.id, text: e.target.value, original: category.name })}
                onBlur={commitEditing}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
                }}
              />
              <button
                type="button"
                className="category-editor-trash"
                aria-label={`${category.name} 삭제`}
                onClick={(e) => askDelete(category.id, e)}
              >
                <img src={trashIcon} alt="" width="20" height="20" />
              </button>
            </li>
          ))}

          {/* 새 카테고리 입력 행 (항상 맨 아래) */}
          <li className="category-editor-row">
            <button
              type="button"
              className="category-editor-dot"
              style={{ '--dot-color': `var(--${defaultColor})` }}
              aria-label="새 카테고리 색상 고르기"
              onClick={(e) => openColor(NEW_ROW, e)}
            />
            <input
              className="category-editor-name"
              value={newName}
              placeholder="내용 입력"
              aria-label="새 카테고리 이름"
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                // 한글 조합 중 Enter는 무시 (마지막 글자가 두 번 들어가는 것 방지)
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) commitNew();
              }}
            />
          </li>
        </ul>

        <div className="category-editor-actions">
          <button type="button" className="popup-button is-primary" onClick={onClose}>
            완료
          </button>
        </div>
      </div>

      {colorFor && (
        <ColorPopup anchorRect={colorFor.rect} value={colorValue} onPick={pickColor} onClose={() => setColorFor(null)} />
      )}

      {confirm && (
        <ConfirmPopup
          anchorRect={confirm.rect}
          message={
            confirm.count > 0 ? `이 카테고리의 기록 ${confirm.count}개는 미분류로 이동해요.` : '카테고리를 삭제할까요?'
          }
          confirmLabel="삭제"
          onConfirm={() => {
            onDelete(confirm.id);
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </>,
    document.body
  );
}
