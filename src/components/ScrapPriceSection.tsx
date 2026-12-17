import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  Calendar,
  Check,
  Copy,
  ExternalLink,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ScrapCategory,
  ScrapDailySnapshot,
  ScrapPriceItem,
  ScrapPriceSource,
} from '../types/sihwa';
import {
  getKstDateKey,
  getYesterdayKstDateKey,
  SCRAP_CATEGORIES,
} from '../data/scrapCatalog';
import { HorizontalScrollBar } from './HorizontalScrollBar';

interface ScrapPriceSectionProps {
  savedSnapshots: ScrapDailySnapshot[];
  liveSnapshot: ScrapDailySnapshot | null;
  loadingLive: boolean;
  liveError: string | null;
  isDeveloperAdmin: boolean;
  onFetchLivePrices: (force?: boolean, mode?: 'yesterday' | 'today') => Promise<void>;
  onSaveDailySnapshot: (payload: {
    dateKey: string;
    sourceType: 'live_search' | 'admin_manual';
    marketSummary: string;
    items: ScrapPriceItem[];
    sources: ScrapPriceSource[];
  }) => Promise<void>;
}

interface CalcRow {
  itemId: string;
  name: string;
  pricePerKg: number;
  weightValue: string;
  weightUnit: 'kg' | 'ton';
}

type SortKey = 'default' | 'gain' | 'drop' | 'price_desc';

const FEATURED_IDS = ['iron_saengcheol', 'copper_a', 'sus_304', 'al_sash'];

function formatDateKorean(dateKey: string): string {
  const parts = dateKey.split('-');
  if (parts.length !== 3) return dateKey;
  return `${parts[0]}.${parts[1]}.${parts[2]}`;
}

