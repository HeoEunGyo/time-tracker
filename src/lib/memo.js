// 메모 서식(굵게·크기·색·체크리스트) 데이터.
// 저장할 때 글자만 담은 값(memo / text)은 지금처럼 두고, 서식은 따로(memoDoc / doc) 함께 저장합니다.
// → 예전에 쓴 메모는 그대로 읽히고, 이전 버전으로 되돌려도 글자는 남습니다.

/** 일반 글 → 편집기 문서 (줄마다 문단 하나) */
export function textToDoc(text = '') {
  return {
    type: 'doc',
    content: text.split('\n').map((line) =>
      line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' }
    ),
  };
}

const inline = (node) =>
  node.type === 'text' ? node.text : node.type === 'hardBreak' ? '\n' : (node.content ?? []).map(inline).join('');

/** 편집기 문서 → 일반 글. 체크리스트는 ☐ / ☑ 로 표시 */
export function docToText(doc) {
  const lines = [];
  const walk = (node, depth) => {
    if (node.type === 'paragraph') lines.push(inline(node));
    else if (node.type === 'taskItem') {
      const [first, ...rest] = node.content ?? [];
      const mark = node.attrs?.checked ? '☑' : '☐';
      lines.push(`${'  '.repeat(depth)}${mark} ${first ? inline(first) : ''}`);
      rest.forEach((child) => walk(child, depth + 1));
    } else (node.content ?? []).forEach((child) => walk(child, depth));
  };
  if (doc) walk(doc, 0);
  return lines.join('\n');
}

export function hasChecklist(doc) {
  return !!doc && (doc.type === 'taskList' || (doc.content ?? []).some(hasChecklist));
}

/** 처음 보여 줄 문서. 서식 정보가 글과 다르면(예전 버전에서 글만 고친 경우) 글을 따릅니다. */
export function initialDoc(text = '', doc) {
  return doc && docToText(doc) === text ? doc : textToDoc(text);
}
