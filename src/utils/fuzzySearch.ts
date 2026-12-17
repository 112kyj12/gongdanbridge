import { Business, BusinessPost } from '../types/sihwa';

// 한글 자모 분해 (초성·중성·종성) — 오타/부분 입력에도 유사 업체를 찾기 위함
const CHOSEONG = [
  'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
  'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];
const JUNGSEONG = [
  'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
  'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ',
];
const JONGSEONG = [
  '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
  'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ',
];

export function decomposeHangul(input: string): string {
  const normalized = input.toLowerCase().replace(/\s+/g, '');
  let out = '';
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const offset = code - 0xac00;
      const cho = Math.floor(offset / (21 * 28));
      const jung = Math.floor((offset % (21 * 28)) / 28);
      const jong = offset % 28;
      out += CHOSEONG[cho] + JUNGSEONG[jung] + JONGSEONG[jong];
    } else {
      out += normalized[i];
    }
  }
  return out;
}

export function extractChoseong(input: string): string {
  const normalized = input.toLowerCase().replace(/\s+/g, '');
  let out = '';
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const cho = Math.floor((code - 0xac00) / (21 * 28));
      out += CHOSEONG[cho];
    } else {
      out += normalized[i];
    }
  }
  return out;
}

// 공단/유통상가 현장 은어·흔한 오타 유의어 사전
const INDUSTRIAL_SYNONYM_GROUPS: string[][] = [
  ['콤프레셔', '콤푸레샤', '콤프레샤', '컴프레셔', '컴프레서', '송풍기', '에어콤프', '브로워'],
  ['모터', '모타', '감속기', '인버터', '서보', '모터,감속기'],
  ['베어링', '베아링', '볼베어링', '리니어', 'lm가이드', '볼스크류'],
  ['덕트', '닥트', '환풍기', '집진기', '냉난방기', '환풍기,닥트,냉난방기'],
  ['cnc', '씨엔씨', 'mct', '엠씨티', '머시닝센터', '머시닝', '선반', '밀링', '기계 임가공', '임가공', '정밀가공'],
  ['sus', '스텐', '스테인리스', '스테인레스', '철강', '철판', '파이프', '알루미늄', '알미늄', '동', '황동', '신주', '비철금속', '철강,철망,와이어'],
  ['유압', '공압', '유공압', '실린더', '유압호스', '유압,공압,펌프', '펌프'],
  ['호스', '배관', '밸브', '피팅', '니플', '배관자재', '호스,배관,밸브'],
  ['볼트', '너트', '와샤', '앙카', '피스', '나사', '화스너', '볼트,너트,화스너'],
  ['공구', '기계,공구', '전동공구', '절삭공구', '엔드밀', '드릴', '탭', '초경'],
  ['용접', '용접기', '용접봉', '히터', '알곤', '아르곤', 'co2용접', '레이저용접', '용접기,용접봉,히터'],
  ['도금', '아노다이징', '피막', '표면처리', '열처리', '침탄', '질화', '고주파'],
  ['레이저', '레이저가공', '워터젯', '와이어컷팅', '와이어컷', '절곡', '절단', '판금', '제관'],
  ['금형', '목형', '주물', '사출', '다이캐스팅', '프레스', '금형,목형,주물'],
  ['전기', '전선', '케이블', '차단기', '판넬', '분전반', '제어반', '전기,조명', '자동제어,계측기'],
  ['고무', '실리콘', '우레탄', '패킹', '오링', '가스켓', '고무제품'],
  ['아크릴', 'pc', '폴리카보네이트', 'mc나일론', '아세탈', '테프론', '합성수지', '플라스틱', '아크릴,합성수지'],
  ['지게차', '호이스트', '크레인', '운반기계', '파렛트', '물류장비', '지게차,운반기계', '화물,용달,물류'],
  ['안전용품', '작업복', '안전화', '장갑', '보호구', '안전용품,작업복'],
  ['간판', '광고', '인쇄', '명판', '실사출력', '현수막', '간판.광고.인쇄'],
  ['포장', '박스', '테이프', '랩', '스트레치필름', '포장자재'],
  ['벨트', 'v벨트', '브이벨트', '타이밍벨트', '풀리', '체인', '스프로킷', '커플링', '벨트·풀리·체인'],
  ['기어', '샤프트', '부싱', '축', '키', '핀', '기계요소', '키·핀·기계요소'],
  ['센서', '스위치', '리미트스위치', '근접센서', '릴레이', '마그네트', '인버터', 'plc', '컨트롤러'],
  ['시화', '시흥', '정왕', '시화공단', '시화유통상가', '시화공구상가', '시화mtv'],
  ['안산', '반월', '반월공단', '안산유통상가', '원시동', '성곡동'],
  ['화성', '발안', '향남', '마도', '팔탄', '화성공단'],
  ['구로', '시흥유통상가', '금천', '가산', '영등포'],
  ['인천', '남동', '남동공단', '송림', '가좌', '주안'],
];

