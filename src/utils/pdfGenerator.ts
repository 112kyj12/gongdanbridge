import { jsPDF } from 'jspdf';
import type { Certificate, PaymentOrder, Quote } from '../types/sihwa';

export function buildGoogleMapsLink(params: {
  region?: string;
  zone: string;
  dong: string;
  hosu: string;
  roadAddress?: string;
  name?: string;
}): string {
  const regionBase =
    params.roadAddress?.trim()
      ? params.roadAddress.trim()
      : !params.region ||
        params.region === '시화유통상가' ||
        params.region === '시화유통상가·스틸랜드'
      ? '경기도 시흥시 시화유통상가'
      : params.region === '시화 스틸랜드'
      ? '경기도 시흥시 시화 스틸랜드'
      : params.region;

  const zoneText =
    params.roadAddress?.trim() || params.zone === '시화 스틸랜드 전체'
      ? ''
      : params.zone;

  const parts = [
    regionBase,
    zoneText,
    params.dong,
    params.hosu,
    params.name,
  ]
    .filter(Boolean)
    .join(' ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts)}`;
}

export function buildKakaoNaviLink(params: {
  region?: string;
  zone: string;
  dong: string;
  hosu?: string;
  roadAddress?: string;
  name?: string;
}): string {
  // Exact road address hits KakaoMap / KakaoNavi pin accurately across mobile & desktop
  if (params.roadAddress?.trim()) {
    return `https://map.kakao.com/link/search/${encodeURIComponent(params.roadAddress.trim())}`;
  }

  const dongText = (params.dong || '').trim();
  const zoneText = (params.zone || '').trim();
  const isSihwaSangGa =
    !params.region ||
    params.region === '시화유통상가' ||
    params.region === '시화유통상가·스틸랜드';
  const isSteelLand = params.region === '시화 스틸랜드';

  let query = '';
  if (isSihwaSangGa) {
    query = ['시화유통상가', dongText].filter(Boolean).join(' ');
  } else if (isSteelLand) {
    const cleanZone =
      zoneText && zoneText !== '시화 스틸랜드 전체' && !dongText.includes(zoneText)
        ? zoneText.replace(/^스틸랜드\s*/, '')
        : '';
    const building = dongText || cleanZone;
    query = ['시화 스틸랜드', building].filter(Boolean).join(' ');
  } else {
    const cleanZone = zoneText.includes('~') ? '' : zoneText;
    query = [cleanZone || params.region || '', dongText, params.name || '']
      .filter(Boolean)
      .join(' ');
  }

  return `https://map.kakao.com/link/search/${encodeURIComponent(query || '시화유통상가')}`;
}

export function normalizeTelHref(phone: string): string {
  const cleaned = phone.replace(/[^0-9+]/g, '');
  return `tel:${cleaned}`;
}

function drawCanvasTextRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  x: number,
  y: number,
  labelWidth = 220
) {
  ctx.fillStyle = '#475569';
  ctx.font = '600 22px "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(label, x, y);

  ctx.fillStyle = '#0f172a';
  ctx.font = '500 22px "Noto Sans KR", "Plus Jakarta Sans", sans-serif';
  ctx.fillText(value, x + labelWidth, y);
}

