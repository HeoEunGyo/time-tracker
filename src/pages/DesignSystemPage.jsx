// 디자인 시스템 확인용 페이지 (주소: /design-system). 앱 화면이 아닙니다.
import './DesignSystemPage.css';

const groups = [
  { title: 'Primary', names: Array.from({ length: 10 }, (_, i) => `primary-${String(i + 1).padStart(2, '0')}`) },
  { title: 'Time', names: Array.from({ length: 16 }, (_, i) => `time-${String(i + 1).padStart(2, '0')}`) },
  {
    title: 'Text · Gray · BG',
    names: ['text-main', 'text-white', 'text-sub', 'text-sub2', 'text-disabled', 'gray-light', 'gray-regular', 'bg-lightest', 'bg-light', 'bg-regular'],
  },
];

const textStyles = [
  'display-6', 'headline-3', 'headline-6',
  'title-1', 'title-3', 'title-4', 'title-5',
  'body-1', 'body-2', 'body-3', 'body-4',
  'caption-1', 'caption-2',
];

export default function DesignSystemPage() {
  return (
    <main className="ds">
      <h1 className="t-title-1">컬러 · 폰트 정리</h1>

      {groups.map((group) => (
        <section key={group.title} className="ds-section">
          <h2 className="t-title-5">{group.title}</h2>
          <div className="ds-swatches">
            {group.names.map((name) => (
              <div key={name}>
                <div className="ds-swatch" style={{ background: `var(--${name})` }} />
                <p className="t-caption-1 ds-label">{name}</p>
              </div>
            ))}
          </div>
        </section>
      ))}

      <section className="ds-section">
        <h2 className="t-title-5">Typography · Pretendard (600 / 400)</h2>
        {textStyles.map((style) => (
          <div key={style} className="ds-type-row">
            <span className="t-caption-1 ds-label">{style}</span>
            <span className={`t-${style}`}>시간 기록 Aa 0123</span>
          </div>
        ))}
      </section>
    </main>
  );
}
