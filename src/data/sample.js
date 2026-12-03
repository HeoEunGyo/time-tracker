// 샘플 데이터 (피그마 화면 속 예시 내용).
// localStorage가 비어 있을 때(앱을 처음 켤 때)만 저장소에 들어갑니다. → src/lib/storage.js 의 initStorage
export const sampleDate = '2026-12-02';

export const sampleRecords = [
  { id: 'r1', date: '2026-12-02', startMin: 9 * 60, endMin: 10 * 60 + 40, title: '오전 업무', color: 'time-06', memo: '' },
  {
    id: 'r2',
    date: '2026-12-02',
    startMin: 13 * 60,
    endMin: 15 * 60 + 25,
    title: 'Claude Code 강의',
    color: 'time-01',
    memo: '인프런에서 강의 들음.\n74강~77강까지 들었음.',
  },
];

export const sampleDayMemos = [
  {
    date: '2026-12-02',
    text: '- 거래처 연락하기\n- 이메일 확인 / 회신\n- 대시보드 체크\n\n미팅 시간이 자꾸 늘어난다. 결과물을 명확히 가져가지 않아서 관점이 좁혀지지 않았던 것 같다.\n\n팀장님 보고는 결과물만 보여드리지 말고 틈틈이 과정을 공유하자.',
  },
];
