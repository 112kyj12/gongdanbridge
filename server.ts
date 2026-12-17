import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ScrapCategory = '철스크랩' | '구리·신주' | '스텐·알루미늄' | '특수·기타';
type ScrapPriceMode = 'yesterday' | 'today';

interface CatalogItem {
  id: string;
  category: ScrapCategory;
  name: string;
  gradeSpec: string;
}

interface ScrapPriceItem extends CatalogItem {
  pricePerKg: number;
  previousPricePerKg: number;
  changeAmount: number;
  changePercent: number;
  note?: string;
}

interface ScrapPriceSource {
  title: string;
  uri: string;
}

interface ScrapPriceResponse {
  dateKey: string;
  mode: ScrapPriceMode;
  basisLabel: string;
  updatedAtText: string;
  sourceType: 'live_search';
  marketSummary: string;
  items: ScrapPriceItem[];
  sources: ScrapPriceSource[];
}

const SCRAP_CATALOG: CatalogItem[] = [
  { id: 'iron_saengcheol', category: '철스크랩', name: '생철 (A/B급)', gradeSpec: '펀칭·절단 신철, 두께 3mm 이상 깨끗한 철판' },
  { id: 'iron_heavy', category: '철스크랩', name: '중량 고철 (중량A)', gradeSpec: 'H빔·후판·기계 프레임·길로틴 절단재' },
  { id: 'iron_light', category: '철스크랩', name: '경량 고철 (경량A)', gradeSpec: '일반 공장 고철·파이프·얇은 철판류' },
  { id: 'iron_turnings', category: '철스크랩', name: '선반설 (철분·칩)', gradeSpec: 'CNC·선반·밀링 절삭 가공 철칩' },
  { id: 'iron_cast', category: '철스크랩', name: '주물 고철 (주철)', gradeSpec: '기계 베이스·금형·엔진블럭 주물재' },
  { id: 'copper_a', category: '구리·신주', name: 'A동 (광택동·피복제거)', gradeSpec: '순도 99.9% 피복 벗긴 굵은 구리선' },
  { id: 'copper_sangdong', category: '구리·신주', name: '상동 (일반동·동파이프)', gradeSpec: '부스바·동관·동판·깨끗한 산업용 동' },
  { id: 'copper_padong', category: '구리·신주', name: '파동 (잡동·에나멜선)', gradeSpec: '모터 코일·도금동·혼합 동 스크랩' },
  { id: 'brass_sinju', category: '구리·신주', name: '신주 (황동 고체)', gradeSpec: '황동 밸브·피팅·단조 및 환봉 절단재' },
  { id: 'brass_chips', category: '구리·신주', name: '신주분 (황동 선반칩)', gradeSpec: 'CNC 자동선반 황동 절삭 칩' },
  { id: 'copper_cable', category: '구리·신주', name: '폐전선 (공장용 케이블)', gradeSpec: 'CV·HIV 등 피복 포함 일반 산업용 전선' },
  { id: 'sus_304', category: '스텐·알루미늄', name: '스텐 304 (SUS304)', gradeSpec: '비자성 스테인리스 304 판재·파이프' },
  { id: 'sus_316', category: '스텐·알루미늄', name: '스텐 316 (SUS316)', gradeSpec: '고내식성 스테인리스 316L·화학설비재' },
  { id: 'sus_chips', category: '스텐·알루미늄', name: '스텐 분 (SUS304 칩)', gradeSpec: '스테인리스 CNC 가공 선반·밀링칩' },
  { id: 'al_sash', category: '스텐·알루미늄', name: '알루미늄 샷시 (압출)', gradeSpec: '6063 프로파일·이물질 없는 샷시·판재' },
  { id: 'al_cast', category: '스텐·알루미늄', name: '알루미늄 통 (기계·주물)', gradeSpec: '다이캐스팅·기계 하우징·주물 알루미늄' },
  { id: 'al_chips', category: '스텐·알루미늄', name: '알루미늄 분 (AL 칩)', gradeSpec: 'MCT·CNC 알루미늄 절삭칩' },
  { id: 'special_carbide', category: '특수·기타', name: '초경 (초경팁·엔드밀)', gradeSpec: '폐 초경 인서트팁·드릴·텅스텐 카바이드' },
  { id: 'special_motor', category: '특수·기타', name: '폐모터 (산업용 전동기)', gradeSpec: '동코일 포함 일반 산업용·감속기 모터' },
  { id: 'special_battery', category: '특수·기타', name: '폐배터리 (산업·차량용)', gradeSpec: '지게차·UPS·차량용 납축전지' },
];

