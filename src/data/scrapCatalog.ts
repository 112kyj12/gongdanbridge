import type { ScrapCategory } from '../types/sihwa';

export interface ScrapCatalogDefinition {
  id: string;
  category: ScrapCategory;
  name: string;
  gradeSpec: string;
  featured?: boolean;
}

export const SCRAP_CATEGORIES: ScrapCategory[] = [
  '철스크랩',
  '구리·신주',
  '스텐·알루미늄',
  '특수·기타',
];

export const SCRAP_CATALOG: ScrapCatalogDefinition[] = [
  {
    id: 'iron_saengcheol',
    category: '철스크랩',
    name: '생철 (A/B급)',
    gradeSpec: '펀칭·절단 신철, 두께 3mm 이상 깨끗한 철판',
    featured: true,
  },
  {
    id: 'iron_heavy',
    category: '철스크랩',
    name: '중량 고철 (중량A)',
    gradeSpec: 'H빔·후판·기계 프레임·길로틴 절단재',
  },
  {
    id: 'iron_light',
    category: '철스크랩',
    name: '경량 고철 (경량A)',
    gradeSpec: '일반 공장 고철·파이프·얇은 철판류',
  },
  {
    id: 'iron_turnings',
    category: '철스크랩',
    name: '선반설 (철분·칩)',
    gradeSpec: 'CNC·선반·밀링 절삭 가공 철칩',
  },
  {
    id: 'iron_cast',
    category: '철스크랩',
    name: '주물 고철 (주철)',
    gradeSpec: '기계 베이스·금형·엔진블럭 주물재',
  },
  {
    id: 'copper_a',
    category: '구리·신주',
    name: 'A동 (광택동·피복제거)',
    gradeSpec: '순도 99.9% 피복 벗긴 굵은 구리선',
    featured: true,
  },
  {
    id: 'copper_sangdong',
    category: '구리·신주',
    name: '상동 (일반동·동파이프)',
    gradeSpec: '부스바·동관·동판·깨끗한 산업용 동',
  },
  {
    id: 'copper_padong',
    category: '구리·신주',
    name: '파동 (잡동·에나멜선)',
    gradeSpec: '모터 코일·도금동·혼합 동 스크랩',
  },
  {
    id: 'brass_sinju',
    category: '구리·신주',
    name: '신주 (황동 고체)',
    gradeSpec: '황동 밸브·피팅·단조 및 환봉 절단재',
  },
  {
    id: 'brass_chips',
    category: '구리·신주',
    name: '신주분 (황동 선반칩)',
    gradeSpec: 'CNC 자동선반 황동 절삭 칩',
  },
  {
    id: 'copper_cable',
    category: '구리·신주',
    name: '폐전선 (공장용 케이블)',
    gradeSpec: 'CV·HIV 등 피복 포함 일반 산업용 전선',
  },
  {
    id: 'sus_304',
    category: '스텐·알루미늄',
    name: '스텐 304 (SUS304)',
    gradeSpec: '비자성 스테인리스 304 판재·파이프',
    featured: true,
  },
  {
    id: 'sus_316',
    category: '스텐·알루미늄',
    name: '스텐 316 (SUS316)',
    gradeSpec: '고내식성 스테인리스 316L·화학설비재',
  },
  {
    id: 'sus_chips',
    category: '스텐·알루미늄',
    name: '스텐 분 (SUS304 칩)',
    gradeSpec: '스테인리스 CNC 가공 선반·밀링칩',
  },
  {
    id: 'al_sash',
    category: '스텐·알루미늄',
    name: '알루미늄 샷시 (압출)',
    gradeSpec: '6063 프로파일·이물질 없는 샷시·판재',
    featured: true,
  },
  {
    id: 'al_cast',
    category: '스텐·알루미늄',
    name: '알루미늄 통 (기계·주물)',
    gradeSpec: '다이캐스팅·기계 하우징·주물 알루미늄',
  },
  {
    id: 'al_chips',
    category: '스텐·알루미늄',
    name: '알루미늄 분 (AL 칩)',
    gradeSpec: 'MCT·CNC 알루미늄 절삭칩',
  },
  {
    id: 'special_carbide',
    category: '특수·기타',
    name: '초경 (초경팁·엔드밀)',
    gradeSpec: '폐 초경 인서트팁·드릴·텅스텐 카바이드',
  },
  {
    id: 'special_motor',
    category: '특수·기타',
    name: '폐모터 (산업용 전동기)',
    gradeSpec: '동코일 포함 일반 산업용·감속기 모터',
  },
  {
    id: 'special_battery',
    category: '특수·기타',
    name: '폐배터리 (산업·차량용)',
    gradeSpec: '지게차·UPS·차량용 납축전지',
  },
];

export function getKstDateKey(date: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(date);
}

export function getYesterdayKstDateKey(baseDate: Date = new Date()): string {
  const yesterday = new Date(baseDate.getTime() - 24 * 60 * 60 * 1000);
  return getKstDateKey(yesterday);
}

