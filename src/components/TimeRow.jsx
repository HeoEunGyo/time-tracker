// 시간 행 컴포넌트 (피그마 '00시': Type=시간+기록 / Type=기록)
// 한 행 = 시간 라벨(28px) + 10분 칸 6개(각 44×28). 그 위에 그 시간대 기록 조각을 겹쳐 그립니다.
import './TimeRow.css';

export default function TimeRow({ hour, showLabel = true, pieces = [], onSelect }) {
  return (
    <div className="time-row">
      {showLabel && <span className="time-row-label">{String(hour).padStart(2, '0')}</span>}

      <div className="time-row-cells">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="time-row-cell" />
        ))}

        {pieces.map((piece) => (
          <div
            key={piece.recordId}
            className={`record-block${piece.selected ? ' is-selected' : ''}`}
            data-record-id={piece.recordId}
            onClick={(e) => {
              e.stopPropagation(); // 빈 칸 클릭(선택 해제)으로 번지지 않게
              onSelect?.(piece.recordId);
            }}
            style={{
              left: `${(piece.from / 60) * 100}%`,
              width: `${((piece.to - piece.from) / 60) * 100}%`,
              background: `var(--${piece.color})`,
            }}
          />
        ))}

        {/* 업무 이름은 막대와 따로 그려서 투명도가 적용되지 않게 함 (피그마와 동일) */}
        {pieces
          .filter((piece) => piece.isFirst)
          .map((piece) => (
            <span
              key={`${piece.recordId}-name`}
              className="record-name"
              style={{
                // 왼쪽 여백(--name-inset)은 화면마다 다름: 일 8px, 주·일수 6px
                left: `calc(${(piece.from / 60) * 100}% + var(--name-inset))`,
                // 첫 조각 폭 — 주·일수 화면에서 이름이 길면 이 폭 안에서 말줄임
                '--piece-w': `${((piece.to - piece.from) / 60) * 100}%`,
              }}
            >
              {piece.title}
            </span>
          ))}
      </div>
    </div>
  );
}