const SCRAP_JSON_SCHEMA = {
  type: 'object',
  properties: {
    marketSummary: { type: 'string' },
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          pricePerKg: { type: 'number' },
          previousPricePerKg: { type: 'number' },
          note: { type: 'string' },
        },
        required: ['id', 'pricePerKg', 'previousPricePerKg'],
      },
    },
  },
  required: ['marketSummary', 'items'],
} as const;

function getKstDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function getYesterdayKstDateKey(baseDate: Date = new Date()): string {
  return getKstDateKey(new Date(baseDate.getTime() - 24 * 60 * 60 * 1000));
}

function getKstTimestampText(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
}

function extractJsonObject(rawText: string): Record<string, unknown> {
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('시세 응답에서 JSON 데이터를 찾지 못했습니다.');
  }
  return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
}

function extractInteractionText(interaction: unknown): string {
  const obj = interaction as {
    output_text?: string;
    outputs?: Array<{ type?: string; text?: string }>;
    steps?: Array<{ type?: string; content?: Array<{ type?: string; text?: string }> }>;
  };
  if (typeof obj?.output_text === 'string' && obj.output_text.trim().length > 0) {
    return obj.output_text;
  }
  if (Array.isArray(obj?.outputs)) {
    const joined = obj.outputs
      .filter((o) => o?.type === 'text' && typeof o.text === 'string')
      .map((o) => o.text)
      .join('\n')
      .trim();
    if (joined) return joined;
  }
  if (Array.isArray(obj?.steps)) {
    const chunks: string[] = [];
    for (const step of obj.steps) {
      if (step?.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block?.type === 'text' && typeof block.text === 'string') {
            chunks.push(block.text);
          }
        }
      }
    }
    const joined = chunks.join('\n').trim();
    if (joined) return joined;
  }
  return '';
}

function extractInteractionSources(interaction: unknown): ScrapPriceSource[] {
  const obj = interaction as {
    steps?: Array<{
      type?: string;
      content?: Array<{
        type?: string;
        annotations?: Array<{ type?: string; url?: string; title?: string }>;
      }>;
    }>;
    outputs?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  };
  const seenUris = new Set<string>();
  const sources: ScrapPriceSource[] = [];
  const pushAnnotation = (ann?: { type?: string; url?: string; title?: string }) => {
    if (!ann || ann.type !== 'url_citation' || !ann.url) return;
    if (!ann.url.startsWith('https://') || seenUris.has(ann.url)) return;
    seenUris.add(ann.url);
    sources.push({
      title: (ann.title || '시장 시세 참고 출처').trim().slice(0, 100),
      uri: ann.url.slice(0, 300),
    });
  };

  for (const step of obj?.steps ?? []) {
    if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const block of step.content) {
      if (block?.type !== 'text' || !Array.isArray(block.annotations)) continue;
      for (const ann of block.annotations) {
        pushAnnotation(ann);
        if (sources.length >= 6) return sources;
      }
    }
  }
  for (const out of obj?.outputs ?? []) {
    if (out?.type !== 'text' || !Array.isArray(out.annotations)) continue;
    for (const ann of out.annotations) {
      pushAnnotation(ann);
      if (sources.length >= 6) return sources;
    }
  }
  return sources;
}

const CACHE_TTL_MS = 3 * 60 * 60 * 1000;
const cachedResults = new Map<string, { dateKey: string; expiresAt: number; data: ScrapPriceResponse }>();
const inFlightFetches = new Map<string, Promise<ScrapPriceResponse>>();

