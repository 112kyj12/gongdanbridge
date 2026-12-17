import { jsPDF } from 'jspdf';
import type {
  DrawingGrant,
  DrawingRfq,
  DrawingStatusLog,
  DrawingViewLog,
} from '../types/drawingAccess';
import {
  DISCLOSURE_STAGE_LABEL,
  formatDurationKorean,
  formatKoreanDateTime,
  getEffectiveGrantStatus,
  GRANT_STATUS_LABEL,
  NDA_TERMS_VERSION,
  RFQ_STATUS_LABEL,
} from '../types/drawingAccess';

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 72;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

function createPageCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.strokeRect(48, 48, PAGE_W - 96, PAGE_H - 96);
  return { canvas, ctx };
}

function drawFooter(ctx: CanvasRenderingContext2D, pageNum: number, rfqNumber: string, issuedIso: string) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(50, PAGE_H - 116, PAGE_W - 100, 66);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(50, PAGE_H - 116);
  ctx.lineTo(PAGE_W - 50, PAGE_H - 116);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '500 17px "Noto Sans KR", sans-serif';
  ctx.fillText(
    `공단브릿지 도면 보안 증거 패키지 · ${rfqNumber} · 발급 시각 ${formatKoreanDateTime(issuedIso)}`,
    MARGIN_X,
    PAGE_H - 76
  );
  ctx.textAlign = 'right';
  ctx.font = '700 17px "IBM Plex Mono", monospace';
  ctx.fillText(`PAGE ${pageNum}`, PAGE_W - MARGIN_X, PAGE_H - 76);
  ctx.textAlign = 'left';
}

function drawSectionHeading(ctx: CanvasRenderingContext2D, title: string, y: number): number {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(MARGIN_X, y, 8, 28);
  ctx.font = '700 24px "Noto Sans KR", sans-serif';
  ctx.fillText(title, MARGIN_X + 20, y + 23);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y + 38);
  ctx.lineTo(PAGE_W - MARGIN_X, y + 38);
  ctx.stroke();
  return y + 58;
}

function drawKeyValueRow(
  ctx: CanvasRenderingContext2D,
  label: string,
  value: string,
  y: number,
  monoValue = false
): number {
  ctx.fillStyle = '#475569';
  ctx.font = '600 19px "Noto Sans KR", sans-serif';
  ctx.fillText(label, MARGIN_X + 10, y);

  ctx.fillStyle = '#0f172a';
  ctx.font = monoValue
    ? '600 18px "IBM Plex Mono", monospace'
    : '500 19px "Noto Sans KR", sans-serif';
  ctx.fillText(value.slice(0, 74), MARGIN_X + 230, y);
  return y + 38;
}