export const ScrapPriceSection: React.FC<ScrapPriceSectionProps> = ({
  savedSnapshots,
  liveSnapshot,
  loadingLive,
  liveError,
  isDeveloperAdmin,
  onFetchLivePrices,
  onSaveDailySnapshot,
}) => {
  const todayKey = useMemo(() => getKstDateKey(), []);
  const yesterdayKey = useMemo(() => getYesterdayKstDateKey(), []);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(yesterdayKey);
  const [unitMode, setUnitMode] = useState<'kg' | 'ton'>('kg');
  const [selectedCategory, setSelectedCategory] = useState<string>('전체');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('default');

  // Calculator state
  const [calcRows, setCalcRows] = useState<CalcRow[]>([]);
  const [copiedCalc, setCopiedCalc] = useState(false);

  // Admin editor state
  const [isAdminEditing, setIsAdminEditing] = useState(false);
  const [editSummary, setEditSummary] = useState('');
  const [editPrices, setEditPrices] = useState<Record<string, string>>({});
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [adminMessage, setAdminMessage] = useState<string | null>(null);

  // Determine available date options (yesterday default + today + saved historical dates)
  const snapshotByDate = useMemo(() => {
    const map = new Map<string, ScrapDailySnapshot>();
    for (const snap of savedSnapshots) {
      map.set(snap.dateKey, snap);
    }
    return map;
  }, [savedSnapshots]);

  const dateOptions = useMemo(() => {
    const set = new Set<string>([yesterdayKey, todayKey]);
    for (const snap of savedSnapshots) {
      set.add(snap.dateKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [yesterdayKey, todayKey, savedSnapshots]);

  const activeFetchMode: 'yesterday' | 'today' =
    selectedDateKey === todayKey ? 'today' : 'yesterday';

  // Active snapshot to display for selectedDateKey
  const activeSnapshot: ScrapDailySnapshot | null = useMemo(() => {
    const savedForSelected = snapshotByDate.get(selectedDateKey);
    if (savedForSelected && savedForSelected.sourceType === 'admin_manual') {
      return savedForSelected;
    }
    if (liveSnapshot && liveSnapshot.dateKey === selectedDateKey) {
      return liveSnapshot;
    }
    if (savedForSelected) {
      return savedForSelected;
    }
    return null;
  }, [selectedDateKey, snapshotByDate, liveSnapshot]);

  // Previous saved snapshot before selectedDateKey (for admin manual editing diff calculation)
  const previousSavedSnapshot = useMemo(() => {
    const older = savedSnapshots
      .filter((s) => s.dateKey < selectedDateKey)
      .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
    return older[0] || null;
  }, [savedSnapshots, selectedDateKey]);

  // Auto-fetch previous-day closing (or today if explicitly selected) when no snapshot exists yet
  useEffect(() => {
    const isLiveFetchableDate = selectedDateKey === yesterdayKey || selectedDateKey === todayKey;
    if (isLiveFetchableDate && !activeSnapshot && !loadingLive && !liveError) {
      void onFetchLivePrices(false, selectedDateKey === todayKey ? 'today' : 'yesterday');
    }
  }, [
    selectedDateKey,
    yesterdayKey,
    todayKey,
    activeSnapshot,
    loadingLive,
    liveError,
    onFetchLivePrices,
  ]);

  const items = useMemo(() => activeSnapshot?.items || [], [activeSnapshot]);

  const featuredItems = useMemo(() => {
    return FEATURED_IDS.map((id) => items.find((it) => it.id === id)).filter(
      (it): it is ScrapPriceItem => Boolean(it)
    );
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = items.filter((item) => {
      if (selectedCategory !== '전체' && item.category !== selectedCategory) return false;
      if (!q) return true;
      const hay = `${item.name} ${item.gradeSpec} ${item.category} ${item.note || ''}`.toLowerCase();
      return hay.includes(q);
    });

    if (sortBy === 'gain') {
      return [...list].sort((a, b) => b.changePercent - a.changePercent || b.changeAmount - a.changeAmount);
    }
    if (sortBy === 'drop') {
      return [...list].sort((a, b) => a.changePercent - b.changePercent || a.changeAmount - b.changeAmount);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.pricePerKg - a.pricePerKg);
    }
    return list;
  }, [items, selectedCategory, searchTerm, sortBy]);

  const multiplier = unitMode === 'ton' ? 1000 : 1;
  const unitLabel = unitMode === 'ton' ? '원/톤' : '원/kg';

  const handleAddToCalculator = (item: ScrapPriceItem) => {
    setCalcRows((prev) => {
      const exists = prev.find((r) => r.itemId === item.id);
      if (exists) {
        return prev.map((r) =>
          r.itemId === item.id ? { ...r, pricePerKg: item.pricePerKg } : r
        );
      }
      return [
        ...prev,
        {
          itemId: item.id,
          name: item.name,
          pricePerKg: item.pricePerKg,
          weightValue: item.category === '철스크랩' ? '1000' : '100',
          weightUnit: 'kg',
        },
      ];
    });
  };

  const calcTotals = useMemo(() => {
    let totalWeightKg = 0;
    let totalAmount = 0;
    const rows = calcRows.map((row) => {
      const numeric = Math.max(0, Number(row.weightValue) || 0);
      const weightKg = row.weightUnit === 'ton' ? numeric * 1000 : numeric;
      const subtotal = Math.round(weightKg * row.pricePerKg);
      totalWeightKg += weightKg;
      totalAmount += subtotal;
      return { ...row, weightKg, subtotal };
    });
    return { rows, totalWeightKg, totalAmount };
  }, [calcRows]);

  const handleCopyCalc = async () => {
    if (calcTotals.rows.length === 0) return;
    const lines = [
      `[공단브릿지 고철·스크랩 예상 정산표 (${formatDateKorean(selectedDateKey)} 기준)]`,
      ...calcTotals.rows.map(
        (r) =>
          `- ${r.name}: ${r.weightKg.toLocaleString('ko-KR')}kg × ${r.pricePerKg.toLocaleString('ko-KR')}원 = ${r.subtotal.toLocaleString('ko-KR')}원`
      ),
      `총 중량: ${calcTotals.totalWeightKg.toLocaleString('ko-KR')}kg (${(calcTotals.totalWeightKg / 1000).toFixed(2)}톤)`,
      `예상 합계: ${calcTotals.totalAmount.toLocaleString('ko-KR')}원 (현장 계근·선별 상태에 따라 변동 가능)`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedCalc(true);
      setTimeout(() => setCopiedCalc(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const openAdminEditor = () => {
    if (!activeSnapshot) return;
    setEditSummary(activeSnapshot.marketSummary);
    const map: Record<string, string> = {};
    for (const item of activeSnapshot.items) {
      map[item.id] = String(item.pricePerKg);
    }
    setEditPrices(map);
    setAdminMessage(null);
    setIsAdminEditing(true);
  };

  const handleSaveCurrentLiveToFirestore = async () => {
    if (!isDeveloperAdmin || !activeSnapshot) return;
    setSavingAdmin(true);
    setAdminMessage(null);
    try {
      await onSaveDailySnapshot({
        dateKey: activeSnapshot.dateKey,
        sourceType: activeSnapshot.sourceType,
        marketSummary: activeSnapshot.marketSummary,
        items: activeSnapshot.items,
        sources: activeSnapshot.sources,
      });
      setAdminMessage(`${formatDateKorean(activeSnapshot.dateKey)} 기준 시세가 DB에 저장·공지되었습니다.`);
    } catch (err) {
      setAdminMessage(err instanceof Error ? err.message : '저장 중 오류가 발생했습니다.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleSaveAdminManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isDeveloperAdmin || !activeSnapshot) return;
    setSavingAdmin(true);
    setAdminMessage(null);
    try {
      const prevMap = new Map<string, number>();
      if (previousSavedSnapshot) {
        for (const p of previousSavedSnapshot.items) {
          prevMap.set(p.id, p.pricePerKg);
        }
      }
      const nextItems: ScrapPriceItem[] = activeSnapshot.items.map((item) => {
        const edited = Math.round(Number(editPrices[item.id]));
        const nextPrice = Number.isFinite(edited) && edited > 0 ? edited : item.pricePerKg;
        const prevPrice = prevMap.get(item.id) ?? item.previousPricePerKg ?? nextPrice;
        const changeAmount = nextPrice - prevPrice;
        const changePercent =
          prevPrice > 0 ? Number(((changeAmount / prevPrice) * 100).toFixed(1)) : 0;
        return {
          ...item,
          pricePerKg: nextPrice,
          previousPricePerKg: prevPrice,
          changeAmount,
          changePercent,
        };
      });

      await onSaveDailySnapshot({
        dateKey: selectedDateKey,
        sourceType: 'admin_manual',
        marketSummary: editSummary.trim().slice(0, 480) || activeSnapshot.marketSummary,
        items: nextItems,
        sources: activeSnapshot.sources || [],
      });
      setIsAdminEditing(false);
      setAdminMessage(`${formatDateKorean(selectedDateKey)} 관리자 확정 단가가 반영되었습니다.`);
    } catch (err) {
      setAdminMessage(err instanceof Error ? err.message : '단가 저장 중 오류가 발생했습니다.');
    } finally {
      setSavingAdmin(false);
    }
  };

  const renderChangeCell = (item: ScrapPriceItem) => {
    const diff = item.changeAmount * multiplier;
    if (item.changeAmount > 0) {
      return (
        <span className="inline-flex items-center justify-end gap-1 font-mono-num text-xs font-bold text-red-600 whitespace-nowrap">
          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
          +{diff.toLocaleString('ko-KR')}원 ({item.changePercent > 0 ? `+${item.changePercent}%` : `${item.changePercent}%`})
        </span>
      );
    }
    if (item.changeAmount < 0) {
      return (
        <span className="inline-flex items-center justify-end gap-1 font-mono-num text-xs font-bold text-blue-700 whitespace-nowrap">
          <ArrowDownRight className="w-3.5 h-3.5 shrink-0" />
          {diff.toLocaleString('ko-KR')}원 ({item.changePercent}%)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center justify-end gap-1 font-mono-num text-xs font-medium text-slate-500 whitespace-nowrap">
        <Minus className="w-3 h-3 shrink-0" />
        보합 0원
      </span>
    );
  };

  return (
    <section className="space-y-4 sm:space-y-5">
      {/* Top Control & Daily Market Brief Card */}
      <div className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-bold text-blue-700">고철·비철 스크랩 시세</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num font-semibold text-slate-700">
                {formatDateKorean(selectedDateKey)} 기준
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-emerald-700">
                {activeSnapshot?.sourceType === 'admin_manual'
                  ? '공단 관리자 확정 단가'
                  : selectedDateKey === yesterdayKey
                  ? '전일 마감 확정 기준'
                  : selectedDateKey === todayKey
                  ? '당일 시세 조회'
                  : '저장된 시세 기록'}
              </span>
              {activeSnapshot?.updatedAtText && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{activeSnapshot.updatedAtText}</span>
                </>
              )}
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-950 leading-snug break-keep">
              전일 마감 기준 품목별 고철·구리·스텐·알루미늄 시세표
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Basis Mode Switcher: 전일 마감 (기본) vs 오늘 시세 */}
            <div
              role="group"
              aria-label="시세 기준 선택"
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200/80"
            >
              <button
                type="button"
                disabled={loadingLive}
                onClick={() => {
                  setSelectedDateKey(yesterdayKey);
                  setIsAdminEditing(false);
                  void onFetchLivePrices(false, 'yesterday');
                }}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  selectedDateKey === yesterdayKey
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                전일 마감 (기본)
              </button>
              <button
                type="button"
                disabled={loadingLive}
                onClick={() => {
                  setSelectedDateKey(todayKey);
                  setIsAdminEditing(false);
                  void onFetchLivePrices(false, 'today');
                }}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  selectedDateKey === todayKey
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                오늘 시세
              </button>
            </div>

            {/* Date History Selector */}
            {dateOptions.length > 2 && (
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[38px] bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-800">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <select
                  aria-label="시세 기준일 선택"
                  value={selectedDateKey}
                  onChange={(e) => {
                    setSelectedDateKey(e.target.value);
                    setIsAdminEditing(false);
                  }}
                  className="bg-transparent font-mono-num focus:outline-none cursor-pointer"
                >
                  {dateOptions.map((d) => (
                    <option key={d} value={d}>
                      {formatDateKorean(d)}{' '}
                      {d === yesterdayKey ? '(전일 마감)' : d === todayKey ? '(오늘)' : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Unit Segmented Control */}
            <div
              role="group"
              aria-label="단가 기준 단위"
              className="inline-flex items-center p-0.5 bg-slate-100 rounded-xl border border-slate-200/80"
            >
              <button
                type="button"
                onClick={() => setUnitMode('kg')}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  unitMode === 'kg'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                원 / kg
              </button>
              <button
                type="button"
                onClick={() => setUnitMode('ton')}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  unitMode === 'ton'
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                원 / 톤
              </button>
            </div>

            {/* Force Refresh Current Basis */}
            <button
              type="button"
              disabled={loadingLive}
              onClick={() => {
                const targetMode = selectedDateKey === todayKey ? 'today' : 'yesterday';
                if (selectedDateKey !== todayKey && selectedDateKey !== yesterdayKey) {
                  setSelectedDateKey(yesterdayKey);
                }
                void onFetchLivePrices(true, targetMode);
              }}
              className="px-3.5 py-2 min-h-[38px] text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`} />
              {loadingLive ? '조회 중...' : '새로고침'}
            </button>
          </div>
        </div>

        {/* Market Brief & Sources */}
        {activeSnapshot && (
          <div className="space-y-2.5">
            <p className="text-sm text-slate-700 leading-relaxed break-keep">
              {activeSnapshot.marketSummary}
            </p>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
              <span className="break-keep">
                ※ 오류 없이 안정적인 확인을 위해 <strong className="text-slate-700">전일 마감 시세</strong>를 기본 제공하며, 실제 매입가는 물량·선별·운반 조건에 따라 달라질 수 있습니다.
              </span>
              {activeSnapshot.sources && activeSnapshot.sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-slate-600">참고 출처:</span>
                  {activeSnapshot.sources.slice(0, 4).map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-blue-700 hover:underline underline-offset-2 max-w-[180px] truncate"
                    >
                      <span className="truncate">{src.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Admin Quick Bar */}
        {isDeveloperAdmin && activeSnapshot && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-slate-600">
              <strong className="text-slate-900">관리자 시세 관리:</strong> 조회된 기준일 시세를 DB에 확정 저장하거나 공단 기준 단가로 직접 수정할 수 있습니다.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={savingAdmin}
                onClick={() => void handleSaveCurrentLiveToFirestore()}
                className="px-3 py-1.5 min-h-[34px] text-xs font-semibold border border-slate-300 bg-white text-slate-800 rounded-lg hover:bg-slate-50 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5 text-blue-700" />
                기준일 시세 기록 저장
              </button>
              <button
                type="button"
                onClick={() => (isAdminEditing ? setIsAdminEditing(false) : openAdminEditor())}
                className="px-3 py-1.5 min-h-[34px] text-xs font-semibold bg-slate-900 text-white rounded-lg hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                {isAdminEditing ? '수정 닫기' : '단가 직접 수정'}
              </button>
            </div>
          </div>
        )}

        {adminMessage && (
          <div className="text-xs font-medium text-blue-800 bg-blue-50 border border-blue-200 rounded-xl px-3.5 py-2.5">
            {adminMessage}
          </div>
        )}
      </div>

      {/* Error State (Never masked with fake prices; offers saved history fallback if available) */}
      {liveError && !activeSnapshot && (
        <div className="bg-white border border-red-200 rounded-2xl p-6 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-slate-950">
              {activeFetchMode === 'yesterday'
                ? '전일 마감 고철 시세를 불러오지 못했습니다'
                : '오늘 고철 시세를 불러오지 못했습니다'}
            </h3>
            <p className="text-xs text-slate-600 max-w-md mx-auto break-keep">{liveError}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void onFetchLivePrices(true, activeFetchMode)}
              className="px-4 py-2 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              다시 조회하기
            </button>
            {savedSnapshots.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(savedSnapshots[0].dateKey)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 text-slate-700 rounded-xl hover:bg-slate-50"
              >
                최근 저장 시세 ({formatDateKorean(savedSnapshots[0].dateKey)}) 보기
              </button>
            )}
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loadingLive && !activeSnapshot && (
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
            <RefreshCw className="w-4 h-4 animate-spin" />
            <span>
              {activeFetchMode === 'yesterday'
                ? `전일 마감(${formatDateKorean(yesterdayKey)}) 국내 철스크랩 및 비철금속 시세를 조회하고 있습니다...`
                : `오늘(${formatDateKorean(todayKey)}) 국내 철스크랩 및 비철금속 시세를 조회하고 있습니다...`}
            </span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div key={idx} className="h-24 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
          <div className="space-y-2 pt-2">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="h-11 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        </div>
      )}

      {/* Main Content When Prices Are Loaded */}
      {activeSnapshot && (
        <>
          {/* 4-Column Benchmark Strip */}
          {featuredItems.length > 0 && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              {featuredItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAddToCalculator(item)}
                  className="text-left bg-white border border-slate-200/90 hover:border-blue-500 rounded-2xl p-3.5 sm:p-4 transition-colors space-y-1.5 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-700 truncate">{item.name}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{item.category}</span>
                  </div>
                  <div className="text-lg sm:text-xl font-bold font-mono-num text-slate-950 tracking-tight">
                    {(item.pricePerKg * multiplier).toLocaleString('ko-KR')}
                    <span className="text-xs font-medium text-slate-500 ml-1">{unitLabel}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1 pt-0.5">
                    {renderChangeCell(item)}
                    <span className="text-[11px] font-semibold text-blue-700 shrink-0">+ 계산</span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Admin Inline Price Editor */}
          {isDeveloperAdmin && isAdminEditing && (
            <form
              onSubmit={handleSaveAdminManual}
              className="bg-white border border-slate-300 rounded-2xl p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-950">
                    {formatDateKorean(selectedDateKey)} 관리자 단가 직접 입력 (원/kg)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    저장 시 전일 기록 대비 등락폭이 자동 계산되어 모든 사용자에게 표시됩니다.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAdminEditing(false)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  오늘 시황 요약 문구
                </label>
                <input
                  type="text"
                  maxLength={480}
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {activeSnapshot.items.map((item) => (
                  <div key={item.id} className="border border-slate-200 rounded-xl p-2.5 space-y-1">
                    <label className="block text-xs font-semibold text-slate-800 truncate">
                      {item.name}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={editPrices[item.id] ?? String(item.pricePerKg)}
                        onChange={(e) =>
                          setEditPrices((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono-num border border-slate-200 rounded-lg"
                      />
                      <span className="text-xs text-slate-500 shrink-0">원/kg</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsAdminEditing(false)}
                  className="px-4 py-2 text-xs font-semibold border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="px-4 py-2 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingAdmin ? '저장 중...' : '확정 단가 저장·공지'}
                </button>
              </div>
            </form>
          )}

          {/* Main Workspace Grid: Itemized Table (Left 8 cols) + Payout Calculator (Right 4 cols) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-start">
            {/* Itemized Scrap Price Table */}
            <div className="xl:col-span-8 bg-white border border-slate-200/90 rounded-2xl overflow-hidden min-w-0">
              {/* Filter & Search Toolbar */}
              <div className="p-4 border-b border-slate-100 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="품목·규격 검색 (생철, 중량, A동, 신주, 스텐, 알루미늄, 초경...)"
                      className="w-full min-h-[40px] pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
                    />
                    {searchTerm && (
                      <button
                        type="button"
                        onClick={() => setSearchTerm('')}
                        aria-label="검색어 지우기"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <select
                    aria-label="시세 정렬 기준"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortKey)}
                    className="min-h-[40px] px-3 py-2 text-xs font-semibold bg-white border border-slate-200 rounded-xl text-slate-800 shrink-0"
                  >
                    <option value="default">기본 품목순</option>
                    <option value="gain">상승폭 큰 순</option>
                    <option value="drop">하락폭 큰 순</option>
                    <option value="price_desc">단가 높은 순</option>
                  </select>
                </div>

                <HorizontalScrollBar ariaLabel="고철 품목 분류 필터" contentClassName="gap-1.5">
                  {(['전체', ...SCRAP_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                        selectedCategory === cat
                          ? 'bg-slate-950 text-white'
                          : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </HorizontalScrollBar>
              </div>

              {/* Desktop High-Density Table */}
              {filteredItems.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-800">조건에 맞는 고철 품목이 없습니다.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedCategory('전체');
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
                  >
                    필터 초기화
                  </button>
                </div>
              ) : (
                <>
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50/80 text-[12px] font-semibold text-slate-600">
                          <th className="py-2.5 pl-4 pr-3">품목 / 현장 규격</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">전일 ({unitLabel})</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">오늘 시세 ({unitLabel})</th>
                          <th className="py-2.5 px-3 text-right whitespace-nowrap">전일 대비</th>
                          <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">정산</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {filteredItems.map((item) => {
                          const inCalc = calcRows.some((r) => r.itemId === item.id);
                          return (
                            <tr
                              key={item.id}
                              className="hover:bg-slate-50/80 transition-colors"
                            >
                              <td className="py-3 pl-4 pr-3">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-950">{item.name}</span>
                                  <span className="text-xs text-slate-400">· {item.category}</span>
                                </div>
                                <div className="text-xs text-slate-500 mt-0.5">
                                  {item.gradeSpec}
                                  {item.note ? ` · ${item.note}` : ''}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right font-mono-num text-xs text-slate-500 whitespace-nowrap">
                                {(item.previousPricePerKg * multiplier).toLocaleString('ko-KR')}원
                              </td>
                              <td className="py-3 px-3 text-right font-mono-num font-bold text-slate-950 whitespace-nowrap">
                                {(item.pricePerKg * multiplier).toLocaleString('ko-KR')}원
                              </td>
                              <td className="py-3 px-3 text-right whitespace-nowrap">
                                {renderChangeCell(item)}
                              </td>
                              <td className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleAddToCalculator(item)}
                                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors inline-flex items-center gap-1 whitespace-nowrap ${
                                    inCalc
                                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                  }`}
                                >
                                  {inCalc ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                                  {inCalc ? '담김' : '계산'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Scannable Row List */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {filteredItems.map((item) => {
                      const inCalc = calcRows.some((r) => r.itemId === item.id);
                      return (
                        <div key={item.id} className="p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs text-slate-500">{item.category}</div>
                              <div className="text-sm font-bold text-slate-950 leading-snug">
                                {item.name}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 break-keep">
                                {item.gradeSpec}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-base font-bold font-mono-num text-slate-950">
                                {(item.pricePerKg * multiplier).toLocaleString('ko-KR')}
                                <span className="text-[11px] font-medium text-slate-500 ml-0.5">
                                  {unitLabel}
                                </span>
                              </div>
                              <div className="mt-0.5">{renderChangeCell(item)}</div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1 text-xs text-slate-500">
                            <span className="font-mono-num">
                              전일 {(item.previousPricePerKg * multiplier).toLocaleString('ko-KR')}원
                              {item.note ? ` · ${item.note}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleAddToCalculator(item)}
                              className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg border inline-flex items-center gap-1 shrink-0 ${
                                inCalc
                                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                                  : 'border-slate-200 bg-white text-slate-800'
                              }`}
                            >
                              {inCalc ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                              {inCalc ? '계산기에 담김' : '정산 담기'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Interactive Scrap Payout Calculator */}
            <aside className="xl:col-span-4 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-950 flex items-center gap-1.5">
                    <Calculator className="w-4 h-4 text-blue-700 shrink-0" />
                    고철 예상 정산 계산기
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    왼쪽 시세표에서 품목을 담아 매각 예상 금액을 계산합니다.
                  </p>
                </div>
                {calcRows.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCalcRows([])}
                    className="text-xs font-medium text-slate-500 hover:text-red-600 shrink-0"
                  >
                    전체 비우기
                  </button>
                )}
              </div>

              {/* Quick Item Adder */}
              <div className="flex items-center gap-2">
                <select
                  aria-label="계산기에 추가할 고철 품목"
                  defaultValue=""
                  onChange={(e) => {
                    const target = items.find((it) => it.id === e.target.value);
                    if (target) handleAddToCalculator(target);
                    e.target.value = '';
                  }}
                  className="flex-1 min-w-0 min-h-[40px] px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl text-slate-800"
                >
                  <option value="">+ 품목 선택해서 계산기에 추가...</option>
                  {SCRAP_CATEGORIES.map((cat: ScrapCategory) => (
                    <optgroup key={cat} label={cat}>
                      {items
                        .filter((it) => it.category === cat)
                        .map((it) => (
                          <option key={it.id} value={it.id}>
                            {it.name} ({it.pricePerKg.toLocaleString('ko-KR')}원/kg)
                          </option>
                        ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              {calcTotals.rows.length === 0 ? (
                <div className="py-8 px-4 text-center border border-dashed border-slate-200 rounded-xl space-y-1.5">
                  <p className="text-xs font-semibold text-slate-700">담긴 고철 품목이 없습니다</p>
                  <p className="text-[11px] text-slate-500 break-keep">
                    시세표에서 원하는 품목의 [계산] 버튼을 누르면 중량별 매각 예상 금액을 바로 합산할 수 있습니다.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {calcTotals.rows.map((row) => (
                    <div
                      key={row.itemId}
                      className="border border-slate-200 rounded-xl p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 truncate">{row.name}</div>
                          <div className="text-[11px] font-mono-num text-slate-500">
                            {row.pricePerKg.toLocaleString('ko-KR')}원/kg
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCalcRows((prev) => prev.filter((r) => r.itemId !== row.itemId))
                          }
                          aria-label={`${row.name} 삭제`}
                          className="p-1 text-slate-400 hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={row.weightValue}
                          onChange={(e) =>
                            setCalcRows((prev) =>
                              prev.map((r) =>
                                r.itemId === row.itemId
                                  ? { ...r, weightValue: e.target.value }
                                  : r
                              )
                            )
                          }
                          className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-mono-num border border-slate-200 rounded-lg"
                        />
                        <select
                          value={row.weightUnit}
                          onChange={(e) =>
                            setCalcRows((prev) =>
                              prev.map((r) =>
                                r.itemId === row.itemId
                                  ? { ...r, weightUnit: e.target.value as 'kg' | 'ton' }
                                  : r
                              )
                            )
                          }
                          className="px-2 py-1.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg"
                        >
                          <option value="kg">kg</option>
                          <option value="ton">톤</option>
                        </select>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                        <span className="text-slate-500 font-mono-num">
                          환산 {row.weightKg.toLocaleString('ko-KR')}kg
                        </span>
                        <span className="font-bold font-mono-num text-slate-950">
                          ₩{row.subtotal.toLocaleString('ko-KR')}
                        </span>
                      </div>
                    </div>
                  ))}

                  <div className="bg-slate-950 text-white rounded-xl p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs text-slate-300 font-mono-num">
                      <span>총 중량 합계</span>
                      <span>
                        {calcTotals.totalWeightKg.toLocaleString('ko-KR')}kg (
                        {(calcTotals.totalWeightKg / 1000).toFixed(2)}톤)
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between pt-2 border-t border-slate-800">
                      <span className="text-xs font-semibold text-slate-200">예상 정산 금액</span>
                      <span className="text-xl font-bold font-mono-num text-amber-400">
                        ₩{calcTotals.totalAmount.toLocaleString('ko-KR')}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyCalc()}
                    className="w-full min-h-[42px] py-2.5 text-xs font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 transition-colors flex items-center justify-center gap-1.5"
                  >
                    {copiedCalc ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCalc ? '정산 내역이 복사되었습니다' : '예상 정산 내역 복사하기'}
                  </button>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </section>
  );
};