async function fetchLiveScrapPrices(
  dateKey: string,
  mode: ScrapPriceMode
): Promise<ScrapPriceResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY가 설정되어 있지 않아 고철 시세를 조회할 수 없습니다.');
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const catalogLines = SCRAP_CATALOG.map(
    (item) => `- ${item.id} | ${item.category} | ${item.name} (${item.gradeSpec})`
  ).join('\n');

  const basisLabel = mode === 'yesterday' ? '전일 마감 시세' : '당일 시세';
  const basisInstruction =
    mode === 'yesterday'
      ? `기준일(전일 마감 · 한국 KST 기준): ${dateKey} (어제 확정된 국내 고철·비철 마감 매입 시세 기준)`
      : `기준일(당일 조회 · 한국 KST 기준): ${dateKey} (오늘 국내 고철·비철 매입 시세 기준)`;

  const prompt = [
    basisInstruction,
    '한국(수도권·시화/안산 공단 및 전국 고물상·자원업체 매입 기준) 고철 및 비철 스크랩 시세(원/kg)와 직전 영업일 대비 변동폭을 웹 검색으로 조사해 주세요.',
    'LME 구리·알루미늄·니켈 마감가, 원/달러 환율, 국내 제강사 철스크랩(생철·중량·경량·선반설) 단가 동향과 국내 고물상/자원업체 매입 시세표를 참고하세요.',
    '반드시 아래 20개 품목 ID를 모두 포함해 순수 JSON 객체 하나만 출력하세요. 마크다운 코드펜스나 설명 문장은 넣지 마세요.',
    '',
    '품목 목록:',
    catalogLines,
    '',
    '출력 JSON 형식:',
    '{',
    `  "marketSummary": "${dateKey} ${basisLabel} 기준 국내 고철(철스크랩) 및 비철(구리·알루미늄·스텐) 시세 핵심 요약 1~2문장 (한국어)",`,
    '  "items": [',
    '    {',
    '      "id": "iron_saengcheol",',
    '      "pricePerKg": 460,',
    '      "previousPricePerKg": 450,',
    '      "note": "제강사 매입가 강보합 등 짧은 비고 (20자 이내)"',
    '    }',
    '  ]',
    '}',
    '규칙: 모든 pricePerKg와 previousPricePerKg는 1kg당 대한민국 원화(KRW) 양의 정수로 기재하세요 (예: 생철 400~550원대, A동 11000~15000원대, 스텐304 1600~2400원대, 알루미늄샷시 2200~3300원대, 초경 30000~55000원대 등 실제 시장 시세 반영).',
  ].join('\n');

  let interaction: unknown;
  try {
    interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      tools: [{ type: 'google_search' }],
      generation_config: {
        thinking_level: 'low',
      },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: SCRAP_JSON_SCHEMA as unknown as Record<string, unknown>,
      },
      store: false,
    });
  } catch (firstErr) {
    console.warn(
      '[scrap-prices] structured interaction retry without response_format:',
      firstErr instanceof Error ? firstErr.message : firstErr
    );
    await new Promise((r) => setTimeout(r, 600));
    interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: prompt,
      tools: [{ type: 'google_search' }],
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
    });
  }

  const rawText = extractInteractionText(interaction);
  if (!rawText) {
    throw new Error('고철 시세 응답이 비어 있습니다. 잠시 후 다시 조회해 주세요.');
  }

  const parsed = extractJsonObject(rawText);
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const rawById = new Map<string, Record<string, unknown>>();
  for (const entry of rawItems) {
    if (entry && typeof entry === 'object' && typeof (entry as { id?: unknown }).id === 'string') {
      rawById.set((entry as { id: string }).id, entry as Record<string, unknown>);
    }
  }

  const normalizedItems: ScrapPriceItem[] = [];
  for (const def of SCRAP_CATALOG) {
    const found = rawById.get(def.id);
    if (!found) continue;
    const price = Math.round(Number(found.pricePerKg));
    const prevRaw = Math.round(Number(found.previousPricePerKg));
    if (!Number.isFinite(price) || price <= 0) continue;
    const previousPricePerKg = Number.isFinite(prevRaw) && prevRaw > 0 ? prevRaw : price;
    const changeAmount = price - previousPricePerKg;
    const changePercent =
      previousPricePerKg > 0 ? Number(((changeAmount / previousPricePerKg) * 100).toFixed(1)) : 0;
    const note =
      typeof found.note === 'string' ? found.note.trim().slice(0, 60) : '';

    normalizedItems.push({
      ...def,
      pricePerKg: price,
      previousPricePerKg,
      changeAmount,
      changePercent,
      note,
    });
  }

  if (normalizedItems.length === 0) {
    throw new Error('품목별 고철 시세 데이터를 파싱하지 못했습니다. 잠시 후 다시 시도해 주세요.');
  }

  const sources = extractInteractionSources(interaction);

  const marketSummary =
    typeof parsed.marketSummary === 'string' && parsed.marketSummary.trim().length > 0
      ? parsed.marketSummary.trim().slice(0, 480)
      : `${dateKey} ${basisLabel} 기준 국내 철스크랩 및 비철금속(구리·알루미늄·스텐) 매입 시세입니다.`;

  return {
    dateKey,
    mode,
    basisLabel,
    updatedAtText: `${getKstTimestampText()} KST`,
    sourceType: 'live_search',
    marketSummary,
    items: normalizedItems,
    sources,
  };
}

