// 기록 상세의 '카테고리' 칩 목록 (피그마 105:10130 '카테고리')
// 칩 = 색 점 + 이름. 한 기록에 1개만 선택, 선택된 칩을 다시 누르면 해제(미분류).
// 칩이 많으면 다음 줄로 넘어가고, '+ 편집' 칩은 항상 맨 끝.
import { toggleCategoryId } from '../lib/categories.js';
import './CategoryChips.css';

// value: 지금 기록의 categoryId (없으면 undefined)
// onChange(categoryId | undefined), onEdit: '+ 편집' 눌렀을 때
export default function CategoryChips({ categories, value, onChange, onEdit }) {
  return (
    <div className="category-chips">
      {categories.map((category) => {
        const selected = category.id === value;
        return (
          <button
            key={category.id}
            type="button"
            className={`category-chip${selected ? ' is-selected' : ''}`}
            style={{ '--chip-color': `var(--${category.color})` }}
            aria-pressed={selected}
            title={category.name}
            onClick={() => onChange(toggleCategoryId(value, category.id))}
          >
            <span className="category-chip-dot" aria-hidden="true" />
            <span className="category-chip-name">{category.name}</span>
          </button>
        );
      })}
      {/* data-layer-opener: 편집 팝업이 열린 채 다시 눌러도 닫혔다 열리며 깜빡이지 않게 */}
      <button type="button" className="category-chip" onClick={onEdit} data-layer-opener>
        + 편집
      </button>
    </div>
  );
}
