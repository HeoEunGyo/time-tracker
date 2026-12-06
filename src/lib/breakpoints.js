// 반응형 기준 폭 — 여기 숫자만 바꾸면 화면 전체에 적용됩니다.
// (CSS @media 안에는 CSS 변수를 쓸 수 없어서, 기준을 여기 한 곳에 두고
//  기준 이하일 때 App이 맨 바깥 요소에 class를 붙입니다. CSS는 그 class를 보고 레이아웃을 바꿉니다.)
export const BREAKPOINTS = {
  // 이 폭 이하: 일 화면을 [시간 기록] 위 / [메모] 아래로 쌓음 → class 'is-stacked'
  stacked: 800,
  // 이 폭 이하: 헤더를 두 줄로 나눔 ([이전] 날짜 [다음] / [오늘] … [보기 선택]) → class 'is-header-2rows'
  headerTwoRows: 520,
};