function resolveSiteOrigin(req: express.Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && envUrl.startsWith('http')) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.get('host');
  if (host) {
    return `${proto}://${host}`;
  }
  return 'https://ais-pre-f5ttm5d2m2bjdat3uyyvuh-904587912718.us-east1.run.app';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  app.get('/robots.txt', (req, res) => {
    const origin = resolveSiteOrigin(req);
    res.type('text/plain; charset=utf-8').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        '',
        'User-agent: Yeti',
        'Allow: /',
        'Disallow: /api/',
        '',
        `Sitemap: ${origin}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const origin = escapeXml(resolveSiteOrigin(req));
    const lastmod = getKstDateKey();
    res.type('application/xml; charset=utf-8').send(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url>',
        `    <loc>${origin}/</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        '    <changefreq>daily</changefreq>',
        '    <priority>1.0</priority>',
        '  </url>',
        '</urlset>',
      ].join('\n')
    );
  });

  app.get('/rss.xml', (req, res) => {
    const origin = escapeXml(resolveSiteOrigin(req));
    const pubDate = new Date().toUTCString();
    res.type('application/rss+xml; charset=utf-8').send(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<rss version="2.0">',
        '  <channel>',
        '    <title>공단브릿지 — 시화유통상가·스틸랜드 현장 플랫폼</title>',
        `    <link>${origin}/</link>`,
        '    <description>시화유통상가·시화 스틸랜드·전국 유통상가 사업장 길찾기, 견적·성적서 PDF·팩스 발송, 용달·화물·공장이사, 매일 변동되는 고철·비철 스크랩 시세 플랫폼</description>',
        '    <language>ko</language>',
        '    <item>',
        '      <title>시화유통상가·스틸랜드·전국 유통상가 사업장 찾기 및 포트폴리오</title>',
        `      <link>${origin}/</link>`,
        '      <description>동·호수 카카오내비·구글지도 길찾기, 원터치 전화연결, 작업 포트폴리오, 견적서 및 시험성적서 PDF·이메일·팩스 발송 지원</description>',
        `      <pubDate>${pubDate}</pubDate>`,
        '    </item>',
        '    <item>',
        '      <title>매일 변동되는 품목별 고철·비철 스크랩 시세표 및 정산 계산기</title>',
        `      <link>${origin}/</link>`,
        '      <description>생철·중량·경량·선반설, 구리 A동·신주, 스텐 SUS304·알루미늄·초경 등 20개 품목 일일 시세와 kg·톤 정산 계산기 제공</description>',
        `      <pubDate>${pubDate}</pubDate>`,
        '    </item>',
        '    <item>',
        '      <title>용달·화물·공장이사(도비) 전문 업체 검색 및 즉시 연결</title>',
        `      <link>${origin}/</link>`,
        '      <description>화물 중량·규격에 맞는 1톤 용달·카고·윙바디·공장이사(도비) 업체 즉시 검색 및 전화·문자·운임 문의 연결</description>',
        `      <pubDate>${pubDate}</pubDate>`,
        '    </item>',
        '  </channel>',
        '</rss>',
      ].join('\n')
    );
  });

  app.get('/api/scrap-prices', async (req, res) => {
    const force = req.query.force === '1' || req.query.force === 'true';
    const mode: ScrapPriceMode = req.query.mode === 'today' ? 'today' : 'yesterday';
    const targetDateKey = mode === 'today' ? getKstDateKey() : getYesterdayKstDateKey();
    const cacheKey = `${mode}:${targetDateKey}`;

    const cached = cachedResults.get(cacheKey);
    if (!force && cached && cached.dateKey === targetDateKey && Date.now() < cached.expiresAt) {
      res.json(cached.data);
      return;
    }

    try {
      let pending = inFlightFetches.get(cacheKey);
      if (!pending || force) {
        pending = fetchLiveScrapPrices(targetDateKey, mode);
        inFlightFetches.set(cacheKey, pending);
      }
      const data = await pending;
      cachedResults.set(cacheKey, {
        dateKey: targetDateKey,
        expiresAt: Date.now() + CACHE_TTL_MS,
        data,
      });
      res.json(data);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : '고철 시세 조회 중 오류가 발생했습니다.';
      console.error('[scrap-prices] error:', message);
      res.status(502).json({ error: message });
    } finally {
      inFlightFetches.delete(cacheKey);
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      const naverCode = process.env.NAVER_SITE_VERIFICATION?.trim();
      const origin = resolveSiteOrigin(req);
      let html = fs.readFileSync(indexPath, 'utf-8');
      const injectedMeta: string[] = [
        `<link rel="canonical" href="${escapeXml(origin)}/" />`,
        `<meta property="og:url" content="${escapeXml(origin)}/" />`,
      ];
      if (naverCode && /^[a-zA-Z0-9_-]{8,128}$/.test(naverCode)) {
        injectedMeta.push(
          `<meta name="naver-site-verification" content="${naverCode}" />`
        );
      }
      html = html.replace('</head>', `    ${injectedMeta.join('\n    ')}\n  </head>`);
      res.type('text/html; charset=utf-8').send(html);
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`공단브릿지 server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
