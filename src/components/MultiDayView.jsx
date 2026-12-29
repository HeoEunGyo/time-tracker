// 여러 날 화면 (주 = 7일, 일수 = 2~6일)
//
// [구조]  [시간 라벨 00~23 (고정)] [가로 스크롤 영역: 날짜 열 … ]
//         날짜 열 = 날짜 헤더 + 시간 격자 + 날짜별 메모  → 메모도 열과 같이 스크롤
//         열 사이는 --col-gap(8px) 간격으로 구분 (3차 디자인, 세로선 없음)
//
// [무한 스크롤 + 가상화]
//  - 가로로 아주 긴 트랙(TOTAL일)을 두고, 가운데(CENTER)를 anchor 날짜로 정합니다. i번째 칸 = anchor + (i - CENTER)일
//  - 실제로 그리는 건 화면에 보이는 열과 양옆 몇 개뿐. 나머지는 빈 공간
//  - 스크롤이 트랙 끝 가까이 가면, 멈췄을 때 anchor를 지금 날짜로 옮기고 위치를 가운데로 되돌립니다(눈에는 안 보임)
//  - 스냅은 CSS scroll-snap: 멈추면 가장 가까운 열의 시작에 맞춰 붙음
import { memo, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import TimeGrid from './TimeGrid.jsx';
import DayMemo from './DayMemo.jsx';
import { addDays, daysBetween, formatMonthDay, weekdayLabel, todayStr } from '../lib/date.js';
import { splitByDay } from '../lib/time.js';
import { columnWidth, parsePx, nearestIndex, firstIndex } from '../lib/layout.js';
import './MultiDayView.css';

const TOTAL = 20000; // 트랙 전체 일수 (약 55년)
const CENTER = TOTAL / 2;
const EDGE = 2000; // 끝에서 이만큼 남으면 가운데로 되돌림
const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));

