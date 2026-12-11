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