export function downloadDrawingEvidencePdf(params: {
  rfq: DrawingRfq;
  grants: DrawingGrant[];
  statusLogs: DrawingStatusLog[];
  viewLogs: DrawingViewLog[];
}): void {
  const { rfq, grants, statusLogs, viewLogs } = params;
  const issuedIso = new Date().toISOString();
  const pages: HTMLCanvasElement[] = [];

  const rfqGrants = grants.filter((g) => g.rfqId === rfq.id);
  const rfqStatusLogs = statusLogs.filter((l) => l.rfqId === rfq.id);
  const rfqViewLogs = viewLogs.filter((l) => l.rfqId === rfq.id);

  // Page 1: Header + Drawing Hash + Viewer Roster & NDA Agreement Records
  let current = createPageCanvas();
  if (!current) return;
  let { canvas, ctx } = current;
  pages.push(canvas);
  let pageNum = 1;

  const ensureSpace = (neededHeight: number, currentY: number, continueHeader?: string): number => {
    if (currentY + neededHeight <= PAGE_H - 140) return currentY;
    drawFooter(ctx, pageNum, rfq.rfqNumber, issuedIso);
    const next = createPageCanvas();
    if (!next) return currentY;
    canvas = next.canvas;
    ctx = next.ctx;
    pages.push(canvas);
    pageNum += 1;

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(48, 48, PAGE_W - 96, 68);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px "Noto Sans KR", sans-serif';
    ctx.fillText(`도면 보안 증거 패키지 (계속) · ${rfq.rfqNumber} · ${rfq.title.slice(0, 34)}`, MARGIN_X, 91);

    let nextY = 152;
    if (continueHeader) {
      nextY = drawSectionHeading(ctx, continueHeader, nextY);
    }
    return nextY;
  };

  // Top Header Band
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(48, 48, PAGE_W - 96, 126);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 36px "Noto Sans KR", sans-serif';
  ctx.fillText('도면 보안 열람 증거 패키지 (EVIDENCE PACKAGE)', MARGIN_X, 108);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 18px "Noto Sans KR", sans-serif';
  ctx.fillText(
    '도면 무결성 해시(SHA-256) · 비밀유지 동의 기록 · 권한 부여/회수 이력 · 전체 열람 및 보안 위반 로그',
    MARGIN_X,
    146
  );

  let y = 216;
  y = drawSectionHeading(ctx, '1. 견적 요청 및 도면 무결성 정보', y);
  y = drawKeyValueRow(ctx, '견적 요청 번호', `${rfq.rfqNumber} (${RFQ_STATUS_LABEL[rfq.status]})`, y);
  y = drawKeyValueRow(ctx, '발주 업체 / 제목', `${rfq.buyerCompanyName} · ${rfq.title}`, y);
  y = drawKeyValueRow(
    ctx,
    '품명 / 공정 / 수량',
    `${rfq.partName} · ${rfq.processType} · ${rfq.quantity.toLocaleString('ko-KR')} EA`,
    y
  );
  y = drawKeyValueRow(
    ctx,
    '견적 마감 / 희망 납기',
    `마감 ${rfq.deadlineDate} / 희망 납기 ${rfq.desiredDeliveryDate || '협의'}`,
    y,
    true
  );
  y = drawKeyValueRow(
    ctx,
    '선정 업체',
    rfq.selectedCompanyName || '아직 선정 전 (마스킹본 단계)',
    y
  );
  y = drawKeyValueRow(
    ctx,
    '첨부 도면 파일명',
    rfq.hasDrawing === false ? '도면 미첨부 견적' : rfq.drawingFileName || '-',
    y
  );
  y = drawKeyValueRow(
    ctx,
    '도면 업로드 시각',
    rfq.drawingUploadedAtIso ? formatKoreanDateTime(rfq.drawingUploadedAtIso) : formatKoreanDateTime(issuedIso),
    y,
    true
  );

  // Highlighted SHA-256 Box
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(MARGIN_X, y - 6, CONTENT_W, 74);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(MARGIN_X, y - 6, CONTENT_W, 74);
  ctx.fillStyle = '#334155';
  ctx.font = '700 17px "Noto Sans KR", sans-serif';
  ctx.fillText('도면 파일 SHA-256 무결성 해시값 (원본 식별 지문)', MARGIN_X + 16, y + 22);
  ctx.fillStyle = '#1d4ed8';
  ctx.font = '700 16px "IBM Plex Mono", monospace';
  ctx.fillText(rfq.drawingSha256 || 'SHA256-NOT-RECORDED', MARGIN_X + 16, y + 52);
  y += 96;

  // Section 2: Viewer Roster & NDA Agreements
  y = ensureSpace(160, y, '2. 열람자 명단 및 비밀유지(NDA) 동의 기록');
  y = drawSectionHeading(ctx, `2. 열람자 명단 및 비밀유지(NDA) 동의 기록 (${rfqGrants.length}명)`, y);

  // Table header
  const drawGrantTableHeader = (startY: number): number => {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(MARGIN_X, startY, CONTENT_W, 42);
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(MARGIN_X, startY, CONTENT_W, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 16px "Noto Sans KR", sans-serif';
    ctx.fillText('열람자 (소속 업체)', MARGIN_X + 12, startY + 27);
    ctx.fillText('권한 상태 / 공개 단계', MARGIN_X + 340, startY + 27);
    ctx.fillText('NDA 약관 버전', MARGIN_X + 610, startY + 27);
    ctx.fillText('동의 시각 / 만료 시각', MARGIN_X + 810, startY + 27);
    return startY + 42;
  };

  if (rfqGrants.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = '500 18px "Noto Sans KR", sans-serif';
    ctx.fillText('지정된 개인 열람자가 없습니다.', MARGIN_X + 10, y + 20);
    y += 52;
  } else {
    y = drawGrantTableHeader(y);
    for (const grant of rfqGrants) {
      y = ensureSpace(56, y, '2. 열람자 명단 및 비밀유지(NDA) 동의 기록 (계속)');
      const eff = getEffectiveGrantStatus(grant);
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, 52);
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 16px "Noto Sans KR", sans-serif';
      ctx.fillText(`${grant.viewerName} (${grant.companyName})`.slice(0, 26), MARGIN_X + 12, y + 24);
      ctx.fillStyle = '#64748b';
      ctx.font = '400 14px "IBM Plex Mono", monospace';
      ctx.fillText(grant.inviteCode ? `초대코드 ${grant.inviteCode}` : grant.viewerPhoneMasked, MARGIN_X + 12, y + 44);

      ctx.fillStyle = '#0f172a';
      ctx.font = '600 15px "Noto Sans KR", sans-serif';
      ctx.fillText(`${GRANT_STATUS_LABEL[eff]} · ${DISCLOSURE_STAGE_LABEL[grant.disclosureStage]}`, MARGIN_X + 340, y + 32);

      ctx.fillStyle = '#334155';
      ctx.font = '500 15px "IBM Plex Mono", monospace';
      ctx.fillText(grant.ndaAgreedAtIso ? grant.ndaVersion || NDA_TERMS_VERSION : '미동의', MARGIN_X + 610, y + 32);

      ctx.fillStyle = '#0f172a';
      ctx.font = '500 14px "IBM Plex Mono", monospace';
      ctx.fillText(
        grant.ndaAgreedAtIso ? `동의 ${formatKoreanDateTime(grant.ndaAgreedAtIso)}` : '동의 전',
        MARGIN_X + 810,
        y + 22
      );
      ctx.fillStyle = '#64748b';
      ctx.fillText(`만료 ${formatKoreanDateTime(grant.expiresAtIso)}`, MARGIN_X + 810, y + 43);
      y += 52;
    }
    y += 28;
  }

  // Section 3: Permission Grant / Replace / Revoke History
  y = ensureSpace(160, y, '3. 권한 부여 · 교체 · 회수 이력');
  y = drawSectionHeading(ctx, `3. 권한 부여 · 교체 · 회수 이력 (${rfqStatusLogs.length}건)`, y);

  if (rfqStatusLogs.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = '500 18px "Noto Sans KR", sans-serif';
    ctx.fillText('기록된 권한 상태 변경 이력이 없습니다.', MARGIN_X + 10, y + 20);
    y += 52;
  } else {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 42);
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 16px "Noto Sans KR", sans-serif';
    ctx.fillText('일시', MARGIN_X + 12, y + 27);
    ctx.fillText('대상자 (업체)', MARGIN_X + 190, y + 27);
    ctx.fillText('상태 전이', MARGIN_X + 430, y + 27);
    ctx.fillText('처리자 / 사유', MARGIN_X + 650, y + 27);
    y += 42;

    for (const log of rfqStatusLogs) {
      y = ensureSpace(54, y, '3. 권한 부여 · 교체 · 회수 이력 (계속)');
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, 50);

      ctx.fillStyle = '#334155';
      ctx.font = '500 14px "IBM Plex Mono", monospace';
      ctx.fillText(formatKoreanDateTime(log.changedAtIso), MARGIN_X + 12, y + 30);

      ctx.fillStyle = '#0f172a';
      ctx.font = '600 15px "Noto Sans KR", sans-serif';
      ctx.fillText(`${log.viewerName} (${log.companyName})`.slice(0, 20), MARGIN_X + 190, y + 30);

      const fromLabel =
        log.fromStatus === 'none'
          ? '신규'
          : GRANT_STATUS_LABEL[log.fromStatus as keyof typeof GRANT_STATUS_LABEL] || log.fromStatus;
      ctx.fillText(`${fromLabel} → ${GRANT_STATUS_LABEL[log.toStatus]}`.slice(0, 20), MARGIN_X + 430, y + 30);

      ctx.fillStyle = '#334155';
      ctx.font = '500 14px "Noto Sans KR", sans-serif';
      ctx.fillText(`${log.actorName}(${log.actorRole})`, MARGIN_X + 650, y + 22);
      ctx.fillStyle = '#64748b';
      ctx.fillText(log.reason.slice(0, 34), MARGIN_X + 650, y + 42);
      y += 50;
    }
    y += 28;
  }

  // Section 4: Complete Viewing & Blocked-Attempt Logs
  y = ensureSpace(160, y, '4. 전체 도면 열람 및 다운로드·인쇄 차단 기록');
  y = drawSectionHeading(ctx, `4. 전체 도면 열람 및 보안 차단 로그 (${rfqViewLogs.length}회)`, y);

  if (rfqViewLogs.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = '500 18px "Noto Sans KR", sans-serif';
    ctx.fillText('아직 도면 열람 기록이 없습니다.', MARGIN_X + 10, y + 20);
    y += 52;
  } else {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 42);
    ctx.strokeStyle = '#94a3b8';
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, 42);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 15px "Noto Sans KR", sans-serif';
    ctx.fillText('세션코드 / 열람자', MARGIN_X + 12, y + 27);
    ctx.fillText('공개 단계', MARGIN_X + 310, y + 27);
    ctx.fillText('시작 ~ 종료 (체류)', MARGIN_X + 470, y + 27);
    ctx.fillText('저장·인쇄·우클릭 차단 시도', MARGIN_X + 790, y + 27);
    y += 42;

    for (const vlog of rfqViewLogs) {
      y = ensureSpace(56, y, '4. 전체 도면 열람 및 보안 차단 로그 (계속)');
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, 54);

      ctx.fillStyle = '#1d4ed8';
      ctx.font = '700 14px "IBM Plex Mono", monospace';
      ctx.fillText(vlog.sessionCode || 'SES-RECORD', MARGIN_X + 12, y + 22);
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 15px "Noto Sans KR", sans-serif';
      ctx.fillText(`${vlog.viewerName} (${vlog.companyName})`.slice(0, 24), MARGIN_X + 12, y + 44);

      ctx.fillStyle = vlog.disclosureStage === 'original' ? '#15803d' : '#b45309';
      ctx.font = '700 15px "Noto Sans KR", sans-serif';
      ctx.fillText(vlog.disclosureStage === 'original' ? '원본' : '마스킹본', MARGIN_X + 310, y + 33);

      ctx.fillStyle = '#0f172a';
      ctx.font = '500 14px "IBM Plex Mono", monospace';
      ctx.fillText(
        `${formatKoreanDateTime(vlog.startedAtIso)} ~ ${vlog.endedAtIso ? formatKoreanDateTime(vlog.endedAtIso).slice(11) : '열람중'}`,
        MARGIN_X + 470,
        y + 23
      );
      ctx.fillStyle = '#475569';
      ctx.fillText(`체류 ${formatDurationKorean(vlog.durationSeconds)}`, MARGIN_X + 470, y + 44);

      const dl = vlog.blockedDownloadCount || 0;
      const pr = vlog.blockedPrintCount || 0;
      const rc = vlog.blockedRightClickCount || 0;
      const hasViolation = dl + pr + rc > 0;
      ctx.fillStyle = hasViolation ? '#b91c1c' : '#15803d';
      ctx.font = hasViolation ? '700 14px "Noto Sans KR", sans-serif' : '500 14px "Noto Sans KR", sans-serif';
      ctx.fillText(
        hasViolation
          ? `감지: 저장 ${dl} · 인쇄 ${pr} · 우클릭 ${rc}`
          : '위반 시도 없음 (정상 열람)',
        MARGIN_X + 790,
        y + 33
      );
      y += 54;
    }
  }

  drawFooter(ctx, pageNum, rfq.rfqNumber, issuedIso);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  pages.forEach((pg, index) => {
    if (index > 0) pdf.addPage();
    const imgData = pg.toDataURL('image/jpeg', 0.93);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
  });
  pdf.save(`공단브릿지_도면증거패키지_${rfq.rfqNumber}.pdf`);
}
