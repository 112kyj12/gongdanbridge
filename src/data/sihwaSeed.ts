import type {
  AdBanner,
  Business,
  BusinessCategory,
  FieldRequest,
  RegionKey,
} from '../types/sihwa';

export const DISTRIBUTION_REGIONS: RegionKey[] = [
  '시화유통상가',
  '시화 스틸랜드',
  '수도권 유통상가',
  '충청권 유통상가',
  '영남권 유통상가',
  '호남권 유통상가',
];

export const INDUSTRIAL_COMPLEX_REGION_KEYS: RegionKey[] = [
  '시화공업단지',
  '안산·반월공업단지',
  '화성공업단지',
  '인천 남동·주안공단',
  '평택·오산공단',
  '창원·김해·부산공단',
  '구미·대구·울산공단',
  '천안·아산·충청공단',
  '광주·여수·호남공단',
];

export const REGION_OPTIONS: RegionKey[] = [
  ...DISTRIBUTION_REGIONS,
  ...INDUSTRIAL_COMPLEX_REGION_KEYS,
];

export const ZONES_BY_REGION: Record<RegionKey, string[]> = {
  '시화유통상가': [
    '시화유통상가 1~5동',
    '시화유통상가 6~10동',
    '시화유통상가 11~15동',
    '시화유통상가 16~20동',
    '시화유통상가 지원·기계동',
  ],
  '시화 스틸랜드': [
    '스틸랜드 A동',
    '스틸랜드 B동',
    '스틸랜드 C동',
    '스틸랜드 D동',
    '스틸랜드 E동·지원동',
    '시화 스틸랜드 전체',
  ],
  '수도권 유통상가': [
    '구로·영등포 기계공구상가',
    '청계천·을지로 공구상가',
    '안산·반월 유통단지',
    '인천 산업유통센터',
    '화성·평택 유통상가',
    '부천·시흥 테크노밸리',
  ],
  '충청권 유통상가': [
    '대전 산업용재유통단지',
    '천안·아산 유통상가',
    '청주·오창 산업유통단지',
    '당진·서산 철강유통단지',
  ],
  '영남권 유통상가': [
    '부산 사상·신평 공구유통단지',
    '대구 산업용재관·유통단지',
    '창원·마산 기계유통상가',
    '울산·포항 산업유통단지',
    '김해·양산 유통상가',
  ],
  '호남권 유통상가': [
    '광주 하남·첨단 유통단지',
    '여수·광양 산단유통단지',
    '군산·전주 산업유통단지',
    '목포·영암 대불유통단지',
  ],
  '시화공업단지': [
    '시화국가산단 1~2공구 (정왕동)',
    '시화국가산단 3~4공구 (정왕동)',
    '시화MTV (멀티테크노밸리)',
    '시흥 매화·광석 일반산단',
    '시화공단 전체',
  ],
  '안산·반월공업단지': [
    '반월국가산단 (원시·목내동)',
    '반월국가산단 (성곡·신길동)',
    '반월국가산단 (초지·별망)',
    '안산 사이언스밸리·스마트허브',
    '안산·반월공단 전체',
  ],
  '화성공업단지': [
    '발안·향남 제약·일반산단',
    '팔탄·마도·장안 공업단지',
    '화성 전곡해양·송산산단',
    '동탄·정남·봉담 공업지역',
    '화성공업단지 전체',
  ],
  '인천 남동·주안공단': [
    '남동국가산단 1단지 (논현·고잔)',
    '남동국가산단 2단지 (남촌·도림)',
    '주안·부평 국가산업단지',
    '인천 서구·검단 일반산단',
  ],
  '평택·오산공단': [
    '평택 포승·아산국가산단',
    '평택 송탄·어연한산·진위산단',
    '평택 브레인시티·고덕산단',
    '오산 가장·누읍 공업단지',
  ],
  '창원·김해·부산공단': [
    '창원 국가산업단지',
    '부산 녹산·미음·신호산단',
    '부산 사상·신평장림공단',
    '김해·양산·함안 일반산단',
  ],
  '구미·대구·울산공단': [
    '구미 국가산업단지 1~5단지',
    '대구 성서·달성·국가산단',
    '울산 미포·온산 국가산단',
    '포항 철강·경산 일반산단',
  ],
  '천안·아산·충청공단': [
    '천안 2·3·4·5 일반산단',
    '아산 탕정·인주·둔포산단',
    '청주·오창·진천 산업단지',
    '당진 아산국가·서산 대산산단',
  ],
  '광주·여수·호남공단': [
    '광주 하남·평동·첨단산단',
    '여수·광양 국가산업단지',
    '군산·익산·완주 산업단지',
    '영암 대불·목포 산업단지',
  ],
  '전국 공업단지': [
    '시화·반월 국가산업단지',
    '인천 남동·주안 국가산단',
    '화성·평택·오산 일반산단',
    '창원·김해·부산 녹산산단',
    '구미·대구 성서·울산 산단',
    '천안·아산·청주 오창산단',
    '광주 하남·여수·군산 산단',
  ],
};