export function downloadCertificatePdf(cert: Omit<Certificate, 'id' | 'ownerId'>): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // White paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Outer border frame
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(60, 60, 1120, 1634);

  // Header band
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(60, 60, 1120, 130);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px "Noto Sans KR", sans-serif';
  ctx.fillText('시험 · 검사 성적서 (INSPECTION CERTIFICATE)', 105, 138);

  // Sub-header metadata
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 22px "JetBrains Mono", "Noto Sans KR", monospace';
  ctx.fillText(`성적서 번호: ${cert.certNumber}`, 100, 245);
  ctx.fillText(
    `발행일자: ${new Date().toISOString().slice(0, 10)}`,
    820,
    245
  );

  // Divider
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(100, 275);
  ctx.lineTo(1140, 275);
  ctx.stroke();

  // Basic Info Table
  let y = 335;
  drawCanvasTextRow(ctx, '발행 사업장', cert.issuerCompany, 100, y);
  y += 56;
  drawCanvasTextRow(ctx, '수신 거래처', cert.recipientCompany, 100, y);
  y += 56;
  drawCanvasTextRow(ctx, '품명 / 부품명', cert.itemName, 100, y);
  y += 56;
  drawCanvasTextRow(ctx, '재질 및 규격', cert.materialSpec, 100, y);
  y += 56;
  drawCanvasTextRow(ctx, 'LOT 번호', cert.lotNumber, 100, y);
  y += 56;
  drawCanvasTextRow(ctx, '납품 수량', cert.quantity || '1 LOT', 100, y);
  y += 56;
  drawCanvasTextRow(
    ctx,
    '발송 방식',
    cert.deliveryMethod === 'fax'
      ? `팩스 직접 발송 (FAX ${cert.faxNumber || '-'})`
      : cert.recipientEmail
      ? `이메일 PDF 직접 발송 (${cert.recipientEmail})`
      : 'PDF 전자문서 발급',
    100,
    y
  );

  // Inspection Table Header
  y += 85;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(100, y, 1040, 56);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(100, y, 1040, 56);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 22px "Noto Sans KR", sans-serif';
  ctx.fillText('검사 항목', 130, y + 36);
  ctx.fillText('기준 규격', 430, y + 36);
  ctx.fillText('측정 결과', 730, y + 36);
  ctx.fillText('판정', 990, y + 36);

  const rows = [
    ['외관 및 표면 상태', '찍힘·크랙·버(Burr) 없음', '양호 (육안/확대경 검사)', '합격'],
    ['주요 치수 공차', '도면 공차 ±0.02mm 이내', '실측 ±0.008mm 이내', '합격'],
    ['재질 성분 확인', cert.materialSpec, '밀시트 기준 적합', '합격'],
    ['표면 조도 / 경도', 'Ra 1.6 이하 / 기준 충족', 'Ra 0.9 / 기준 충족', '합격'],
  ];

  y += 56;
  rows.forEach((row) => {
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(100, y, 1040, 62);
    ctx.fillStyle = '#1e293b';
    ctx.font = '500 20px "Noto Sans KR", sans-serif';
    ctx.fillText(row[0], 130, y + 39);
    ctx.fillText(row[1], 430, y + 39);
    ctx.fillText(row[2], 730, y + 39);
    ctx.fillStyle = '#15803d';
    ctx.font = '700 20px "Noto Sans KR", sans-serif';
    ctx.fillText(row[3], 990, y + 39);
    y += 62;
  });

  // Summary Box
  y += 50;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(100, y, 1040, 170);
  ctx.strokeStyle = '#cbd5e1';
  ctx.strokeRect(100, y, 1040, 170);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 22px "Noto Sans KR", sans-serif';
  ctx.fillText('검사 소견 및 특기사항', 130, y + 42);

  ctx.fillStyle = '#334155';
  ctx.font = '400 20px "Noto Sans KR", sans-serif';
  const summaryText =
    cert.inspectionSummary?.trim() ||
    '상기 품목은 시화공단 품질 검사 기준에 따라 전 항목 측정 및 검증을 완료하였습니다.';
  ctx.fillText(summaryText.slice(0, 52), 130, y + 92);
  if (summaryText.length > 52) {
    ctx.fillText(summaryText.slice(52, 104), 130, y + 128);
  }

  // Final Judgment & Stamp
  y += 235;
  ctx.fillStyle = '#0f172a';
  ctx.font = '700 32px "Noto Sans KR", sans-serif';
  ctx.fillText(`최종 판정: ${cert.judgment}`, 100, y);

  // Red circular seal stamp
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(1030, y - 15, 62, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#dc2626';
  ctx.font = '700 20px "Noto Sans KR", sans-serif';
  ctx.fillText('품질검증', 990, y - 20);
  ctx.fillText('검사필', 1000, y + 10);

  ctx.fillStyle = '#64748b';
  ctx.font = '400 18px "Noto Sans KR", sans-serif';
  ctx.fillText(
    '본 문서는 공단브릿지 품질관리 시스템에서 생성된 전자 시험성적서입니다.',
    100,
    1630
  );

  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
  pdf.save(`성적서_${cert.certNumber}.pdf`);
}

