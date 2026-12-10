// 화면 배치 계산 (순수 함수). 화면과 분리되어 있어서 테스트할 수 있습니다.

/**
 * 열 폭: 전체 폭에서 열 사이 간격을 뺀 나머지를 열 수로 똑같이 나눕니다.
 *   (전체 폭 − 간격 × (열 수 − 1)) ÷ 열 수
 * 예) 전체 1372, 7열, 간격 8 → (1372 − 48) ÷ 7 = 189.14…
 * 폭이 0이거나 열 수가 1보다 작으면 0을 돌려줍니다.
 */
export function columnWidth(containerWidth, count, gap) {
  if (!(containerWidth > 0) || !(count >= 1)) return 0;
  return Math.max(0, (containerWidth - gap * (count - 1)) / count);
}

/**
 * CSS 값 '8px' → 숫자 8. 읽을 수 없으면 fallback.
 * tokens.css 변수(예: --col-gap)를 자바스크립트 계산에 쓸 때 사용합니다.
 */
export function parsePx(value, fallback = 0) {
  const n = Number.parseFloat(String(value ?? '').trim());
  return Number.isFinite(n) ? n : fallback;
}

/**
 * 가로 스크롤 위치(px) → 가장 가까운 칸 번호. 스크롤이 멈추면 이 칸의 시작에 스냅됩니다.
 * step = 열 폭 + 간격.  예) step 197, x 300 → 2 (394에 더 가까움)
 */
export function nearestIndex(scrollX, step) {
  return step > 0 ? Math.round(scrollX / step) : 0;
}

/**
 * 가로 스크롤 위치(px) → 화면 왼쪽 끝에 걸친 칸 번호(내림). 간격 위에 멈춰 있으면 그 앞 칸 번호.
 * 예) step 197, x 196 → 0
 */
export function firstIndex(scrollX, step) {
  return step > 0 ? Math.floor(scrollX / step) : 0;
}