export const SIHWA_ZONES: string[] = ZONES_BY_REGION['시화유통상가'];

export const ALL_ZONES: string[] = REGION_OPTIONS.flatMap((r) => ZONES_BY_REGION[r]);

export function getZonesForRegion(region?: string): string[] {
  if (region && region in ZONES_BY_REGION) {
    return ZONES_BY_REGION[region as RegionKey];
  }
  return ZONES_BY_REGION['시화유통상가'];
}

export interface AdExposureRegionOption {
  id: string;
  label: string;
  sublabel?: string;
  coveredRegions: RegionKey[];
}

export const SIHWA_BUNDLE_REGION_ID = '시화유통상가·스틸랜드';

export const AD_EXPOSURE_REGIONS: AdExposureRegionOption[] = [
  {
    id: SIHWA_BUNDLE_REGION_ID,
    label: '시화유통상가 · 시화 스틸랜드',
    sublabel: '동일 시화권 통합 1곳 요금',
    coveredRegions: ['시화유통상가', '시화 스틸랜드'],
  },
  {
    id: '전국 공업단지',
    label: '전국 공업단지 통합',
    sublabel: '시화·안산·화성·남동·평택·창원·구미·충청·호남 공단 전체 노출',
    coveredRegions: [...INDUSTRIAL_COMPLEX_REGION_KEYS, '전국 공업단지'],
  },
  {
    id: '수도권 유통상가',
    label: '수도권 유통상가',
    coveredRegions: ['수도권 유통상가'],
  },
  {
    id: '충청권 유통상가',
    label: '충청권 유통상가',
    coveredRegions: ['충청권 유통상가'],
  },
  {
    id: '영남권 유통상가',
    label: '영남권 유통상가',
    coveredRegions: ['영남권 유통상가'],
  },
  {
    id: '호남권 유통상가',
    label: '호남권 유통상가',
    coveredRegions: ['호남권 유통상가'],
  },
];

export function toAdExposureRegionId(region?: string): string {
  if (
    !region ||
    region === '시화유통상가' ||
    region === '시화 스틸랜드' ||
    region === SIHWA_BUNDLE_REGION_ID
  ) {
    return SIHWA_BUNDLE_REGION_ID;
  }
  if (
    region === '전국 공업단지' ||
    INDUSTRIAL_COMPLEX_REGION_KEYS.includes(region as RegionKey)
  ) {
    return '전국 공업단지';
  }
  const found = AD_EXPOSURE_REGIONS.find((opt) => opt.id === region);
  return found ? found.id : SIHWA_BUNDLE_REGION_ID;
}

