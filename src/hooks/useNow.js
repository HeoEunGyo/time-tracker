// 지금 시각. 분이 바뀔 때만 다시 그립니다. (창을 다시 볼 때도 바로 맞춤)
import { useEffect, useState } from 'react';

const currentMinute = () => Math.floor(Date.now() / 60000);

export default function useNow() {
  const [minute, setMinute] = useState(currentMinute);
  useEffect(() => {
    const tick = () => setMinute(currentMinute());
    const timer = setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  return new Date(minute * 60000);
}
