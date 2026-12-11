// 기간 '직접 선택' 달력 (피그마 113:15340, 113:15492 / 스크롤 116:4301, 116:4558)
//  - 위: [2026년 ▾] [12월 ▾] + X (누르는 영역 40×40)
//  - 요일 '월 화 수 목 금 토 일' (스크롤 영역 밖이라 늘 위에 보임)
//  - 날짜: 오늘 기준 24개월 전 ~ 12개월 후 달들이 세로로 이어진 목록 (높이 248 안에서만 스크롤)
//    스크롤하면 [년▾][월▾]이 맨 위에 보이는 달로 바뀌고, [년▾][월▾]을 고르면 그 달로 이동
//  - 첫 클릭 = 시작일, 두 번째 = 종료일 (앞 날짜면 순서 바꿈), 세 번째 = 초기화 후 새 시작일
//  - [완료]: 1개 → 그 하루, 2개 → 시작~종료. X·바깥 클릭·Esc → 고르던 날짜 버리고 닫기
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import useLayer, { placeInViewport } from '../hooks/useLayer.js';
import { WEEKDAY_LABELS, monthList, monthWeeks, nextSelection, dayMark } from '../lib/calendar.js';
import { rangePeriod } from '../lib/period.js';
import xIcon from '../assets/icons/x-20.svg';
import caretIcon from '../assets/icons/caret-12.svg';
import './CategoryEditor.css'; // .floating-card, .popup-button
import './DateRangePicker.css';

const OFFSET = 11; // 보기 선택 버튼과 달력 사이 (드롭다운과 같은 간격)
const monthKey = ({ year, month }) => `${year}-${month}`;