export default function MultiDayView({
  ref,
  days,
  date,
  records,
  dayMemos,
  selectedId,
  onDateChange,
  onSelect,
  onCreate,
  onResizeMove,
  onResizeEnd,
  onMove,
  onMoveEnd,
  onDayMemoChange,
  onHorizontalScroll,
}) {
  const scrollerRef = useRef(null);
  const [anchor, setAnchor] = useState(date); // CENTER 칸의 날짜
  const [width, setWidth] = useState(0); // 스크롤 영역 너비
  const [gap, setGap] = useState(0); // 열 사이 간격 (tokens.css --col-gap 에서 읽음)
  const [first, setFirst] = useState(CENTER); // 화면 맨 앞 칸 번호
  const currentDate = useRef(date); // 지금 맨 앞 날짜 (스크롤이 알려준 값)
  const idleTimer = useRef(null);
  const programmatic = useRef(false); // ◀ ▶ / 오늘 버튼으로 움직이는 중인지

  // 열 폭 = (스크롤 영역 너비 − 간격 × (N − 1)) ÷ N  (스크롤 영역 = 전체 폭 − 시간 라벨 폭)
  // 한 칸 이동 거리(step) = 열 폭 + 간격 → 열 위치·스크롤 위치·스냅이 모두 이 값을 기준으로 함
  const colWidth = columnWidth(width, days, gap);
  const step = colWidth ? colWidth + gap : 0;

  const indexOf = (d) => CENTER + daysBetween(anchor, d);
  const dateAt = (i) => addDays(anchor, i - CENTER);

  // 창 크기가 바뀌면 너비 다시 재기
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    const measure = () => {
      // clientWidth는 정수로 반올림되므로, 화면 확대(125% 등)에서도 7칸이 딱 맞게 소수점까지 잼
      setWidth(el.getBoundingClientRect().width);
      setGap(parsePx(getComputedStyle(el).getPropertyValue('--col-gap')));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, []);

  // 처음, 창 크기 변경, anchor 이동 때: 지금 날짜가 맨 앞에 오도록 위치 맞추기
  useLayoutEffect(() => {
    if (!step) return;
    const index = CENTER + daysBetween(anchor, currentDate.current);
    scrollerRef.current.scrollLeft = index * step;
    setFirst(index);
  }, [step, anchor]);

  // 바깥(App)에서 ◀ ▶ / 오늘 로 이동할 때 부르는 함수
  useImperativeHandle(ref, () => ({
    scrollToDate(target) {
      const el = scrollerRef.current;
      const index = indexOf(target);
      if (index < EDGE || index > TOTAL - EDGE) {
        // 트랙 끝을 넘어가는 먼 거리 → 바로 이동
        currentDate.current = target;
        setAnchor(target);
        onDateChange(target);
        return;
      }
      const now = nearestIndex(el.scrollLeft, step);
      if (index === now) return;
      // 한 화면보다 멀면 한 화면 앞까지 바로 옮긴 뒤 마지막 한 화면만 부드럽게 (1년 전으로 가도 금방 도착)
      if (Math.abs(index - now) > days) el.scrollLeft = (index - Math.sign(index - now) * days) * step;
      // 부드럽게 가는 동안 스냅을 잠깐 끔: 스크롤 중 열이 새로 그려지면 브라우저가 스냅을 다시 맞추며 멈춰 버리기 때문
      el.style.scrollSnapType = 'none';
      programmatic.current = true;
      el.scrollTo({ left: index * step, behavior: 'smooth' });
    },
  }));

  function handleScroll() {
    const x = scrollerRef.current.scrollLeft;
    setFirst(firstIndex(x, step)); // 같은 값이면 React가 다시 그리지 않음
    const nearest = nearestIndex(x, step);
    const nearestDate = dateAt(nearest);
    if (nearestDate !== currentDate.current) {
      currentDate.current = nearestDate;
      onDateChange(nearestDate); // 상단 날짜 범위 갱신
    }
    onHorizontalScroll?.();

    // 스크롤이 멈추면(150ms 동안 이벤트 없음) 끝에 가까운지 확인
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      if (programmatic.current) {
        programmatic.current = false;
        scrollerRef.current.style.scrollSnapType = ''; // 버튼 이동이 끝났으니 스냅 다시 켬
      }
      if (nearest < EDGE || nearest > TOTAL - EDGE) setAnchor(nearestDate);
    }, 150);
  }

  // 날짜별 기록 조각 / 메모 미리 묶어 두기 (스크롤할 때마다 다시 계산하지 않도록)
  const piecesByDate = useMemo(() => {
    const map = new Map();
    for (const record of records) {
      for (const piece of splitByDay(record)) {
        if (!map.has(piece.date)) map.set(piece.date, []);
        map.get(piece.date).push(piece);
      }
    }
    return map;
  }, [records]);

  const memoByDate = useMemo(() => new Map(dayMemos.map((m) => [m.date, m])), [dayMemos]);

  // 콜백은 ref에 담아 두고 열에는 바뀌지 않는 함수만 넘김 → 열이 쓸데없이 다시 그려지지 않음
  const handlers = useRef();
  handlers.current = { onSelect, onCreate, onResizeMove, onResizeEnd, onMove, onMoveEnd, onDayMemoChange };
  const stable = useMemo(
    () => ({
      select: (id, d) => handlers.current.onSelect(id, d),
      create: (d, s, e) => handlers.current.onCreate(d, s, e),
      resizeMove: (id, d, edge, minute) => handlers.current.onResizeMove(id, d, edge, minute),
      resizeEnd: (commit) => handlers.current.onResizeEnd(commit),
      move: (id, delta, dayShift) => handlers.current.onMove(id, delta, dayShift),
      moveEnd: (commit) => handlers.current.onMoveEnd(commit),
      memoChange: (d, text, doc) => handlers.current.onDayMemoChange(d, text, doc),
    }),
    []
  );

  // 그릴 열: 화면에 보이는 N개 + 양옆 N개씩
  const columns = [];
  if (step) {
    const from = Math.max(0, first - days);
    const to = Math.min(TOTAL - 1, first + days * 2);
    const today = todayStr();
    for (let i = from; i <= to; i++) {
      const d = dateAt(i);
      columns.push(
        <DayColumn
          key={d}
          date={d}
          left={i * step}
          width={colWidth}
          isToday={d === today}
          pieces={piecesByDate.get(d) ?? EMPTY}
          selectedId={selectedId}
          memo={memoByDate.get(d)}
          actions={stable}
        />
      );
    }
  }

  return (
    <div className="multi-day">
      <div className="multi-day-labels" aria-hidden>
        {HOURS.map((h) => (
          <span key={h} className="time-row-label">
            {h}
          </span>
        ))}
      </div>
      <div className="multi-day-scroller" ref={scrollerRef} onScroll={handleScroll}>
        <div className="multi-day-track" style={{ width: step ? TOTAL * step : 0 }}>
          {columns}
        </div>
      </div>
    </div>
  );
}

const EMPTY = [];

// 날짜 열 하나: 날짜 헤더 + 시간 격자(일 화면과 같은 TimeGrid) + 날짜별 메모
const DayColumn = memo(function DayColumn({ date, left, width, isToday, pieces, selectedId, memo, actions }) {
  const sorted = useMemo(() => [...pieces].sort((a, b) => a.startMin - b.startMin), [pieces]);

  return (
    <div className="multi-day-col" data-col-date={date} style={{ left, width }}>
      {/* '12.02 수' — 오늘이면 날짜에 파란 칩 */}
      <div className={`multi-day-date${isToday ? ' is-today' : ''}`}>
        <span className="multi-day-date-num">{formatMonthDay(date)}</span>
        <span className="multi-day-date-day">{weekdayLabel(date)}</span>
      </div>
      <TimeGrid
        date={date}
        records={sorted}
        selectedId={selectedId}
        showLabel={false}
        onSelect={(id) => actions.select(id, date)}
        onCreate={(s, e) => actions.create(date, s, e)}
        onResizeMove={(id, edge, minute) => actions.resizeMove(id, date, edge, minute)}
        onResizeEnd={actions.resizeEnd}
        onMove={actions.move}
        onMoveEnd={actions.moveEnd}
      />
      <section className="multi-day-memo">
        <DayMemo
          compact
          value={memo?.text ?? ''}
          doc={memo?.doc}
          onChange={(text, doc) => actions.memoChange(date, text, doc)}
        />
      </section>
    </div>
  );
});