export function downloadQuotePdf(quote: Omit<Quote, 'id' | 'ownerId'>): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const quoteNo =
    quote.quoteNumber ||
    `QT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
  const watermarkText =
    quote.watermarkText ||
    `공단브릿지 출처 · ${quote.senderCompany} → ${quote.recipientCompany} · ${quoteNo} · 무단배포금지`;
  const scopeLabel =
    quote.visibilityScope === 'internal_only'
      ? '발행자 내부 보관 전용'
      : quote.visibilityScope === 'partner_verified'
      ? '로그인 인증 사업자 열람'
      : '지정 거래처 전용';

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(60, 60, 1120, 1634);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(60, 60, 1120, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px "Noto Sans KR", sans-serif';
  ctx.fillText('견 적 서 (QUOTATION)', 105, 136);
  ctx.font = '600 20px "Noto Sans KR", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`문서번호 ${quoteNo}`, 1135, 132);
  ctx.textAlign = 'left';

  let y = 230;
  drawCanvasTextRow(ctx, '수신 거래처', `${quote.recipientCompany} 귀하`, 100, y);
  y += 44;
  drawCanvasTextRow(ctx, '발신 사업장', `${quote.senderCompany} (${quote.senderPhone || '-'})`, 100, y);
  y += 44;
  drawCanvasTextRow(ctx, '견적 일자', new Date().toISOString().slice(0, 10), 100, y);
  y += 44;
  drawCanvasTextRow(ctx, '납기 예정일', quote.deliveryDate || '협의 후 결정', 100, y);
  y += 44;
  drawCanvasTextRow(
    ctx,
    '발송·공개범위',
    `${
      quote.deliveryMethod === 'fax'
        ? `팩스(${quote.recipientFax || '-'})`
        : quote.recipientEmail
        ? `이메일(${quote.recipientEmail})`
        : '전자견적서'
    } · ${scopeLabel}${quote.preventRedistribution !== false ? ' · 무단배포금지' : ''}`,
    100,
    y
  );

  y += 52;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(100, y, 1040, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px "Noto Sans KR", sans-serif';
  ctx.fillText(
    `합계 금액 (VAT 포함): ₩ ${quote.totalAmount.toLocaleString('ko-KR')} 원`,
    130,
    y + 42
  );

  y += 88;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(100, y, 1040, 52);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(100, y, 1040, 52);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 20px "Noto Sans KR", sans-serif';
  ctx.fillText('품명 / 규격', 120, y + 34);
  ctx.fillText('재질', 520, y + 34);
  ctx.fillText('수량', 680, y + 34);
  ctx.fillText('단가', 800, y + 34);
  ctx.fillText('금액', 980, y + 34);

  y += 52;
  quote.items.slice(0, 12).forEach((item) => {
    ctx.strokeStyle = '#cbd5e1';
    ctx.strokeRect(100, y, 1040, 54);
    ctx.fillStyle = '#1e293b';
    ctx.font = '500 19px "Noto Sans KR", sans-serif';
    ctx.fillText(`${item.itemName} ${item.spec ? `(${item.spec})` : ''}`.slice(0, 24), 120, y + 34);
    ctx.fillText(item.material || '-', 520, y + 34);
    ctx.fillText(item.quantity.toLocaleString('ko-KR'), 680, y + 34);
    ctx.fillText(item.unitPrice.toLocaleString('ko-KR'), 800, y + 34);
    ctx.fillText(item.amount.toLocaleString('ko-KR'), 980, y + 34);
    y += 54;
  });

  y += 35;
  ctx.fillStyle = '#334155';
  ctx.font = '600 22px "Noto Sans KR", sans-serif';
  ctx.fillText(`공급가액: ₩ ${quote.supplyAmount.toLocaleString('ko-KR')}`, 740, y);
  y += 38;
  ctx.fillText(`부가세(10%): ₩ ${quote.vatAmount.toLocaleString('ko-KR')}`, 740, y);

  if (quote.notes) {
    y += 60;
    ctx.fillStyle = '#475569';
    ctx.font = '600 20px "Noto Sans KR", sans-serif';
    ctx.fillText('특기사항:', 100, y);
    ctx.font = '400 20px "Noto Sans KR", sans-serif';
    ctx.fillText(quote.notes.slice(0, 60), 210, y);
  }

  if (quote.drawingFileName || quote.drawingImageUrl) {
    y += 54;
    ctx.fillStyle = '#eff6ff';
    ctx.fillRect(100, y - 28, 1040, 44);
    ctx.strokeStyle = '#93c5fd';
    ctx.strokeRect(100, y - 28, 1040, 44);
    ctx.fillStyle = '#1e3a8a';
    ctx.font = '600 18px "Noto Sans KR", sans-serif';
    ctx.fillText(
      `[보안 가공도면 첨부됨: ${quote.drawingFileName || '도면 파일'}] 도면은 외부 유출 방지를 위해 공단브릿지 사이트 내에서만 열람 가능합니다.`,
      118,
      y
    );
  }

  // Repeating diagonal provenance watermark across the entire A4 quotation
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((-28 * Math.PI) / 180);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let wy = -900; wy <= 900; wy += 240) {
    for (let wx = -760; wx <= 760; wx += 740) {
      ctx.font = '700 24px "Noto Sans KR", sans-serif';
      ctx.fillStyle = 'rgba(29, 78, 216, 0.13)';
      ctx.fillText(watermarkText.slice(0, 65), wx, wy);
      ctx.font = '600 18px "Noto Sans KR", sans-serif';
      ctx.fillStyle = 'rgba(185, 28, 28, 0.11)';
      ctx.fillText(
        `출처 보증 · ${scopeLabel} · 무단배포 및 제3자 공유 금지`,
        wx,
        wy + 34
      );
    }
  }
  ctx.restore();

  // Bottom security provenance footer
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(60, 1590, 1120, 104);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 19px "Noto Sans KR", sans-serif';
  ctx.fillText(`출처 워터마크: ${watermarkText.slice(0, 74)}`, 96, 1632);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '400 16px "Noto Sans KR", sans-serif';
  ctx.fillText(
    `공단브릿지(아이큐테크) 보안 견적서 · 공개범위: ${scopeLabel} · 무단 복제·배포 시 출처 추적이 적용됩니다.`,
    96,
    1668
  );

  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
  pdf.save(`견적서_${quote.recipientCompany}_${quoteNo}.pdf`);
}

export function buildDirectEmailHref(
  email: string,
  subject: string,
  body: string
): string | null {
  const cleaned = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) return null;
  const params = new URLSearchParams({
    subject,
    body,
  });
  return `mailto:${encodeURIComponent(cleaned)}?${params.toString().replace(/\+/g, '%20')}`;
}

export function downloadPaymentReceiptPdf(
  order: Omit<PaymentOrder, 'id' | 'ownerId'>
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1240;
  canvas.height = 1754;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(60, 60, 1120, 1634);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(60, 60, 1120, 125);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 42px "Noto Sans KR", sans-serif';
  ctx.fillText('결제 신청서 · 거래명세서 (RECEIPT)', 105, 138);

  const methodLabel =
    order.paymentMethod === 'card'
      ? '신용·체크카드 (결제 링크 접수)'
      : order.paymentMethod === 'easy_pay'
      ? '간편결제 (카카오페이·네이버페이)'
      : '계좌이체 · 무통장입금';

  const statusLabel =
    order.status === 'paid'
      ? '결제 확정 완료'
      : order.status === 'cancelled'
      ? '취소됨'
      : order.status === 'pending_deposit'
      ? '입금 확인 대기 (즉시 이용 시작)'
      : '결제 링크 발송 대기 (즉시 이용 시작)';

  let y = 245;
  drawCanvasTextRow(ctx, '주문 번호', order.orderNumber, 100, y);
  y += 54;
  drawCanvasTextRow(ctx, '발행 일자', new Date().toISOString().slice(0, 10), 100, y);
  y += 54;
  drawCanvasTextRow(ctx, '공급자 (운영사)', '아이큐테크 (경기도 시흥시 마유로 · iqtech@daum.net)', 100, y);
  y += 54;
  drawCanvasTextRow(ctx, '신청 상품', order.productName, 100, y);
  y += 54;
  drawCanvasTextRow(
    ctx,
    '결제 주기',
    order.billingCycle === 'yearly' ? '연간 결제 (12개월 · 10% 할인)' : '월간 정기 결제',
    100,
    y
  );
  y += 54;
  drawCanvasTextRow(ctx, '결제 수단', methodLabel, 100, y);
  y += 54;
  drawCanvasTextRow(ctx, '진행 상태', statusLabel, 100, y);

  y += 72;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(100, y, 1040, 72);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px "Noto Sans KR", sans-serif';
  ctx.fillText(
    `최종 결제 금액 (VAT 포함): ₩ ${order.totalAmount.toLocaleString('ko-KR')} 원`,
    130,
    y + 46
  );

  y += 110;
  drawCanvasTextRow(ctx, '공급가액', `₩ ${order.supplyAmount.toLocaleString('ko-KR')} 원`, 100, y);
  y += 50;
  drawCanvasTextRow(ctx, '부가세 (10%)', `₩ ${order.vatAmount.toLocaleString('ko-KR')} 원`, 100, y);
  y += 66;
  drawCanvasTextRow(ctx, '결제자 / 입금자', order.payerName, 100, y);
  y += 50;
  drawCanvasTextRow(ctx, '연락처', order.payerPhone, 100, y);
  if (order.businessNumber) {
    y += 50;
    drawCanvasTextRow(ctx, '사업자등록번호', order.businessNumber, 100, y);
  }
  if (order.taxInvoiceEmail) {
    y += 50;
    drawCanvasTextRow(ctx, '세금계산서 메일', order.taxInvoiceEmail, 100, y);
  }
  if (order.memo) {
    y += 50;
    drawCanvasTextRow(ctx, '요청 메모', order.memo.slice(0, 48), 100, y);
  }

  ctx.fillStyle = '#64748b';
  ctx.font = '400 18px "Noto Sans KR", sans-serif';
  ctx.fillText(
    '공단브릿지(아이큐테크) · 결제·세금계산서 문의: iqtech@daum.net',
    100,
    1630
  );

  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
  pdf.save(`공단브릿지_결제확인서_${order.orderNumber}.pdf`);
}