// period: 지금 통계 기간 (열 때 미리 선택), today: 오늘 날짜, anchor: 기준 요소(보기 선택 버튼)
// onSelect(period), onClose()
export default function DateRangePicker({ period, today, anchor, onSelect, onClose }) {
  const popRef = useRef(null);
  const scrollRef = useRef(null);
  const monthRefs = useRef(new Map());
  const [months] = useState(() => monthList(today));
  // 달마다 주 나누기는 한 번만 계산 (날짜를 누를 때마다 37개월을 다시 계산하지 않게)
  const weeksByMonth = useMemo(() => months.map((m) => monthWeeks(m.year, m.month)), [months]);
  // 지금 기간을 "다 고른 상태"로 미리 표시 → 열고 나서 첫 클릭은 언제나 새 시작일 (하루짜리 기간이어도)
  const [selection, setSelection] = useState(() => ({ start: period.start, end: period.end }));
  const startMonth = { year: Number(period.start.slice(0, 4)), month: Number(period.start.slice(5, 7)) };
  const [visible, setVisible] = useState(startMonth); // 맨 위에 보이는 달 → [년▾][월▾]

  useLayer(popRef, onClose);

  // 보기 선택 버튼 아래(오른쪽 끝 맞춤)에 놓기. 창 크기가 바뀌면(헤더 두 줄 등) 다시 놓음
  useLayoutEffect(() => {
    function place() {
      const pop = popRef.current;
      const rect = anchor?.getBoundingClientRect();
      if (pop && rect) placeInViewport(pop, rect.right - pop.offsetWidth, rect.bottom + OFFSET);
    }
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [anchor]);

  // 열릴 때 한 번: 시작일이 있는 달로 스크롤
  useEffect(() => {
    scrollToMonth(startMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** 그 달 제목이 스크롤 영역 맨 위에 오도록. 표시 범위 밖이면 가장 가까운 끝 달로 (위 [년▾][월▾]도 그 달) */
  function scrollToMonth(target) {
    const order = (m) => m.year * 12 + m.month;
    let month = target;
    if (order(target) < order(months[0])) month = months[0];
    else if (order(target) > order(months.at(-1))) month = months.at(-1);
    const el = monthRefs.current.get(monthKey(month));
    if (el && scrollRef.current) scrollRef.current.scrollTop = el.offsetTop;
    setVisible(month);
  }

  /** 스크롤 위치에서 맨 위에 보이는 달 찾기 */
  function handleScroll() {
    const top = scrollRef.current.scrollTop + 1;
    let current = months[0];
    for (const m of months) {
      const el = monthRefs.current.get(monthKey(m));
      if (el && el.offsetTop <= top) current = m;
      else break;
    }
    if (monthKey(current) !== monthKey(visible)) setVisible(current);
  }

  // 드롭다운 목록: 표시 범위 안의 연도들 / 그 연도에서 고를 수 있는 달들
  const years = [...new Set(months.map((m) => m.year))];
  const monthsOfYear = months.filter((m) => m.year === visible.year).map((m) => m.month);

  function chooseYear(year) {
    const inYear = months.filter((m) => m.year === year).map((m) => m.month);
    // 같은 달이 그 연도 범위에 없으면 가장 가까운 끝 달로
    const month = inYear.includes(visible.month)
      ? visible.month
      : visible.month < inYear[0]
        ? inYear[0]
        : inYear.at(-1);
    scrollToMonth({ year, month });
  }

  function done() {
    if (!selection.start) return;
    onSelect(rangePeriod(selection.start, selection.end ?? selection.start));
  }

  return createPortal(
    <div className="date-picker floating-card" ref={popRef} role="dialog" aria-label="기간 직접 선택">
      <div className="date-picker-header">
        <div className="date-picker-selects">
          <label className="date-picker-select">
            <select value={visible.year} onChange={(e) => chooseYear(Number(e.target.value))} aria-label="연도">
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}년
                </option>
              ))}
            </select>
            <img src={caretIcon} width="12" height="12" alt="" />
          </label>
          <label className="date-picker-select">
            <select
              value={visible.month}
              onChange={(e) => scrollToMonth({ year: visible.year, month: Number(e.target.value) })}
              aria-label="월"
            >
              {monthsOfYear.map((m) => (
                <option key={m} value={m}>
                  {m}월
                </option>
              ))}
            </select>
            <img src={caretIcon} width="12" height="12" alt="" />
          </label>
        </div>
        <button type="button" className="date-picker-close" aria-label="닫기" onClick={onClose}>
          <img src={xIcon} width="20" height="20" alt="" />
        </button>
      </div>

      <div className="date-picker-weekdays" aria-hidden="true">
        {WEEKDAY_LABELS.map((w) => (
          <span key={w}>{w}</span>
        ))}
      </div>

      <div className="date-picker-scroll" ref={scrollRef} onScroll={handleScroll}>
        {months.map((m, mi) => (
          <section
            key={monthKey(m)}
            className="date-picker-month"
            ref={(el) => (el ? monthRefs.current.set(monthKey(m), el) : monthRefs.current.delete(monthKey(m)))}
          >
            <h3 className="date-picker-month-title">
              {m.year}년 {m.month}월
            </h3>
            {weeksByMonth[mi].map((week, i) => (
              <div key={i} className="date-picker-week">
                {week.map((date, j) =>
                  date ? (
                    <DayCell
                      key={date}
                      date={date}
                      isToday={date === today}
                      {...dayMark(selection, date)}
                      onClick={() => setSelection((sel) => nextSelection(sel, date))}
                    />
                  ) : (
                    <span key={`blank-${j}`} className="date-picker-day is-blank" />
                  )
                )}
              </div>
            ))}
          </section>
        ))}
      </div>

      <div className="date-picker-footer">
        <button type="button" className="popup-button is-primary" disabled={!selection.start} onClick={done}>
          완료
        </button>
      </div>
    </div>,
    document.body
  );
}

/** 날짜 칸 40×40: 연한 띠(시작일 가운데 ~ 종료일 가운데) + 숫자(시작·종료일은 진한 원) + 오늘 점 */
function DayCell({ date, isToday, mark, bandLeft, bandRight, onClick }) {
  return (
    <button
      type="button"
      className={`date-picker-day${mark === 'edge' ? ' is-edge' : ''}`}
      aria-pressed={mark !== null}
      aria-label={date}
      onClick={onClick}
    >
      {(bandLeft || bandRight) && (
        <span className="date-picker-band" style={{ left: bandLeft ? 0 : '50%', right: bandRight ? 0 : '50%' }} />
      )}
      <span className="date-picker-num">{Number(date.slice(8))}</span>
      {isToday && <span className="date-picker-today" aria-hidden="true" />}
    </button>
  );
}
