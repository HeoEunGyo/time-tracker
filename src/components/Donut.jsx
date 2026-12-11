// 통계 도넛 차트 (피그마 113:14867 '도넛')
//  - 지름 260, 구멍 지름 156(60%), 가운데 글자 없음
//  - 12시 방향부터 시계 방향, 목록과 같은 순서
//  - 조각마다 안쪽 흰 테두리 2px (피그마: 흰 선 4px을 조각 안쪽만 보이게 자름) → 조각 사이 흰 틈
//  - 조각에 마우스를 올리면 툴팁(이름 · 시간 · %) + 목록의 해당 행 강조
import { useState } from 'react';
import { donutAngles, formatHoursMinutes, groupCssColor } from '../lib/stats.js';
import './Donut.css';

const SIZE = 260;
const C = SIZE / 2; // 가운데
const OUTER = 130; // 바깥 반지름
const INNER = 78; // 안쪽 반지름 (지름 156 = 60%)
const STROKE = 4; // 흰 선 4px → 잘라 내면 조각 안쪽 2px만 보임

/** 12시 = 0도, 시계 방향 각도의 점 */
function point(r, angle) {
  const rad = (angle * Math.PI) / 180;
  return [C + r * Math.sin(rad), C - r * Math.cos(rad)];
}

/** 도넛 조각(바깥 호 → 안쪽 호) 모양 */
function slicePath(startAngle, endAngle) {
  // 360도 한 조각(카테고리 1개)은 바깥 원 + 안쪽 원 고리 (조각 사이 직선이 없어 흰 줄도 안 생김)
  // 고리는 fillRule/clipRule 'evenodd'로 가운데를 비움
  if (endAngle - startAngle >= 359.999) {
    const circle = (r) => `M ${C - r} ${C} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
    return `${circle(OUTER)} ${circle(INNER)}`;
  }
  const large = endAngle - startAngle > 180 ? 1 : 0;
  const [x1, y1] = point(OUTER, startAngle);
  const [x2, y2] = point(OUTER, endAngle);
  const [x3, y3] = point(INNER, endAngle);
  const [x4, y4] = point(INNER, startAngle);
  return [
    `M ${x1} ${y1}`,
    `A ${OUTER} ${OUTER} 0 ${large} 1 ${x2} ${y2}`,
    `L ${x3} ${y3}`,
    `A ${INNER} ${INNER} 0 ${large} 0 ${x4} ${y4}`,
    'Z',
  ].join(' ');
}

// groups: 카테고리 목록(computeStats 결과), getKey(group), onHover(key | null): 목록 행 강조용
export default function Donut({ groups, totalMin, getKey, onHover }) {
  const [tip, setTip] = useState(null); // 툴팁 { group, x, y } (차트 안 좌표)
  const angles = donutAngles(groups, totalMin);

  function showTip(group, e) {
    const box = e.currentTarget.ownerSVGElement.getBoundingClientRect();
    setTip({ group, x: e.clientX - box.left, y: e.clientY - box.top });
  }

  return (
    <div className="donut" onMouseLeave={() => setTip(null)}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} role="img" aria-label="카테고리 비율 도넛 차트">
        {groups.map((group, i) => {
          const { startAngle, endAngle } = angles[i];
          if (endAngle - startAngle <= 0) return null;
          const key = getKey(group);
          const d = slicePath(startAngle, endAngle);
          const clipId = `donut-clip-${i}`;
          return (
            <g
              key={key}
              className="donut-slice"
              onMouseEnter={(e) => {
                onHover(key);
                showTip(group, e);
              }}
              onMouseMove={(e) => showTip(group, e)}
              onMouseLeave={() => {
                onHover(null);
                setTip(null);
              }}
            >
              <clipPath id={clipId}>
                <path d={d} clipRule="evenodd" />
              </clipPath>
              <path d={d} fill={groupCssColor(group.color)} fillRule="evenodd" />
              {/* 흰 테두리: 조각 모양으로 잘라서 안쪽 절반(2px)만 보이게 */}
              <path d={d} fill="none" stroke="var(--bg-white)" strokeWidth={STROKE} clipPath={`url(#${clipId})`} />
            </g>
          );
        })}
      </svg>

      {tip && (
        <div className="donut-tooltip" style={{ left: tip.x, top: tip.y }} role="tooltip">
          {tip.group.name} · {formatHoursMinutes(tip.group.minutes)} · {tip.group.percent}%
        </div>
      )}
    </div>
  );
}