const SYNONYM_LOOKUP = new Map<string, string[]>();
for (const group of INDUSTRIAL_SYNONYM_GROUPS) {
  const lowered = group.map((w) => w.toLowerCase());
  for (const term of lowered) {
    const existing = SYNONYM_LOOKUP.get(term) || [];
    SYNONYM_LOOKUP.set(term, Array.from(new Set([...existing, ...lowered])));
  }
}

export function levenshteinDistance(a: string, b: string, maxLimit = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxLimit) return maxLimit + 1;
  const m = a.length;
  const n = b.length;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxLimit) return maxLimit + 1;
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n];
}

function expandSynonyms(token: string): string[] {
  const lowered = token.toLowerCase();
  const expanded = new Set<string>([lowered]);
  const direct = SYNONYM_LOOKUP.get(lowered);
  if (direct) {
    direct.forEach((t) => expanded.add(t));
  } else if (lowered.length >= 2) {
    for (const [key, group] of SYNONYM_LOOKUP.entries()) {
      if (key.includes(lowered) || lowered.includes(key)) {
        group.forEach((t) => expanded.add(t));
      }
    }
  }
  return Array.from(expanded);
}

function buildBusinessSearchCorpus(biz: Business, bizPosts: BusinessPost[]) {
  const primaryFields = [
    biz.name,
    biz.category,
    biz.materials || '',
    biz.equipment || '',
    biz.description || '',
  ]
    .filter(Boolean)
    .join(' ');
  const secondaryFields = [
    biz.region || '',
    biz.zone || '',
    biz.dong || '',
    biz.hosu || '',
    biz.roadAddress || '',
    ...bizPosts.map((p) => `${p.postType} ${p.title} ${p.workSpec || ''} ${p.content}`),
  ]
    .filter(Boolean)
    .join(' ');
  const fullText = `${primaryFields} ${secondaryFields}`.toLowerCase();
  const tokens = Array.from(
    new Set(
      fullText
        .split(/[\s,·/|()[\]-]+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  );
  return {
    primaryLower: primaryFields.toLowerCase(),
    fullLower: fullText,
    fullJamo: decomposeHangul(fullText),
    fullCho: extractChoseong(fullText),
    tokens,
    tokenJamos: tokens.map((t) => ({ raw: t, jamo: decomposeHangul(t) })),
  };
}

/**
 * 검색어와 사업장의 유사도 점수 계산 (0이면 불일치, 클수록 높은 연관도)
 * - 업체명/업종/품목/자재/설비/지역/포트폴리오 전반 검색
 * - 오타(자모 편집거리 ≤ 2), 초성 검색, 현장 은어/유의어 지원
 */
export function scoreBusinessMatch(
  biz: Business,
  bizPosts: BusinessPost[],
  rawQuery: string
): number {
  const cleaned = rawQuery.trim().toLowerCase();
  if (!cleaned) return 1;

  const queryTokens = cleaned.split(/\s+/).filter(Boolean);
  const corpus = buildBusinessSearchCorpus(biz, bizPosts);
  let totalScore = 0;
  let matchedTokenCount = 0;

  for (const token of queryTokens) {
    let tokenBest = 0;
    const tokenJamo = decomposeHangul(token);

    if (corpus.primaryLower.includes(token)) {
      tokenBest = Math.max(tokenBest, biz.name.toLowerCase().includes(token) ? 100 : 80);
    } else if (corpus.fullLower.includes(token)) {
      tokenBest = Math.max(tokenBest, 65);
    }

    if (tokenBest < 60 && tokenJamo.length >= 3 && corpus.fullJamo.includes(tokenJamo)) {
      tokenBest = Math.max(tokenBest, 55);
    }

    if (tokenBest < 50 && /^[ㄱ-ㅎ]{2,}$/.test(token) && corpus.fullCho.includes(token)) {
      tokenBest = Math.max(tokenBest, 48);
    }

    if (tokenBest < 55) {
      const synonyms = expandSynonyms(token);
      for (const syn of synonyms) {
        if (syn !== token && corpus.fullLower.includes(syn)) {
          tokenBest = Math.max(tokenBest, 52);
          break;
        }
      }
    }

    if (tokenBest === 0 && token.length >= 2) {
      const allowedJamoDist = tokenJamo.length >= 6 ? 2 : 1;
      const allowedCharDist = token.length >= 4 ? 2 : 1;
      for (const item of corpus.tokenJamos) {
        const charDist = levenshteinDistance(token, item.raw, allowedCharDist);
        if (charDist <= allowedCharDist) {
          tokenBest = Math.max(tokenBest, 40 - charDist * 10);
          continue;
        }
        const jamoDist = levenshteinDistance(tokenJamo, item.jamo, allowedJamoDist);
        if (jamoDist <= allowedJamoDist) {
          tokenBest = Math.max(tokenBest, 36 - jamoDist * 10);
        }
      }
    }

    if (tokenBest > 0) {
      matchedTokenCount += 1;
      totalScore += tokenBest;
    }
  }

  if (matchedTokenCount === 0) return 0;
  if (matchedTokenCount === queryTokens.length) return totalScore + 30;
  return Math.floor(totalScore * (matchedTokenCount / queryTokens.length));
}

/**
 * 검색 결과가 0건일 때 비슷한 업체를 제안
 */
export function findSimilarBusinesses(
  businesses: Business[],
  postsByBusiness: Record<string, BusinessPost[]>,
  rawQuery: string,
  preferredRegion?: string,
  limit = 4
): Business[] {
  const cleaned = rawQuery.trim().toLowerCase();
  const queryJamo = decomposeHangul(cleaned);
  const expanded = cleaned
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((t) => expandSynonyms(t));

  const scored = businesses.map((biz) => {
    let score = 0;
    const corpus = buildBusinessSearchCorpus(biz, postsByBusiness[biz.id] || []);
    for (const syn of expanded) {
      if (syn.length >= 2 && corpus.fullLower.includes(syn.slice(0, 2))) {
        score += 18;
      }
    }
    if (queryJamo.length >= 3) {
      for (let i = 0; i <= queryJamo.length - 3; i += 1) {
        const gram = queryJamo.slice(i, i + 3);
        if (corpus.fullJamo.includes(gram)) score += 6;
      }
    }
    if (preferredRegion && preferredRegion !== '전체' && biz.region === preferredRegion) {
      score += 10;
    }
    if (biz.sameDayReady) score += 2;
    return { biz, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const withPositive = scored.filter((s) => s.score > 0).map((s) => s.biz);
  if (withPositive.length > 0) return withPositive.slice(0, limit);
  return businesses.slice(0, limit);
}
