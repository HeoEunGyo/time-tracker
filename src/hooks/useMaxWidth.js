// 화면(브라우저 창) 폭이 maxWidth px 이하인지 알려 줍니다. 창 크기가 바뀌면 자동으로 다시 그립니다.
import { useSyncExternalStore } from 'react';

export default function useMaxWidth(maxWidth) {
  const query = `(max-width: ${maxWidth}px)`;
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches
  );
}
