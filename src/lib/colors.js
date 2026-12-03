// 기록 색상 이름 정리. 기록에는 항상 색 "이름"(time-01~16)으로 저장합니다.
// 실제 색 값은 src/styles/tokens.css 의 --time-01 ~ --time-16 에 있고, 화면은 var(--time-xx)로 가져다 씁니다.
// → 색 값을 바꿔도 이름으로 저장된 기록은 자동으로 새 색이 됩니다.

export const COLOR_NAMES = Array.from({ length: 16 }, (_, i) => `time-${String(i + 1).padStart(2, '0')}`);
export const DEFAULT_COLOR = 'time-06';

// 혹시 hex 값으로 저장된 기록을 같은 번호의 이름으로 바꾸기 위한 표. 지금까지 쓴 색 값을 모두 남겨 둡니다.
const PALETTES = [
  // 1차 (처음 값)
  [
    '#ff5252', '#ff4081', '#e040fb', '#7c4dff', '#536dfe', '#448aff', '#40c4ff', '#18ffff',
    '#64ffda', '#69f0ae', '#b2ff59', '#eeff41', '#ffff00', '#ffd740', '#ffab40', '#ff6e40',
  ],
  // 2차 (2026-12-03 디자인 시스템 변경)
  [
    '#e5484d', '#d6407a', '#b845d1', '#7a4fe0', '#4f5fd9', '#3b7be0', '#2f8fd0', '#17a2b2',
    '#1fa187', '#2e9e5b', '#5e9e2a', '#8a9a12', '#b88f00', '#cc7a00', '#de6b22', '#cf4f2a',
  ],
  // 3차 = 지금 값 (time-09~16만 변경) — tokens.css 와 같아야 함
  [
    '#e5484d', '#d6407a', '#b845d1', '#7a4fe0', '#4f5fd9', '#3b7be0', '#2f8fd0', '#17a2b2',
    '#00bfa5', '#00c853', '#63d818', '#a5df00', '#fbc900', '#ffab00', '#ff6d00', '#dd2c00',
  ],
];

/**
 * 저장된 색 값을 이름으로 맞춥니다.
 * "time-03" → "time-03" (그대로), "#FF5252"(1차 1번) → "time-01", "#DD2C00"(지금 16번) → "time-16",
 * 알 수 없는 값 → 기본 색 "time-06" (화면에 색이 안 보이는 것을 막기 위해)
 */
export function normalizeColor(value) {
  if (COLOR_NAMES.includes(value)) return value;
  const hex = String(value ?? '').trim().toLowerCase();
  for (const palette of PALETTES) {
    const index = palette.indexOf(hex);
    if (index >= 0) return COLOR_NAMES[index];
  }
  return DEFAULT_COLOR;
}
