// 시간 행 컴포넌트 (피그마 '00시': Type=시간+기록 / Type=기록)
// 한 행(높이 32) = 시간 라벨(28px) + 10분 칸 6개. 그 위에 그 시간대 기록 조각을 겹쳐 그립니다.
// 기록의 첫 조각 왼쪽 끝 / 마지막 조각 오른쪽 끝에는 시간을 끌어서 고치는 핸들(폭 8px)이 있습니다.
// 핸들 드래그 자체는 TimeGrid가 처리합니다 (data-handle 로 찾음).
//
// 블록 모양(둥근 모서리, 들임, 줄 사이 연결, 안쪽 꺾임 채움)은 piece.shape(lib/time.js의 blockShape 결과)를
// class 이름으로 바꿔 붙이기만 하고, 실제 값·규칙은 모두 TimeRow.css에 있습니다.
import { UNCATEGORIZED_COLOR } from '../lib/categories.js';
import './TimeRow.css';

const pct = (min) => `${(min / 60) * 100}%`;

/** shape → 들임 class 이름. 예) 'block-inset-l block-inset-r' */
function insetClass(shape) {
  if (!shape) return '';
  return [shape.insetLeft && 'block-inset-l', shape.insetRight && 'block-inset-r'].filter(Boolean).join(' ');
}

/** shape → 들임 + 둥근 모서리 class 이름. 예) 'block-inset-r block-round-bl block-round-br' */
function shapeClass(shape) {
  if (!shape) return '';
  const corners = ['tl', 'tr', 'bl', 'br'].filter((c) => shape.round?.[c]).map((c) => `block-round-${c}`);
  return [insetClass(shape), ...corners].filter(Boolean).join(' ');
}

export default function TimeRow({ hour, showLabel = true, pieces = [], onSelect, nowMin = null }) {
  return (
    <div className="time-row">
      {showLabel && <span className="time-row-label">{String(hour).padStart(2, '0')}</span>}

      <div className="time-row-cells">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="time-row-cell" />
        ))}

        {pieces.map((piece) => {
          const select = (e) => {
            e.stopPropagation(); // 빈 칸 클릭(선택 해제)으로 번지지 않게
            onSelect?.(piece.recordId);
          };
          const selected = `${piece.selected ? ' is-selected' : ''}${piece.moving ? ' is-moving' : ''}`;
          const link = piece.shape?.link;
          return [
            <div
              key={piece.recordId}
              className={`record-block${selected} ${shapeClass(piece.shape)}`}
              data-record-id={piece.recordId}
              onClick={select}
              style={{ '--from': pct(piece.from), '--len': pct(piece.to - piece.from), background: `var(--${piece.color})` }}
            >
              {piece.startHandle && <span className="record-handle record-handle--start" data-handle="start" />}
              {piece.endHandle && <span className="record-handle record-handle--end" data-handle="end" />}
            </div>,
            // 위 행 조각과 이어지는 부분: 두 행 사이 틈을 메워 한 덩어리로 보이게 함
            link && (
              <div
                key={`${piece.recordId}-link`}
                className={`record-link${selected} ${insetClass(link)}`}
                data-record-id={piece.recordId}
                onClick={select}
                style={{ '--from': pct(link.from), '--len': pct(link.to - link.from), background: `var(--${piece.color})` }}
              />
            ),
            // 안쪽으로 꺾이는 모서리: 작은 조각을 칠하고 둥글게 오려서 오목한 곡선을 만듦 (클릭은 통과)
            ...(piece.shape?.fillets ?? []).map((f) => (
              <div
                key={`${piece.recordId}-fillet-${f.side}-${f.at}`}
                className={`record-fillet record-fillet--${f.side} record-fillet--${f.at}${selected}`}
                style={{ '--x': pct(f.x), background: `var(--${piece.color})` }}
              />
            )),
          ];
        })}

        {/* 지금 시각 선 (오늘 칸에만) */}
        {nowMin !== null && <span className="time-now" style={{ left: pct(nowMin) }} />}

        {/* 업무 이름은 막대와 따로 그려서 투명도가 적용되지 않게 함 (피그마와 동일) */}
        {pieces
          .filter((piece) => piece.isFirst)
          .map((piece) => (
            <span
              key={`${piece.recordId}-name`}
              className={`record-name${piece.color === UNCATEGORIZED_COLOR ? ' is-uncategorized' : ''} ${insetClass(piece.shape)}`}
              // 위치·폭은 블록과 같은 값(--from, --len)으로 TimeRow.css에서 계산. 이름이 길면 이 폭 안에서 말줄임
              style={{ '--from': pct(piece.from), '--len': pct(piece.to - piece.from) }}
            >
              {piece.title}
            </span>
          ))}
      </div>
    </div>
  );
}
