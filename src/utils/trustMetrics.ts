import type { Review } from '../types/sihwa';

export interface TrustSummary {
  level: number;
  levelLabel: string;
  temperature: number;
  avgRating: number;
  satisfactionRate: number;
  reviewCount: number;
}

export function computeBusinessTrust(reviews: Review[]): TrustSummary {
  const count = reviews.length;
  if (count === 0) {
    return {
      level: 1,
      levelLabel: 'Lv.1 신규 파트너',
      temperature: 36.5,
      avgRating: 0,
      satisfactionRate: 0,
      reviewCount: 0,
    };
  }

  let temp = 36.5;
  let totalRating = 0;
  let positiveCount = 0;

  for (const r of reviews) {
    totalRating += r.rating;
    if (r.rating >= 4) positiveCount += 1;
    if (r.rating === 5) temp += 2.8;
    else if (r.rating === 4) temp += 1.6;
    else if (r.rating === 3) temp += 0.4;
    else if (r.rating === 2) temp -= 1.2;
    else temp -= 2.5;
  }

  const clampedTemp = Math.min(99.0, Math.max(20.0, Math.round(temp * 10) / 10));
  const avgRating = Math.round((totalRating / count) * 10) / 10;
  const satisfactionRate = Math.round((positiveCount / count) * 100);

  let level = 2;
  let levelLabel = 'Lv.2 신뢰 거래처';

  if (count >= 7 && avgRating >= 4.5) {
    level = 4;
    levelLabel = 'Lv.4 공단 마스터';
  } else if (count >= 3 && avgRating >= 4.0) {
    level = 3;
    levelLabel = 'Lv.3 우수 파트너';
  } else if (avgRating < 3.0) {
    level = 1;
    levelLabel = 'Lv.1 개선 필요';
  }

  return {
    level,
    levelLabel,
    temperature: clampedTemp,
    avgRating,
    satisfactionRate,
    reviewCount: count,
  };
}