export function getAdRegions(ad: Pick<AdBanner, 'region' | 'targetRegions'>): string[] {
  const raw =
    ad.targetRegions && ad.targetRegions.length > 0
      ? ad.targetRegions
      : [ad.region || SIHWA_BUNDLE_REGION_ID];
  const normalized = raw.map((r) =>
    r === '시화유통상가' || r === '시화 스틸랜드' ? SIHWA_BUNDLE_REGION_ID : r
  );
  return Array.from(new Set(normalized));
}

export function isAdVisibleInRegion(
  ad: Pick<AdBanner, 'region' | 'targetRegions'>,
  selectedRegion: string
): boolean {
  if (selectedRegion === '전체') return true;
  const targetBundleId = toAdExposureRegionId(selectedRegion);
  return getAdRegions(ad).includes(targetBundleId);
}

export function isCargoCategory(category?: string): boolean {
  return (
    category === '용달·물류' ||
    category === '용달·화물·공장이사' ||
    category === '특송·화물운송'
  );
}

export const MACHINING_CATEGORIES: BusinessCategory[] = [
  '기계 임가공',
  'CNC 가공',
  '밀링 가공',
  '선반 가공',
  '열처리',
  '기계제작',
  '도금·표면처리',
  '워터젯·레이저',
  '용접·제관',
  '연마·방전·와이어',
];

export const DISTRIBUTION_MALL_CATEGORIES: BusinessCategory[] = [
  '간판·광고·인쇄',
  '고무제품',
  '금융·보험',
  '금형·목형·주물',
  '기계 임가공',
  '기계·공구',
  '냉동·공조·보일러',
  '닥트·보온·단열·천막',
  '모타·펌프·감속기',
  '배관자재',
  '베어링·바퀴·프로파일',
  '볼트·너트',
  '비철금속·연마제',
  '사무용기기·용품',
  '세무·회계·컨설팅',
  '송풍기·콤프레셔',
  '아크릴·합성수지',
  '안전용품·작업복',
  '앵글·샤시·유리',
  '용접기·용접봉·히터',
  '무역·용역·문서대행',
  '산업·운반·기계설비',
  '유공압기기',
  '윤활유·유화제품',
  '자동제어·자동화',
  '전기·소방·계장공사',
  '전기·조명기자재',
  '전자부품',
  '중장비 대여',
  '철강·철망·와이어',
  '철물·잡화',
  '컴퓨터·주변기기',
  '토목·건축·도장',
  '통신·네트워크장비',
  '페인트·도료',
  '포장자재·소모잡화',
  '특송·화물운송',
  '이화학기계·장치',
  '화학·화공약품',
  '환경오염방지기기',
];

export const BUSINESS_CATEGORIES: BusinessCategory[] = Array.from(
  new Set<BusinessCategory>([
    ...MACHINING_CATEGORIES,
    ...DISTRIBUTION_MALL_CATEGORIES,
    '용달·화물·공장이사',
  ])
);

export const CARGO_VEHICLE_PRESETS: Record<
  '용달차 업체' | '화물차 업체' | '공장이사 업체',
  string[]
> = {
  '용달차 업체': ['1톤 카고', '1톤 윙바디', '다마스/라보 (소형급송)', '1톤 리프트'],
  '화물차 업체': ['1.4톤~2.5톤 카고', '3.5톤~5톤 카고', '5톤~11톤 윙바디', '츄레라/대형특수'],
  '공장이사 업체': [
    '공장·기계 설비 이전 전문',
    '중량물 도비·크레인·지게차 연계',
    'CNC·선반·프레스 설비 이설',
    '공장 전체 이전 원스톱',
  ],
};

export const HERO_IMAGE_PATH = '/src/assets/images/hero_sihwa_complex_1797297193241.jpg';

// 미리 등록된 샘플 업체/광고/요청은 비워두고 실제 등록 데이터만 표시합니다.
export const DEFAULT_BUSINESSES: Business[] = [];
export const DEFAULT_ADS: AdBanner[] = [];
export const DEFAULT_FIELD_REQUESTS: FieldRequest[] = [];
