// 통계 화면 (피그마 111:4190 / 기록 없음 113:14694 / 800px 이하 111:4328)
//   맨 위: 요약 [전체 시간] [기록된 시간] → 가로 구분선 (800px 이하도 그대로 가로)
//   왼쪽: '카테고리 비율' + 도넛 차트 | 세로 구분선 | 오른쪽: '카테고리별 시간' 목록
//   800px 이하(is-stacked)는 도넛 위, 목록 아래로 쌓임 (StatsView.css)
// 계산은 lib/stats.js. 도넛 조각에 마우스를 올리면 툴팁 + 오른쪽 해당 행 강조 (행에 올려도 같은 강조)
import { useMemo, useState } from 'react';
import { computeStats, formatHoursMinutes, groupCssColor, periodTotalMin } from '../lib/stats.js';
import Donut from './Donut.jsx';
import chevronDown from '../assets/icons/chevron-down-sub2.svg';
import chevronUp from '../assets/icons/chevron-up-sub2.svg';
import './StatsView.css';

/** 카테고리를 구분하는 열쇠 (미분류 id는 null이라 문자열로 바꿔 씀) */
const groupKey = (group) => group.id ?? 'uncategorized';

export default function StatsView({ records, categories, period }) {
  const stats = useMemo(() => computeStats(records, categories, period), [records, categories, period]);
  const [expanded, setExpanded] = useState(() => new Set()); // 펼친 카테고리 (기본 모두 접힘)
  const [hovered, setHovered] = useState(null); // 도넛·목록에서 마우스가 올라간 카테고리

  if (stats.totalMin === 0) {
    return (
      <div className="stats-empty">
        <p>이 기간에는 기록이 없어요.</p>
      </div>
    );
  }

  // 막대 길이 기준: 가장 큰 카테고리 (정렬상 미분류가 맨 아래라 최댓값을 따로 구함)
  const maxMinutes = Math.max(...stats.groups.map((g) => g.minutes));

  function toggle(key) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="stats-page">
      {/* 요약: 전체 시간 = 날 수 × 24시간, 기록된 시간 = 카테고리별 시간의 합 (% 기준도 이것) */}
      <dl className="stats-summary">
        <div className="stats-summary-item">
          <dt>전체 시간</dt>
          <dd>{formatHoursMinutes(periodTotalMin(period))}</dd>
        </div>
        <div className="stats-summary-item">
          <dt>기록된 시간</dt>
          <dd>{formatHoursMinutes(stats.totalMin)}</dd>
        </div>
      </dl>

      <div className="stats-summary-divider" aria-hidden="true" />

      <div className="stats">
        <section className="stats-chart">
          <h2 className="stats-heading">카테고리 비율</h2>
          <div className="stats-chart-area">
            <Donut
              groups={stats.groups}
              totalMin={stats.totalMin}
              getKey={groupKey}
              onHover={setHovered}
            />
          </div>
        </section>

        <div className="stats-divider" aria-hidden="true" />

        <section className="stats-list">
          <h2 className="stats-heading stats-list-title">카테고리별 시간</h2>
          {stats.groups.map((group) => {
            const key = groupKey(group);
            const isOpen = expanded.has(key);
            const color = groupCssColor(group.color);
            return (
              <div key={key} className={`stats-category${isOpen ? ' is-open' : ''}`} style={{ '--group-color': color }}>
                <button
                  type="button"
                  className={`stats-row stats-category-row${hovered === key ? ' is-highlighted' : ''}${
                    group.id === null ? ' is-uncategorized' : ''
                  }`}
                  aria-expanded={isOpen}
                  onClick={() => toggle(key)}
                  onMouseEnter={() => setHovered(key)}
                  onMouseLeave={() => setHovered(null)}
                >
                  <span className="stats-dot" aria-hidden="true" />
                  <span className="stats-name" title={group.name}>
                    {group.name}
                  </span>
                  <Bar percent={(group.minutes / maxMinutes) * 100} />
                  <span className="stats-time">{formatHoursMinutes(group.minutes)}</span>
                  <span className="stats-percent">{group.percent}%</span>
                  <img className="stats-chevron" src={isOpen ? chevronUp : chevronDown} width="16" height="16" alt="" />
                </button>

                {isOpen &&
                  group.activities.map((activity) => (
                    <div key={activity.name} className="stats-row stats-activity-row">
                      <span className="stats-name" title={activity.name}>
                        {activity.name}
                      </span>
                      <Bar percent={activity.percent} />
                      <span className="stats-time">{formatHoursMinutes(activity.minutes)}</span>
                      <span className="stats-percent">{activity.percent}%</span>
                      <span className="stats-chevron" aria-hidden="true" />
                    </div>
                  ))}
              </div>
            );
          })}
        </section>
      </div>
    </div>
  );
}

/** 막대: Gray/Light 바탕 + 카테고리 색 채움 (길이 percent%) */
function Bar({ percent }) {
  return (
    <span className="stats-bar" aria-hidden="true">
      <span className="stats-bar-fill" style={{ width: `${percent}%` }} />
    </span>
  );
}
