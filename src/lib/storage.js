// localStorage 저장/불러오기. 화면과 분리되어 있어서 테스트에서는 가짜 저장소를 넣어 쓸 수 있습니다.
//
// 저장 형태 (JSON 문자열)
//   "timetraker.records"  → [{ id, date, startMin, endMin, title, color, memo }, ...]
//   "timetraker.dayMemos" → [{ date, text }, ...]
//   "timetraker.plans"    → 계획 블록. 기록과 같은 모양 [{ id, date, startMin, endMin, title, color, memo }, ...]
//                           (3차에 추가한 새 키 — 기존 기록 키와 완전히 따로 저장)
//   "timetraker.categories" → [{ id, name, color }, ...]  (4차에 추가한 새 키. 처음엔 빈 목록)
//                           기록·계획에는 선택값 categoryId 하나만 붙음 (없으면 미분류)
import { sampleRecords, sampleDayMemos } from '../data/sample.js';
import { normalizeColor } from './colors.js';
import { hasChecklist } from './memo.js';

export const RECORDS_KEY = 'timetraker.records';
export const DAY_MEMOS_KEY = 'timetraker.dayMemos';
export const VIEW_KEY = 'timetraker.view';
export const PLANS_KEY = 'timetraker.plans';
export const CATEGORIES_KEY = 'timetraker.categories';

function defaultStorage() {
  return globalThis.localStorage;
}

/** JSON을 읽습니다. 값이 없거나 깨져 있으면 fallback을 돌려줍니다. */
function readJSON(key, fallback, storage) {
  const raw = storage.getItem(key);
  if (raw === null) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeJSON(key, value, storage) {
  storage.setItem(key, JSON.stringify(value));
}

/** 블록 목록(기록·계획)을 읽습니다. 배열이 아니면 []. */
function readBlocks(key, storage) {
  const value = readJSON(key, [], storage);
  if (!Array.isArray(value)) return [];
  // 색이 hex 값으로 저장된 블록은 같은 번호의 색 이름으로 바꿔서 불러옴 (앱이 다시 저장하면서 고쳐진 값이 남음)
  return value.map((block) => {
    const color = normalizeColor(block.color);
    return color === block.color ? block : { ...block, color };
  });
}

// ---------- 기록 ----------
export function loadRecords(storage = defaultStorage()) {
  return readBlocks(RECORDS_KEY, storage);
}

export function saveRecords(records, storage = defaultStorage()) {
  writeJSON(RECORDS_KEY, records, storage);
}

// ---------- 계획 (일 화면 전용) ----------
// 저장된 계획이 없으면 빈 목록으로 시작합니다. 기록 키(timetraker.records)는 읽지도 쓰지도 않습니다.
export function loadPlans(storage = defaultStorage()) {
  return readBlocks(PLANS_KEY, storage);
}

export function savePlans(plans, storage = defaultStorage()) {
  writeJSON(PLANS_KEY, plans, storage);
}

// ---------- 카테고리 ----------
// 저장된 게 없으면 빈 목록. id·이름이 없는 깨진 항목과 같은 id의 두 번째 항목부터는 빼고, 색은 이름(time-xx)으로 맞춤
export function loadCategories(storage = defaultStorage()) {
  const value = readJSON(CATEGORIES_KEY, [], storage);
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value
    .filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
    .filter((c) => !seen.has(c.id) && seen.add(c.id))
    .map((c) => ({ id: c.id, name: c.name, color: normalizeColor(c.color) }));
}

export function saveCategories(categories, storage = defaultStorage()) {
  writeJSON(CATEGORIES_KEY, categories, storage);
}

// ---------- 하루 메모 ----------
export function loadDayMemos(storage = defaultStorage()) {
  const value = readJSON(DAY_MEMOS_KEY, [], storage);
  return Array.isArray(value) ? value : [];
}

export function saveDayMemos(memos, storage = defaultStorage()) {
  writeJSON(DAY_MEMOS_KEY, memos, storage);
}

/** 메모 목록에서 그 날짜의 메모 글을 찾습니다. 없으면 "" */
export function getDayMemo(memos, date) {
  return memos.find((memo) => memo.date === date)?.text ?? '';
}

/** 그 날짜의 메모를 바꾼 "새 목록"을 돌려줍니다 (원래 목록은 건드리지 않음). 빈 글이면 목록에서 뺍니다. */
export function setDayMemo(memos, date, text, doc) {
  const others = memos.filter((memo) => memo.date !== date);
  if (text.trim() === '' && !hasChecklist(doc)) return others;
  return [...others, doc ? { date, text, doc } : { date, text }];
}

/** 그 날짜 메모의 서식 정보. 없으면 undefined */
export function getDayMemoDoc(memos, date) {
  return memos.find((memo) => memo.date === date)?.doc;
}

// ---------- 보기 (일/주/일수) ----------
// 보이는 날짜 수로 저장합니다: 1 = 일, 7 = 주, 2~6 = 일수
export function loadView(storage = defaultStorage()) {
  const value = readJSON(VIEW_KEY, 1, storage);
  return Number.isInteger(value) && value >= 1 && value <= 7 ? value : 1;
}

export function saveView(days, storage = defaultStorage()) {
  writeJSON(VIEW_KEY, days, storage);
}

// ---------- 새 기록 id ----------
/** 겹치지 않는 id를 만듭니다. 예) "r-lq3k9x-4f2a", 카테고리는 "c-lq3k9x-4f2a" */
// prefix: 기록·계획은 'r'(기본), 카테고리는 'c'
export function createId(prefix = 'r') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

// ---------- 처음 실행 ----------
/**
 * 앱을 처음 켤 때 부릅니다. localStorage가 비어 있을 때(한 번도 저장한 적 없을 때)만 샘플을 넣습니다.
 * 사용자가 기록을 전부 지운 경우에는 "[]"가 저장되어 있으므로 샘플이 다시 생기지 않습니다.
 */
export function initStorage(storage = defaultStorage()) {
  const isEmpty = storage.getItem(RECORDS_KEY) === null && storage.getItem(DAY_MEMOS_KEY) === null;
  if (isEmpty) {
    saveRecords(sampleRecords, storage);
    saveDayMemos(sampleDayMemos, storage);
  }
  return { records: loadRecords(storage), dayMemos: loadDayMemos(storage) };
}
