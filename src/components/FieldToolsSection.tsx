import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquareText,
  Navigation,
  Package,
  PhoneCall,
  Plus,
  Search,
  Send,
  Truck,
  X,
} from 'lucide-react';
import type {
  Business,
  CargoInquiry,
  CargoOperatorType,
  FieldRequest,
  RegionKey,
} from '../types/sihwa';
import {
  CARGO_VEHICLE_PRESETS,
  getZonesForRegion,
  isCargoCategory,
  REGION_OPTIONS,
} from '../data/sihwaSeed';
import {
  buildGoogleMapsLink,
  buildKakaoNaviLink,
  normalizeTelHref,
} from '../utils/pdfGenerator';
import { HorizontalScrollBar } from './HorizontalScrollBar';

interface FieldToolsSectionProps {
  fieldRequests: FieldRequest[];
  cargoBusinesses: Business[];
  myBusinesses: Business[];
  sentCargoInquiries: CargoInquiry[];
  receivedCargoInquiries: CargoInquiry[];
  cargoPartner: boolean;
  currentUserId: string | null;
  currentUserName: string;
  userCompanyName: string;
  userPhone: string;
  onCreateFieldRequest: (
    payload: Omit<FieldRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status'>
  ) => Promise<void>;
  onMarkFieldMatched: (requestId: string) => Promise<void>;
  onCreateCargoInquiry: (
    payload: Omit<
      CargoInquiry,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status' | 'quotedPrice' | 'operatorReply'
    >
  ) => Promise<void>;
  onReplyCargoInquiry: (
    inquiryId: string,
    quotedPrice: number,
    operatorReply: string
  ) => Promise<void>;
  onConfirmCargoInquiry: (inquiryId: string) => Promise<void>;
  onRequireSignIn: () => void;
}

type DimensionUnit = 'cm' | 'mm';
type LoadingMethod =
  | '지게차 상·하차'
  | '수작업(인력)'
  | '리프트 차량 필요'
  | '크레인·호이스트'
  | '공장 설비·기계 이전(도비)';
type CargoBoardTab = 'search' | 'sent' | 'received';

interface SearchableOperator {
  id: string;
  source: 'dispatch' | 'directory';
  ownerId: string;
  companyName: string;
  requestType: CargoOperatorType;
  vehicleSpec: string;
  title: string;
  description: string;
  region: string;
  zone: string;
  dongHosu: string;
  phone: string;
  urgent: boolean;
  status: 'open' | 'matched';
  isSample?: boolean;
}

