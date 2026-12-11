// 색상 16개 (8개씩 2줄). 선택된 색은 흰 링 + 같은 색 바깥 연한 링. 카테고리 색상 팝업에서 사용
import { COLOR_NAMES } from '../lib/colors.js';
import './ColorPicker.css';

export const COLORS = COLOR_NAMES;

export default function ColorPicker({ value, onChange }) {
  return (
    <div className="color-picker">
      {COLORS.map((color) => (
        <button
          key={color}
          type="button"
          className={`color-swatch${color === value ? ' is-selected' : ''}`}
          style={{ '--swatch': `var(--${color})` }}
          aria-label={color}
          aria-pressed={color === value}
          onClick={() => onChange?.(color)}
        />
      ))}
    </div>
  );
}
