// 카테고리 순수 함수. 카테고리 = { id, name, color } (color는 'time-01' ~ 'time-16' 색 이름)
// 기록에는 선택값 categoryId만 붙습니다. 없거나, 지워진 카테고리를 가리키면 '미분류'로 봅니다.

/** id로 카테고리 찾기. 없으면 null (categoryId가 없거나 지워진 카테고리) */
export function findCategory(categories, categoryId) {
  if (!categoryId) return null;
  return categories.find((category) => category.id === categoryId) ?? null;
}

/**
 * 블록에 칠할 색 이름.
 * 카테고리가 있으면 카테고리 색, 미분류면 기록에 저장된 원래 색 (기존 기록은 지금 색 그대로)
 */
export function blockColor(record, categories) {
  return findCategory(categories, record.categoryId)?.color ?? record.color;
}

/** 칩을 눌렀을 때 바뀔 categoryId: 이미 선택된 칩을 다시 누르면 선택 해제(미분류 = undefined) */
export function toggleCategoryId(currentId, clickedId) {
  return currentId === clickedId ? undefined : clickedId;
}

/**
 * 화면용 색 입히기: 각 블록의 color를 blockColor 결과로 바꾼 "새 목록". 넣은 목록은 건드리지 않음 (저장값 color 보존)
 * 색이 그대로인 블록은 원래 객체를 그대로 써서 불필요한 다시 그리기를 막음
 */
export function colorizeBlocks(list, categories) {
  return list.map((item) => {
    const color = blockColor(item, categories);
    return color === item.color ? item : { ...item, color };
  });
}

// ---------- 카테고리 편집 (2단계) ----------
// 모두 "새 목록"을 돌려주고, 넣은 목록은 건드리지 않습니다.

/** 새 카테고리 기본 색: 아직 아무 카테고리도 안 쓴 Time 색 중 첫 번째. 16색을 다 쓰면 개수 순서대로 다시 돌아감 */
export function nextCategoryColor(categories, colorNames) {
  const used = new Set(categories.map((category) => category.color));
  return colorNames.find((color) => !used.has(color)) ?? colorNames[categories.length % colorNames.length];
}

/** 카테고리 추가. 이름은 앞뒤 공백을 빼고, 빈 이름이거나 같은 id가 이미 있으면 목록 그대로 */
export function addCategory(categories, { id, name, color }) {
  const trimmed = name.trim();
  if (!trimmed || categories.some((category) => category.id === id)) return categories;
  return [...categories, { id, name: trimmed, color }];
}

/** 이름 바꾸기. 빈 이름이면 목록 그대로 (원래 이름 유지) */
export function renameCategory(categories, id, name) {
  const trimmed = name.trim();
  if (!trimmed) return categories;
  return categories.map((category) => (category.id === id ? { ...category, name: trimmed } : category));
}

/** 색 바꾸기 */
export function recolorCategory(categories, id, color) {
  return categories.map((category) => (category.id === id ? { ...category, color } : category));
}

/** 카테고리 지우기 (목록에서만 뺌. 기록 쪽은 clearCategoryFromBlocks로 따로 비움) */
export function removeCategory(categories, id) {
  return categories.filter((category) => category.id !== id);
}

/** 이 카테고리를 쓰는 블록(기록·계획) 수 */
export function countBlocksInCategory(list, id) {
  return list.filter((item) => item.categoryId === id).length;
}

/** 이 카테고리를 쓰던 블록의 categoryId만 빼서 미분류로. 나머지 값(색·업무·시간)은 그대로, 다른 블록은 원래 객체 그대로 */
export function clearCategoryFromBlocks(list, id) {
  return list.map((item) => {
    if (item.categoryId !== id) return item;
    const { categoryId: _removed, ...rest } = item;
    return rest;
  });
}