export const FieldToolsSection: React.FC<FieldToolsSectionProps> = ({
  fieldRequests,
  cargoBusinesses,
  myBusinesses,
  sentCargoInquiries,
  receivedCargoInquiries,
  cargoPartner,
  currentUserId,
  currentUserName,
  userCompanyName,
  userPhone,
  onCreateFieldRequest,
  onMarkFieldMatched,
  onCreateCargoInquiry,
  onReplyCargoInquiry,
  onConfirmCargoInquiry,
  onRequireSignIn,
}) => {
  const myCargoBusinesses = useMemo(
    () => myBusinesses.filter((b) => isCargoCategory(b.category)),
    [myBusinesses]
  );

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchPanelRef = useRef<HTMLDivElement | null>(null);

  // Cargo Board Tab & Search Filters
  const [boardTab, setBoardTab] = useState<CargoBoardTab>('search');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'전체' | CargoOperatorType>('전체');
  const [filterRegion, setFilterRegion] = useState<string>('전체');
  const [specGuideNotice, setSpecGuideNotice] = useState(false);

  // Operator Registration Form Panel (collapsed by default)
  const [showOperatorForm, setShowOperatorForm] = useState(false);
  const [reqType, setReqType] = useState<CargoOperatorType>('용달차 업체');
  const [vehicleSpec, setVehicleSpec] = useState<string>(CARGO_VEHICLE_PRESETS['용달차 업체'][0]);
  const [companyName, setCompanyName] = useState(myCargoBusinesses[0]?.name || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [region, setRegion] = useState<RegionKey>(
    (myCargoBusinesses[0]?.region as RegionKey) || REGION_OPTIONS[0]
  );
  const [zone, setZone] = useState<string>(
    myCargoBusinesses[0]?.zone || getZonesForRegion(REGION_OPTIONS[0])[0]
  );
  const [dongHosu, setDongHosu] = useState('');
  const [phone, setPhone] = useState(myCargoBusinesses[0]?.phone || userPhone || '');
  const [urgent, setUrgent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sosFeedback, setSosFeedback] = useState<string | null>(null);

  // Step 1: Cargo Load Spec States (화물 중량 · 길이 · 폭 · 높이 제원표)
  const [cargoItemName, setCargoItemName] = useState('기계부품 / 파렛트 화물');
  const [totalWeightKg, setTotalWeightKg] = useState(650);
  const [dimUnit, setDimUnit] = useState<DimensionUnit>('cm');
  const [lengthVal, setLengthVal] = useState(120);
  const [widthVal, setWidthVal] = useState(100);
  const [heightVal, setHeightVal] = useState(90);
  const [packageCount, setPackageCount] = useState('1 파렛트');
  const [originPlace, setOriginPlace] = useState('시화유통상가');
  const [destPlace, setDestPlace] = useState('');
  const [loadingMethod, setLoadingMethod] = useState<LoadingMethod>('지게차 상·하차');

  // Step 2: Direct Inquiry Modal/Inline State
  const [inquiryTarget, setInquiryTarget] = useState<SearchableOperator | null>(null);
  const [inquirySenderName, setInquirySenderName] = useState(
    userCompanyName || currentUserName || ''
  );
  const [inquirySenderPhone, setInquirySenderPhone] = useState(userPhone || '');
  const [inquiryNotes, setInquiryNotes] = useState('');
  const [inquirySending, setInquirySending] = useState(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<string | null>(null);

  // Operator Reply States for Received Inquiries
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { price: string; message: string }>
  >({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  const zoneOptions = useMemo(() => getZonesForRegion(region), [region]);

  const cargoSummary = useMemo(() => {
    const factorToMm = dimUnit === 'cm' ? 10 : 1;
    const lengthMm = Math.max(0, lengthVal) * factorToMm;
    const widthMm = Math.max(0, widthVal) * factorToMm;
    const heightMm = Math.max(0, heightVal) * factorToMm;
    const weight = Math.max(0, totalWeightKg);

    let recommendedVehicle = '1톤 카고 (표준 적재)';
    let filterTarget: CargoOperatorType = '용달차 업체';

    if (
      loadingMethod === '공장 설비·기계 이전(도비)' ||
      /공장이사|설비이전|기계이전|도비|이설/.test(cargoItemName)
    ) {
      recommendedVehicle = '공장이사 · 중량물 설비 이전 전문';
      filterTarget = '공장이사 업체';
    } else if (
      weight <= 350 &&
      lengthMm <= 1600 &&
      widthMm <= 1100 &&
      heightMm <= 1100 &&
      loadingMethod !== '리프트 차량 필요'
    ) {
      recommendedVehicle = '다마스 / 라보 (소형 급송)';
      filterTarget = '용달차 업체';
    } else if (weight <= 1100 && lengthMm <= 2800 && widthMm <= 1600) {
      recommendedVehicle =
        loadingMethod === '리프트 차량 필요'
          ? '1톤 리프트 용달'
          : lengthMm > 2300
          ? '1톤 장축 카고 (적재함 길이 확인)'
          : '1톤 카고 (일반 용달)';
      filterTarget = '용달차 업체';
    } else if (weight <= 2500 && lengthMm <= 4300 && widthMm <= 1900) {
      recommendedVehicle = '1.4톤 ~ 2.5톤 화물차';
      filterTarget = '화물차 업체';
    } else if (weight <= 5000 && lengthMm <= 6200 && widthMm <= 2300) {
      recommendedVehicle = '3.5톤 ~ 5톤 카고·윙바디';
      filterTarget = '화물차 업체';
    } else {
      recommendedVehicle = '5톤 이상 대형 화물 / 츄레라';
      filterTarget = '화물차 업체';
    }

    const lengthM = (lengthMm / 1000).toFixed(2);
    const widthM = (widthMm / 1000).toFixed(2);
    const heightM = (heightMm / 1000).toFixed(2);
    const tons = (weight / 1000).toFixed(2);
    const dimensionsText = `${lengthVal}×${widthVal}×${heightVal}${dimUnit} (${lengthM}m×${widthM}m×${heightM}m)`;

    const routeText = destPlace.trim()
      ? `${originPlace.trim() || '출발지 미정'} → ${destPlace.trim()}`
      : originPlace.trim() || '시화유통상가 출발';

    const messageText = [
      `[용달·화물 운임 문의]`,
      `품목: ${cargoItemName.trim() || '화물'} (${packageCount.trim() || '1건'})`,
      `총 중량: ${weight.toLocaleString('ko-KR')}kg (${tons}톤)`,
      `제품 규격(L×W×H): ${dimensionsText}`,
      `상·하차: ${loadingMethod}`,
      `운송 구간: ${routeText}`,
      `예상 필요 차량: ${recommendedVehicle}`,
    ].join('\n');

    return {
      weight,
      tons,
      lengthM,
      widthM,
      heightM,
      dimensionsText,
      recommendedVehicle,
      filterTarget,
      messageText,
    };
  }, [
    cargoItemName,
    totalWeightKg,
    dimUnit,
    lengthVal,
    widthVal,
    heightVal,
    packageCount,
    originPlace,
    destPlace,
    loadingMethod,
  ]);

  // Combine field_requests + directory businesses registered as '용달·물류'
  const searchableOperators = useMemo<SearchableOperator[]>(() => {
    const dispatchOps: SearchableOperator[] = fieldRequests.map((r) => ({
      id: r.id,
      source: 'dispatch',
      ownerId: r.ownerId,
      companyName: r.companyName,
      requestType: r.requestType,
      vehicleSpec: r.vehicleSpec || '',
      title: r.title,
      description: r.description || '',
      region: r.region || '시화유통상가',
      zone: r.zone || '',
      dongHosu: r.dongHosu || '',
      phone: r.phone,
      urgent: r.urgent,
      status: r.status,
      isSample: r.isSample,
    }));

    const existingKeys = new Set(
      dispatchOps.map((op) => `${op.ownerId}_${op.companyName.trim().toLowerCase()}`)
    );

    const directoryOps: SearchableOperator[] = cargoBusinesses
      .filter((b) => !existingKeys.has(`${b.ownerId}_${b.name.trim().toLowerCase()}`))
      .map((b) => ({
        id: b.id,
        source: 'directory',
        ownerId: b.ownerId,
        companyName: b.name,
        requestType:
          b.equipment && /공장이사|이사|이전|도비|이설/.test(b.equipment)
            ? '공장이사 업체'
            : b.equipment && b.equipment.includes('화물')
            ? '화물차 업체'
            : '용달차 업체',
        vehicleSpec: b.equipment || '용달·화물·공장이사 전문 업체',
        title: `${b.name} (${b.zone} ${b.dong} ${b.hosu})`,
        description: b.hours ? `영업시간 ${b.hours}` : '용달·화물·공장이사 운송 및 배차 문의 가능',
        region: b.region || '시화유통상가',
        zone: b.zone,
        dongHosu: `${b.dong} ${b.hosu}`.trim(),
        phone: b.phone,
        urgent: b.sameDayReady,
        status: 'open',
        isSample: b.isSample,
      }));

    return [...dispatchOps, ...directoryOps];
  }, [fieldRequests, cargoBusinesses]);

  const filteredOperators = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return searchableOperators.filter((op) => {
      if (filterType !== '전체' && op.requestType !== filterType) return false;
      if (filterRegion !== '전체' && op.region !== filterRegion) return false;
      if (!q) return true;
      const hay = [
        op.companyName,
        op.requestType,
        op.vehicleSpec,
        op.title,
        op.description,
        op.region,
        op.zone,
        op.dongHosu,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [searchableOperators, filterType, filterRegion, searchTerm]);

  const recommendedOperatorCount = useMemo(
    () =>
      searchableOperators.filter(
        (op) => op.requestType === cargoSummary.filterTarget && op.status !== 'matched'
      ).length,
    [searchableOperators, cargoSummary.filterTarget]
  );

  const handleSearchOperatorsWithSpec = () => {
    setBoardTab('search');
    const exactMatchExists = searchableOperators.some(
      (op) => op.requestType === cargoSummary.filterTarget
    );
    setFilterType(exactMatchExists ? cargoSummary.filterTarget : '전체');
    setSpecGuideNotice(true);
    searchPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 250);
  };

  const handleUnitChange = (nextUnit: DimensionUnit) => {
    if (nextUnit === dimUnit) return;
    if (nextUnit === 'mm' && dimUnit === 'cm') {
      setLengthVal((v) => Math.round(v * 10));
      setWidthVal((v) => Math.round(v * 10));
      setHeightVal((v) => Math.round(v * 10));
    } else if (nextUnit === 'cm' && dimUnit === 'mm') {
      setLengthVal((v) => Math.round(v / 10));
      setWidthVal((v) => Math.round(v / 10));
      setHeightVal((v) => Math.round(v / 10));
    }
    setDimUnit(nextUnit);
  };

  const handleSelectCargoBusiness = (bizId: string) => {
    const found = myCargoBusinesses.find((b) => b.id === bizId);
    if (!found) return;
    setCompanyName(found.name);
    const nextRegion = (found.region as RegionKey) || REGION_OPTIONS[0];
    setRegion(nextRegion);
    setZone(found.zone || getZonesForRegion(nextRegion)[0]);
    setDongHosu(`${found.dong} ${found.hosu}`.trim());
    setPhone(found.phone);
  };

  const handleSosSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    const nonCargoMatch = myBusinesses.find(
      (b) =>
        !isCargoCategory(b.category) &&
        b.name.trim().toLowerCase() === companyName.trim().toLowerCase()
    );
    if (nonCargoMatch) {
      setSosFeedback(
        `'${nonCargoMatch.name}'은(는) '${nonCargoMatch.category}' 업종으로 등록되어 있습니다. 용달·화물·공장이사 등록에는 해당 전문 업체만 등록할 수 있습니다.`
      );
      return;
    }
    if (!companyName.trim() || !title.trim() || phone.trim().length < 7) {
      setSosFeedback('용달·화물·공장이사 업체명, 배차·이전 안내 제목, 연락처를 정확히 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    setSosFeedback(null);
    try {
      await onCreateFieldRequest({
        companyName: companyName.trim().slice(0, 100),
        requestType: reqType,
        vehicleSpec: vehicleSpec.trim().slice(0, 80),
        title: title.trim().slice(0, 100),
        description: description.trim().slice(0, 400),
        region: region.slice(0, 60),
        zone: zone.slice(0, 60),
        dongHosu: dongHosu.trim().slice(0, 60),
        phone: phone.trim().slice(0, 30),
        urgent,
        monthlyFee: 0,
      });
      setTitle('');
      setDescription('');
      setSosFeedback('용달·화물·공장이사 전문 업체가 무료로 등록되었습니다.');
    } catch (err) {
      setSosFeedback(err instanceof Error ? err.message : '등록 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const openInquiryDrawer = (op: SearchableOperator) => {
    if (!currentUserId) {
      onRequireSignIn();
      return;
    }
    setInquiryTarget(op);
    if (!inquirySenderName) {
      setInquirySenderName(userCompanyName || currentUserName || '문의 고객');
    }
    if (!inquirySenderPhone && userPhone) {
      setInquirySenderPhone(userPhone);
    }
    setInquiryFeedback(null);
  };

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserId || !inquiryTarget) {
      onRequireSignIn();
      return;
    }
    if (!inquirySenderName.trim() || inquirySenderPhone.trim().length < 7) {
      setInquiryFeedback('회신 받으실 성함(또는 업체명)과 연락처(7자 이상)를 입력해 주세요.');
      return;
    }
    setInquirySending(true);
    setInquiryFeedback(null);
    try {
      await onCreateCargoInquiry({
        targetOperatorId: inquiryTarget.ownerId,
        targetCompanyName: inquiryTarget.companyName.slice(0, 100),
        targetPhone: inquiryTarget.phone.slice(0, 30),
        senderName: inquirySenderName.trim().slice(0, 80),
        senderPhone: inquirySenderPhone.trim().slice(0, 30),
        cargoItemName: (cargoItemName.trim() || '일반 화물').slice(0, 100),
        totalWeightKg: Math.max(0, totalWeightKg),
        dimensionsText: cargoSummary.dimensionsText.slice(0, 100),
        packageCount: packageCount.trim().slice(0, 60),
        loadingMethod: loadingMethod.slice(0, 60),
        originPlace: originPlace.trim().slice(0, 100),
        destPlace: destPlace.trim().slice(0, 100),
        recommendedVehicle: cargoSummary.recommendedVehicle.slice(0, 80),
        notes: inquiryNotes.trim().slice(0, 400),
      });
      setInquiryNotes('');
      setInquiryTarget(null);
      setBoardTab('sent');
    } catch (err) {
      setInquiryFeedback(err instanceof Error ? err.message : '운임 문의 전송 중 오류가 발생했습니다.');
    } finally {
      setInquirySending(false);
    }
  };

  const handleSendOperatorReply = async (inquiryId: string) => {
    const draft = replyDrafts[inquiryId] || { price: '', message: '' };
    const price = Number(draft.price);
    if (!Number.isFinite(price) || price <= 0) return;
    setReplyingId(inquiryId);
    try {
      await onReplyCargoInquiry(
        inquiryId,
        price,
        draft.message.trim() || '안내드린 예상 운임으로 배차 가능합니다.'
      );
    } finally {
      setReplyingId(null);
    }
  };

  return (
    <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-6 items-start">
      {/* STEP 1 (Left 5 cols): 운임 문의용 화물 제원 작성 */}
      <div className="xl:col-span-5 bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="border-b border-slate-200/80 pb-3.5 sm:pb-4 space-y-1">
          <div className="text-xs font-bold text-blue-700">STEP 1 · 화물 제원 작성 (이용자 무료)</div>
          <h3 className="text-lg font-bold text-slate-950 flex items-center gap-2">
            <Package className="w-5 h-5 text-blue-700" />
            화물 총중량 · 길이 · 폭 제원표
          </h3>
          <p className="text-[13px] sm:text-xs text-slate-600 leading-relaxed">
            총 중량과 제품 길이·폭·높이를 먼저 작성한 뒤 용달·화물 업체를 검색해 바로 운임을 문의하세요.
          </p>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                화물 / 제품명
              </label>
              <input
                type="text"
                value={cargoItemName}
                onChange={(e) => setCargoItemName(e.target.value)}
                placeholder="예: 철판, 제어반, 파렛트 화물"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                총 중량 (kg)
              </label>
              <input
                type="number"
                min={1}
                value={totalWeightKg}
                onChange={(e) => setTotalWeightKg(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                제품 규격 (길이 · 폭 · 높이)
              </label>
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-md">
                {(['cm', 'mm'] as const).map((unit) => (
                  <button
                    key={unit}
                    type="button"
                    onClick={() => handleUnitChange(unit)}
                    className={`px-2 py-0.5 text-xs font-semibold rounded transition-colors ${
                      dimUnit === unit
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {unit}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs text-slate-500 mb-1">길이 L ({dimUnit})</label>
                <input
                  type="number"
                  min={1}
                  value={lengthVal}
                  onChange={(e) => setLengthVal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">폭 W ({dimUnit})</label>
                <input
                  type="number"
                  min={1}
                  value={widthVal}
                  onChange={(e) => setWidthVal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">높이 H ({dimUnit})</label>
                <input
                  type="number"
                  min={1}
                  value={heightVal}
                  onChange={(e) => setHeightVal(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono-num"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                수량 / 포장 단위
              </label>
              <input
                type="text"
                value={packageCount}
                onChange={(e) => setPackageCount(e.target.value)}
                placeholder="예: 2 파렛트, 10 박스"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                상·하차 방식
              </label>
              <select
                value={loadingMethod}
                onChange={(e) => setLoadingMethod(e.target.value as LoadingMethod)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
              >
                <option value="지게차 상·하차">지게차 상·하차</option>
                <option value="수작업(인력)">수작업(인력)</option>
                <option value="리프트 차량 필요">리프트 차량 필요</option>
                <option value="크레인·호이스트">크레인·호이스트</option>
                <option value="공장 설비·기계 이전(도비)">공장 설비·기계 이전(도비)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">출발지</label>
              <input
                type="text"
                value={originPlace}
                onChange={(e) => setOriginPlace(e.target.value)}
                placeholder="예: 시화유통상가 3동 / 시화 스틸랜드 A동"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">도착지</label>
              <input
                type="text"
                value={destPlace}
                onChange={(e) => setDestPlace(e.target.value)}
                placeholder="예: 경기도 화성시 장안면"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          {/* Freight Spec Readout Card */}
          <div className="bg-slate-900 text-white rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>추천 배차 차종</span>
              <span className="font-semibold text-amber-400">{cargoSummary.recommendedVehicle}</span>
            </div>
            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800">
              <div>
                <div className="text-xs text-slate-400">총 중량</div>
                <div className="text-base font-bold font-mono-num mt-0.5">
                  {cargoSummary.weight.toLocaleString('ko-KR')} kg ({cargoSummary.tons}t)
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-400">규격 (길이×폭×높이)</div>
                <div className="text-sm font-bold font-mono-num text-white mt-0.5">
                  {cargoSummary.lengthM}m × {cargoSummary.widthM}m × {cargoSummary.heightM}m
                </div>
              </div>
            </div>
            <pre className="text-xs text-slate-300 bg-slate-950/60 border border-slate-800 rounded-lg p-3 whitespace-pre-wrap font-sans leading-relaxed">
              {cargoSummary.messageText}
            </pre>
          </div>

          <button
            type="button"
            onClick={handleSearchOperatorsWithSpec}
            className="w-full min-h-[48px] sm:min-h-0 py-3 px-4 bg-blue-700 text-white text-sm font-bold rounded-xl hover:bg-blue-800 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <Search className="w-4 h-4 shrink-0" />
            <span>
              이 제원으로 {cargoSummary.filterTarget} 바로 검색 · 연결
              {recommendedOperatorCount > 0 ? ` (${recommendedOperatorCount}곳)` : ''}
            </span>
          </button>
        </div>
      </div>

      {/* STEP 2 (Right 7 cols): 용달·화물 업체 검색 및 운임 문의 */}
      <div ref={searchPanelRef} className="xl:col-span-7 space-y-4 sm:space-y-5">
        <div className="bg-white border border-slate-200 rounded-2xl sm:rounded-xl p-4 sm:p-6 space-y-4">
          <div className="border-b border-slate-200/80 pb-3.5 sm:pb-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-blue-700">
                STEP 2 · 용달·화물·공장이사 업체 검색 및 운임 문의
              </div>
              <h3 className="text-lg font-bold text-slate-950 flex items-center gap-2">
                <Truck className="w-5 h-5 text-amber-600" />
                용달 · 화물 · 공장이사 업체 찾기
              </h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">
                작성한 화물 제원 그대로 용달·화물·공장이사 업체에 무료로 운임 문의와 전화·문자 연결을 보낼 수 있습니다.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOperatorForm((v) => !v)}
              className="w-full sm:w-auto min-h-[44px] px-3.5 py-2.5 text-[13px] font-semibold border border-slate-300 bg-white text-slate-900 rounded-xl hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              용달·화물·이사 업체 무료 등록
              {showOperatorForm ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>

          {specGuideNotice && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-3 space-y-2 text-xs text-blue-900">
              <div className="flex items-start justify-between gap-2">
                <span className="leading-relaxed break-keep">
                  작성된 화물 제원(<strong>{cargoSummary.weight}kg · {cargoSummary.recommendedVehicle}</strong>)에 맞는 업체를 바로 검색했습니다. 아래에서 <strong>운임 문의</strong> 또는 <strong>전화·문자</strong>로 즉시 연결하세요.
                </span>
                <button
                  type="button"
                  onClick={() => setSpecGuideNotice(false)}
                  className="text-blue-700 hover:text-blue-900 shrink-0"
                  aria-label="안내 닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {filteredOperators.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => openInquiryDrawer(filteredOperators[0])}
                    className="px-3 py-1.5 bg-blue-700 text-white font-bold rounded-lg hover:bg-blue-800 inline-flex items-center gap-1"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {filteredOperators[0].companyName} 바로 운임 문의
                  </button>
                  {currentUserId ? (
                    <a
                      href={normalizeTelHref(filteredOperators[0].phone)}
                      className="px-3 py-1.5 bg-slate-950 text-white font-bold rounded-lg hover:bg-slate-800 inline-flex items-center gap-1"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      바로 전화연결
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={onRequireSignIn}
                      className="px-3 py-1.5 bg-slate-800 text-white font-bold rounded-lg hover:bg-slate-900 inline-flex items-center gap-1"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      로그인 후 전화연결
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Collapsible Operator Registration Form (Free Founding Partner Benefit) */}
          {showOperatorForm && (
            <form
              onSubmit={handleSosSubmit}
              className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4"
            >
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3.5 py-2.5 space-y-1 text-[13px]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-emerald-950">
                    용달·화물·공장이사 전문 업체 무료 등록 안내
                  </span>
                  <span className="font-bold text-emerald-800">초기 업체 무료 등록</span>
                </div>
                <p className="text-emerald-900">
                  창립 파트너 혜택으로 용달차·화물차·공장이사 전문 업체를 무료로 등록하고 전국 공단 배차 문의를 받으실 수 있습니다.
                </p>
              </div>

              {myCargoBusinesses.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    내 등록 용달·화물·공장이사 업체에서 불러오기
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => handleSelectCargoBusiness(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    <option value="">직접 입력 또는 등록 업체 선택...</option>
                    {myCargoBusinesses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (
                        {[b.region || '시화유통상가', b.dong, b.hosu].filter(Boolean).join(' ')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    등록 업체 구분 (용달·화물·공장이사 전문 업체) *
                  </label>
                  <select
                    value={reqType}
                    onChange={(e) => {
                      const nextType = e.target.value as CargoOperatorType;
                      setReqType(nextType);
                      setVehicleSpec(CARGO_VEHICLE_PRESETS[nextType][0]);
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-semibold"
                  >
                    <option value="용달차 업체">용달차 업체 (1톤 · 다마스 · 라보)</option>
                    <option value="화물차 업체">화물차 업체 (1.4톤 ~ 대형 카고·윙바디)</option>
                    <option value="공장이사 업체">공장이사 업체 (기계설비 이전 · 중량물 도비)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    차량 톤수 / 전문 분야 *
                  </label>
                  <select
                    value={vehicleSpec}
                    onChange={(e) => setVehicleSpec(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  >
                    {CARGO_VEHICLE_PRESETS[reqType].map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder={userCompanyName ? `${reqType} 상호명 *` : '용달 / 화물 / 공장이사 업체명 *'}
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
                <input
                  type="tel"
                  required
                  maxLength={30}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="배차 직통 연락처 *"
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono-num"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={region}
                  onChange={(e) => {
                    const nextRegion = e.target.value as RegionKey;
                    setRegion(nextRegion);
                    setZone(getZonesForRegion(nextRegion)[0]);
                  }}
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {REGION_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  {zoneOptions.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={60}
                  value={dongHosu}
                  onChange={(e) => setDongHosu(e.target.value)}
                  placeholder="출발/대기 위치 (예: 3동 앞)"
                  className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                />
              </div>

              <input
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="배차 가능 안내 (예: 시화유통상가·스틸랜드 대기 중 · 수도권/지방 1톤 즉시 상차)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />
              <textarea
                rows={2}
                maxLength={400}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="운행 가능 지역, 리프트/윙바디 여부, 상하차 조건 등"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
              />

              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-[13px] font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={urgent}
                      onChange={(e) => setUrgent(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-blue-700"
                    />
                    즉시 당일 배차 · 현장 방문 견적 가능
                  </label>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] px-4 py-2 text-sm font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    {submitting ? '등록 중...' : '용달·화물·공장이사 무료 등록하기'}
                  </button>
                </div>
              </div>
              {sosFeedback && <p className="text-[13px] font-semibold text-blue-800">{sosFeedback}</p>}
            </form>
          )}

          {/* Board Sub-Tabs: 업체 검색 & 문의 | 보낸 운임 문의 | 받은 운임 문의 */}
          <div className="grid grid-cols-3 sm:flex items-center gap-1 bg-slate-100 p-1 rounded-xl sm:rounded-lg">
            <button
              type="button"
              onClick={() => setBoardTab('search')}
              className={`min-h-[42px] sm:min-h-0 px-2 sm:px-3 py-2 sm:py-1.5 text-xs font-bold rounded-lg sm:rounded-md whitespace-nowrap transition-colors ${
                boardTab === 'search'
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              업체 검색 ({searchableOperators.length})
            </button>
            <button
              type="button"
              onClick={() => setBoardTab('sent')}
              className={`min-h-[42px] sm:min-h-0 px-2 sm:px-3 py-2 sm:py-1.5 text-xs font-bold rounded-lg sm:rounded-md whitespace-nowrap transition-colors ${
                boardTab === 'sent'
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              보낸 문의 ({sentCargoInquiries.length})
            </button>
            <button
              type="button"
              onClick={() => setBoardTab('received')}
              className={`min-h-[42px] sm:min-h-0 px-2 sm:px-3 py-2 sm:py-1.5 text-xs font-bold rounded-lg sm:rounded-md whitespace-nowrap transition-colors ${
                boardTab === 'received'
                  ? 'bg-white text-slate-950 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              받은 문의 ({receivedCargoInquiries.length})
            </button>
          </div>

          {/* TAB 1: Searchable Cargo Operators + Direct Inquiry */}
          {boardTab === 'search' && (
            <div className="space-y-3.5 sm:space-y-4">
              {/* Search Bar */}
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="업체명, 차량 톤수(1톤·5톤), 공장이사·도비, 지역 검색..."
                  className="w-full min-h-[46px] pl-10 pr-4 py-2.5 text-[15px] sm:text-sm bg-slate-50 border border-slate-300 rounded-xl sm:rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white transition-colors"
                />
              </div>

              {/* Filter Tabs: Vehicle Type + Region */}
              <div className="space-y-2 min-w-0">
                <HorizontalScrollBar ariaLabel="차종 및 공장이사 필터" contentClassName="gap-2">
                  {(['전체', '용달차 업체', '화물차 업체', '공장이사 업체'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setFilterType(t)}
                      className={`px-3.5 py-2 min-h-[40px] sm:min-h-0 sm:px-3 sm:py-1.5 text-[13px] sm:text-xs font-semibold rounded-xl sm:rounded-md whitespace-nowrap shrink-0 ${
                        filterType === t
                          ? 'bg-blue-700 text-white'
                          : 'bg-slate-100 text-slate-800 border border-slate-200/70 hover:bg-slate-200'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </HorizontalScrollBar>
                <HorizontalScrollBar ariaLabel="운송 권역 필터" contentClassName="gap-2">
                  {['전체', ...REGION_OPTIONS].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setFilterRegion(r)}
                      className={`px-3.5 py-2 min-h-[40px] sm:min-h-0 sm:px-2.5 sm:py-1.5 text-[13px] sm:text-xs font-semibold rounded-xl sm:rounded-md whitespace-nowrap shrink-0 ${
                        filterRegion === r
                          ? 'bg-slate-950 text-white'
                          : 'bg-slate-100 text-slate-800 border border-slate-200/70 hover:bg-slate-200'
                      }`}
                    >
                      {r === '전체' ? '전체 권역' : r}
                    </button>
                  ))}
                </HorizontalScrollBar>
              </div>

              {/* Direct In-App Inquiry Form Modal/Inline Panel when user clicks '운임 문의 보내기' */}
              {inquiryTarget && (
                <form
                  onSubmit={handleSendInquiry}
                  className="bg-blue-50/70 border border-blue-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-blue-700">
                        작성한 화물 제원으로 운임 문의 전송
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                        수신 업체: {inquiryTarget.companyName} ({inquiryTarget.requestType}
                        {inquiryTarget.vehicleSpec ? ` · ${inquiryTarget.vehicleSpec}` : ''})
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInquiryTarget(null)}
                      className="p-1 text-slate-400 hover:text-slate-700"
                      aria-label="운임 문의 닫기"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="bg-white border border-blue-100 rounded-lg p-3 text-xs text-slate-700 space-y-1">
                    <div>
                      <strong>품목·중량:</strong> {cargoItemName} ·{' '}
                      <span className="font-mono-num">{cargoSummary.weight}kg ({cargoSummary.tons}t)</span>{' '}
                      ({packageCount})
                    </div>
                    <div>
                      <strong>제품 규격:</strong>{' '}
                      <span className="font-mono-num">{cargoSummary.dimensionsText}</span> · {loadingMethod}
                    </div>
                    <div>
                      <strong>운송 구간:</strong> {originPlace || '미지정'} → {destPlace || '협의'} ·{' '}
                      <strong>추천 차량:</strong> {cargoSummary.recommendedVehicle}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={inquirySenderName}
                      onChange={(e) => setInquirySenderName(e.target.value)}
                      placeholder="문의자 성함 또는 상호명 *"
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                    />
                    <input
                      type="tel"
                      required
                      maxLength={30}
                      value={inquirySenderPhone}
                      onChange={(e) => setInquirySenderPhone(e.target.value)}
                      placeholder="회신 받을 연락처 *"
                      className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono-num"
                    />
                  </div>
                  <textarea
                    rows={2}
                    maxLength={400}
                    value={inquiryNotes}
                    onChange={(e) => setInquiryNotes(e.target.value)}
                    placeholder="희망 상차 시간, 현장 진입 조건 등 추가 안내 (선택)"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                  />
                  {inquiryFeedback && <p className="text-xs text-red-700">{inquiryFeedback}</p>}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setInquiryTarget(null)}
                      className="px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900"
                    >
                      취소
                    </button>
                    <button
                      type="submit"
                      disabled={inquirySending}
                      className="px-4 py-2 text-xs font-semibold bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 flex items-center gap-1.5"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {inquirySending ? '전송 중...' : '작성된 제원으로 운임 문의 보내기'}
                    </button>
                  </div>
                </form>
              )}

              {/* Search Results List */}
              <div className="space-y-3">
                {filteredOperators.length === 0 ? (
                  <div className="py-6 text-center border border-dashed border-slate-300 rounded-xl space-y-2.5 px-4 bg-slate-50/50">
                    <p className="text-sm font-bold text-slate-900">
                      {searchableOperators.length === 0
                        ? '등록된 용달·화물·공장이사 업체가 아직 없습니다.'
                        : '검색 조건에 맞는 용달·화물·공장이사 업체가 없습니다.'}
                    </p>
                    <p className="text-[13px] text-slate-600">
                      {searchableOperators.length === 0
                        ? '용달·화물·공장이사 전문 업체를 무료로 등록하고 배차 문의를 받아 보세요.'
                        : '업체 유형 필터를 전체로 변경하거나 다른 지역·검색어를 입력해 보세요.'}
                    </p>
                    {searchableOperators.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => setShowOperatorForm(true)}
                        className="min-h-[42px] px-4 py-2 text-[13px] font-semibold border border-slate-300 bg-white rounded-xl text-slate-900 hover:bg-slate-100"
                      >
                        첫 글 쓰기 · 업체 무료 등록
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchTerm('');
                          setFilterType('전체');
                          setFilterRegion('전체');
                        }}
                        className="min-h-[42px] px-4 py-2 text-[13px] font-semibold border border-slate-300 bg-white rounded-xl text-slate-800 hover:bg-slate-100"
                      >
                        검색 필터 초기화
                      </button>
                    )}
                  </div>
                ) : (
                  filteredOperators.map((op) => {
                    const isOwner = currentUserId && op.ownerId === currentUserId && !op.isSample;
                    const mapHref = buildGoogleMapsLink({
                      region: op.region || '시화유통상가',
                      zone: op.zone || '시화유통상가',
                      dong: op.dongHosu || '',
                      hosu: '',
                      name: op.companyName,
                    });
                    const kakaoNaviHref = buildKakaoNaviLink({
                      region: op.region || '시화유통상가',
                      zone: op.zone || '시화유통상가',
                      dong: op.dongHosu || '',
                      hosu: '',
                      name: op.companyName,
                    });
                    const cleanDigits = op.phone.replace(/[^0-9+]/g, '');
                    const smsHref = `sms:${cleanDigits}?body=${encodeURIComponent(
                      cargoSummary.messageText
                    )}`;
                    return (
                      <div
                        key={`${op.source}_${op.id}`}
                        className="border border-slate-200 rounded-lg p-4 space-y-2.5 bg-white"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                              <span className="font-semibold text-blue-700">{op.requestType}</span>
                              {op.vehicleSpec && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-slate-700">{op.vehicleSpec}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span>{op.companyName}</span>
                              {op.urgent && op.status === 'open' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-bold text-amber-700">즉시배차</span>
                                </>
                              )}
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 mt-1">{op.title}</h4>
                            {op.description && (
                              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                {op.description}
                              </p>
                            )}
                          </div>
                          <span
                            className={`text-xs font-bold shrink-0 ${
                              op.status === 'matched' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {op.status === 'matched' ? '배차완료' : '배차가능'}
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/80">
                          <span className="text-xs font-medium text-slate-600">
                            {[op.region || '시화유통상가', op.zone, op.dongHosu]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                            {op.source === 'dispatch' && isOwner && op.status === 'open' && (
                              <button
                                type="button"
                                onClick={() => void onMarkFieldMatched(op.id)}
                                className="col-span-2 sm:col-span-1 min-h-[42px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-[13px] sm:text-xs font-semibold border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-50 text-slate-800 flex items-center justify-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                배차완료
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openInquiryDrawer(op)}
                              className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-[13px] sm:text-xs font-bold bg-blue-700 text-white rounded-xl sm:rounded-md hover:bg-blue-800 flex items-center justify-center gap-1"
                            >
                              <Send className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                              운임 문의
                            </button>
                            {currentUserId ? (
                              <>
                                <a
                                  href={normalizeTelHref(op.phone)}
                                  className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-[13px] sm:text-xs font-bold bg-slate-950 text-white rounded-xl sm:rounded-md hover:bg-slate-800 flex items-center justify-center gap-1"
                                >
                                  <PhoneCall className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                  전화연결
                                </a>
                                <a
                                  href={smsHref}
                                  className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-[13px] sm:text-xs font-semibold border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-50 text-slate-800 flex items-center justify-center gap-1"
                                >
                                  <MessageSquareText className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-blue-700" />
                                  문자 문의
                                </a>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={onRequireSignIn}
                                className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-[13px] sm:text-xs font-bold bg-slate-100 border border-slate-200 text-slate-700 rounded-xl sm:rounded-md hover:bg-slate-200 flex items-center justify-center gap-1"
                              >
                                <PhoneCall className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                로그인 후 연락처
                              </button>
                            )}
                            <a
                              href={kakaoNaviHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-[13px] sm:text-xs font-bold bg-[#FEE500] text-slate-950 rounded-xl sm:rounded-md hover:bg-[#f5dc00] flex items-center justify-center gap-1"
                            >
                              <Navigation className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                              카카오내비
                            </a>
                            <a
                              href={mapHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-[13px] sm:text-xs font-semibold border border-slate-300 rounded-xl sm:rounded-md hover:bg-slate-50 text-slate-800 flex items-center justify-center gap-1"
                            >
                              <ExternalLink className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                              구글지도
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* TAB 2: Sent Inquiries (User's Freight Quote Inquiries) */}
          {boardTab === 'sent' && (
            <div className="space-y-3">
              {!currentUserId ? (
                <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
                  <p className="text-sm font-semibold text-slate-800">
                    로그인 후 보낸 운임 문의 내역을 확인할 수 있습니다.
                  </p>
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg"
                  >
                    구글 로그인
                  </button>
                </div>
              ) : sentCargoInquiries.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg space-y-1.5">
                  <p className="text-sm font-semibold text-slate-800">보낸 운임 문의가 없습니다.</p>
                  <p className="text-xs text-slate-500">
                    왼쪽에서 화물 중량·길이·폭 제원을 작성한 뒤 검색된 업체에 운임 문의를 보내보세요.
                  </p>
                </div>
              ) : (
                sentCargoInquiries.map((inq) => (
                  <div key={inq.id} className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs text-slate-500">
                          <span className="font-semibold text-slate-900">{inq.targetCompanyName}</span>
                          {inq.recommendedVehicle && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{inq.recommendedVehicle}</span>
                            </>
                          )}
                        </div>
                        <div className="text-sm font-bold text-slate-900 mt-0.5">
                          {inq.cargoItemName} ·{' '}
                          <span className="font-mono-num">{inq.totalWeightKg}kg</span> ·{' '}
                          <span className="font-mono-num">{inq.dimensionsText}</span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {inq.originPlace || '출발지'} → {inq.destPlace || '도착지'} · {inq.loadingMethod}
                        </div>
                      </div>
                      <span
                        className={`text-xs font-bold shrink-0 ${
                          inq.status === 'confirmed'
                            ? 'text-emerald-700'
                            : inq.status === 'quoted'
                            ? 'text-blue-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {inq.status === 'confirmed'
                          ? '배차확정'
                          : inq.status === 'quoted'
                          ? '운임회신 도착'
                          : '답변대기'}
                      </span>
                    </div>

                    {inq.status !== 'requested' && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-xs space-y-1">
                        <div className="font-bold text-blue-900 font-mono-num">
                          회신 예상 운임: ₩{(inq.quotedPrice || 0).toLocaleString('ko-KR')}
                        </div>
                        {inq.operatorReply && <p className="text-blue-800">{inq.operatorReply}</p>}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
                      {inq.status === 'quoted' && (
                        <button
                          type="button"
                          onClick={() => void onConfirmCargoInquiry(inq.id)}
                          className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-md hover:bg-emerald-800"
                        >
                          배차 확정하기
                        </button>
                      )}
                      {inq.targetPhone && (
                        <a
                          href={normalizeTelHref(inq.targetPhone)}
                          className="px-3 py-1.5 text-xs font-semibold bg-slate-900 text-white rounded-md hover:bg-slate-800 flex items-center gap-1"
                        >
                          <PhoneCall className="w-3 h-3" />
                          업체 전화 ({inq.targetPhone})
                        </a>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 3: Received Inquiries (Operator Inbox with Freight Quote Reply) */}
          {boardTab === 'received' && (
            <div className="space-y-3">
              {!currentUserId ? (
                <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg space-y-2">
                  <p className="text-sm font-semibold text-slate-800">
                    로그인 후 업체로 접수된 운임 문의를 확인할 수 있습니다.
                  </p>
                  <button
                    type="button"
                    onClick={onRequireSignIn}
                    className="px-4 py-2 text-xs font-semibold bg-slate-900 text-white rounded-lg"
                  >
                    구글 로그인
                  </button>
                </div>
              ) : receivedCargoInquiries.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg space-y-1.5">
                  <p className="text-sm font-semibold text-slate-800">
                    아직 접수된 운임 문의가 없습니다.
                  </p>
                  <p className="text-xs text-slate-500">
                    등록된 용달·화물·공장이사 업체로 고객이 화물·이전 제원을 보내면 이곳에서 확인하고 운임을 회신할 수 있습니다.
                  </p>
                </div>
              ) : (
                receivedCargoInquiries.map((inq) => {
                  const draft = replyDrafts[inq.id] || { price: '', message: '' };
                  return (
                    <div key={inq.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-slate-500">
                            문의 고객: <strong className="text-slate-900">{inq.senderName}</strong> ·{' '}
                            <span className="font-mono-num">{inq.senderPhone}</span>
                          </div>
                          <div className="text-sm font-bold text-slate-900 mt-0.5">
                            {inq.cargoItemName} ·{' '}
                            <span className="font-mono-num">{inq.totalWeightKg}kg</span> ·{' '}
                            <span className="font-mono-num">{inq.dimensionsText}</span>
                          </div>
                          <div className="text-xs text-slate-600 mt-0.5">
                            구간: {inq.originPlace || '미지정'} → {inq.destPlace || '협의'} ·{' '}
                            {inq.loadingMethod} · {inq.packageCount}
                          </div>
                          {inq.notes && (
                            <p className="text-xs text-slate-600 mt-1 bg-slate-50 p-2 rounded">
                              요청사항: {inq.notes}
                            </p>
                          )}
                        </div>
                        <span
                          className={`text-xs font-bold shrink-0 ${
                            inq.status === 'confirmed'
                              ? 'text-emerald-700'
                              : inq.status === 'quoted'
                              ? 'text-blue-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {inq.status === 'confirmed'
                            ? '배차확정'
                            : inq.status === 'quoted'
                            ? '견적회신완료'
                            : '견적대기'}
                        </span>
                      </div>

                      {inq.status !== 'confirmed' && (
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="number"
                              min={0}
                              step={1000}
                              value={draft.price}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [inq.id]: { ...draft, price: e.target.value },
                                }))
                              }
                              placeholder="예상 운임 (원) *"
                              className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md font-mono-num"
                            />
                            <input
                              type="text"
                              value={draft.message}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [inq.id]: { ...draft, message: e.target.value },
                                }))
                              }
                              placeholder="배차 가능 시간·안내 메시지"
                              className="sm:col-span-2 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <a
                              href={normalizeTelHref(inq.senderPhone)}
                              className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 bg-white rounded-md text-slate-700 hover:bg-slate-100 flex items-center gap-1"
                            >
                              <PhoneCall className="w-3 h-3" />
                              고객 통화
                            </a>
                            <button
                              type="button"
                              disabled={replyingId === inq.id}
                              onClick={() => void handleSendOperatorReply(inq.id)}
                              className="px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-md hover:bg-blue-800 disabled:opacity-50"
                            >
                              {replyingId === inq.id ? '전송 중...' : '예상 운임 회신하기'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
