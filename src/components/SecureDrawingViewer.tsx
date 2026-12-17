import React, { useEffect, useRef, useState } from 'react';
import {
  Eye,
  FileText,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Quote, QuoteVisibilityScope } from '../types/sihwa';
import { isSafeImageSrc } from '../utils/imageUpload';

export const VISIBILITY_SCOPE_LABELS: Record<QuoteVisibilityScope, string> = {
  designated_only: '지정 거래처 전용 (이메일 일치 계정만 열람)',
  partner_verified: '로그인 인증 사업자 열람 가능',
  internal_only: '발행자 내부 보관 전용 (외부 비공개)',
};

export const VISIBILITY_SCOPE_SHORT: Record<QuoteVisibilityScope, string> = {
  designated_only: '지정 거래처 전용',
  partner_verified: '인증 사업자 공개',
  internal_only: '내부 보관 전용',
};

interface SecureDrawingViewerProps {
  quote: Quote | null;
  viewerLabel: string;
  isOwner: boolean;
  onClose: () => void;
  onDownloadPdf?: (quote: Quote) => void;
}

export const SecureDrawingViewer: React.FC<SecureDrawingViewerProps> = ({
  quote,
  viewerLabel,
  isOwner,
  onClose,
  onDownloadPdf,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [drawingLoaded, setDrawingLoaded] = useState(false);
  const [drawingError, setDrawingError] = useState<string | null>(null);
  const [securityNotice, setSecurityNotice] = useState<string | null>(null);

  const hasDrawing = Boolean(quote?.drawingImageUrl && isSafeImageSrc(quote.drawingImageUrl));
  const preventRedistribution = quote?.preventRedistribution !== false;
  const scope: QuoteVisibilityScope = quote?.visibilityScope || 'designated_only';
  const watermarkLine =
    quote?.watermarkText ||
    `공단브릿지 출처 · ${quote?.senderCompany || '발행업체'} → ${
      quote?.recipientCompany || '수신업체'
    } · 무단배포금지`;

  // Block copy / save / print shortcuts while secure viewer is open
  useEffect(() => {
    if (!quote) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (!preventRedistribution && !hasDrawing) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && (key === 's' || key === 'p' || key === 'c' || key === 'u')) {
        e.preventDefault();
        setSecurityNotice(
          '무단배포 방지 모드: 견적서 및 가공도면은 공단브릿지 사이트 내에서만 안전하게 열람할 수 있습니다.'
        );
      }
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        setSecurityNotice('화면 캡처 및 외부 유출이 제한된 보안 문서입니다.');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [quote, preventRedistribution, hasDrawing, onClose]);

  // Render machining blueprint strictly onto HTML5 Canvas with baked-in provenance watermark
  useEffect(() => {
    if (!quote || !hasDrawing || !quote.drawingImageUrl) {
      setDrawingLoaded(false);
      setDrawingError(null);
      return;
    }

    let cancelled = false;
    setDrawingLoaded(false);
    setDrawingError(null);

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled || !canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const baseWidth = Math.min(1100, Math.max(680, img.width));
      const scale = baseWidth / Math.max(1, img.width);
      const width = Math.round(img.width * scale * zoom);
      const height = Math.round(img.height * scale * zoom);

      canvas.width = width;
      canvas.height = height;

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      // Bake anti-leakage diagonal provenance watermark directly into canvas pixels
      const stampTime = new Date().toLocaleString('ko-KR', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
      const stampTextA = `${watermarkLine}`;
      const stampTextB = `사이트 내 전용 열람 · 열람자: ${viewerLabel || '로그인 사업자'} · ${stampTime}`;

      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate((-24 * Math.PI) / 180);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const stepX = Math.max(360, Math.round(420 * zoom));
      const stepY = Math.max(150, Math.round(170 * zoom));
      for (let y = -height; y <= height; y += stepY) {
        for (let x = -width; x <= width; x += stepX) {
          ctx.font = `700 ${Math.round(14 * zoom)}px "Noto Sans KR", sans-serif`;
          ctx.fillStyle = 'rgba(29, 78, 216, 0.22)';
          ctx.fillText(stampTextA, x, y);

          ctx.font = `600 ${Math.round(11 * zoom)}px "Noto Sans KR", sans-serif`;
          ctx.fillStyle = 'rgba(185, 28, 28, 0.22)';
          ctx.fillText(stampTextB, x, y + Math.round(20 * zoom));
        }
      }
      ctx.restore();

      // Bottom provenance security bar inside canvas
      const barH = Math.max(32, Math.round(34 * zoom));
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(0, height - barH, width, barH);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `600 ${Math.round(11 * zoom)}px "Noto Sans KR", sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        `공단브릿지 보안 도면 뷰어 · ${quote.drawingFileName || '가공도면'} · 외부 저장 및 무단배포 금지`,
        14,
        height - barH / 2
      );

      setDrawingLoaded(true);
    };
    img.onerror = () => {
      if (!cancelled) {
        setDrawingError('도면 이미지를 보안 캔버스에 불러올 수 없습니다.');
      }
    };
    img.src = quote.drawingImageUrl;

    return () => {
      cancelled = true;
    };
  }, [quote, hasDrawing, zoom, watermarkLine, viewerLabel]);

  if (!quote) return null;

  const canDownloadPdf = Boolean(onDownloadPdf) && (isOwner || !preventRedistribution);

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      onContextMenu={(e) => {
        if (preventRedistribution || hasDrawing) {
          e.preventDefault();
          setSecurityNotice('우클릭 저장 및 복사가 제한된 공단브릿지 보안 문서입니다.');
        }
      }}
    >
      <div
        className={`w-full max-w-4xl bg-white rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden ${
          preventRedistribution ? 'select-none' : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Security Bar */}
        <div className="bg-slate-950 text-white px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-blue-300">
              <span className="inline-flex items-center gap-1">
                <Lock className="w-3.5 h-3.5" />
                공단브릿지 보안 열람
              </span>
              <span>·</span>
              <span>{VISIBILITY_SCOPE_SHORT[scope]}</span>
              {preventRedistribution && (
                <>
                  <span>·</span>
                  <span className="text-amber-300">무단배포 금지</span>
                </>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
              {quote.senderCompany} → {quote.recipientCompany} 견적서
              {quote.quoteNumber ? ` (${quote.quoteNumber})` : ''}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="보안 뷰어 닫기"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 relative">
          {securityNotice && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs font-semibold text-amber-900 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{securityNotice}</span>
            </div>
          )}

          {/* Provenance & Scope Banner */}
          <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="space-y-1 min-w-0">
              <div className="font-bold text-blue-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                출처 워터마크: <span className="truncate">{watermarkLine}</span>
              </div>
              <div className="text-slate-600">
                공개 범위: <strong className="text-slate-900">{VISIBILITY_SCOPE_LABELS[scope]}</strong>
                {' · '}열람 계정: <span className="font-mono-num">{viewerLabel || '로그인 사용자'}</span>
              </div>
            </div>
            {canDownloadPdf ? (
              <button
                type="button"
                onClick={() => onDownloadPdf?.(quote)}
                className="px-3 py-2 text-xs font-bold bg-blue-700 text-white rounded-lg hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                워터마크 PDF 저장 (도면 제외)
              </button>
            ) : (
              <span className="text-[11px] font-bold text-rose-700 whitespace-nowrap shrink-0">
                외부 PDF 다운로드 차단됨 (사이트 내 열람 전용)
              </span>
            )}
          </div>

          {/* Watermarked Quote Details Box */}
          <div className="relative border border-slate-200 rounded-xl p-4 bg-white overflow-hidden">
            {/* Background diagonal watermark overlay inside the quote card */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex flex-col justify-around items-center opacity-[0.09] -rotate-12 overflow-hidden"
            >
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="text-sm sm:text-base font-extrabold text-blue-900 whitespace-nowrap tracking-wide"
                >
                  {watermarkLine} · {viewerLabel}
                </div>
              ))}
            </div>

            <div className="relative z-10 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                <div className="flex items-center gap-1.5 text-sm font-bold text-slate-950">
                  <FileText className="w-4 h-4 text-blue-700" />
                  견적 품목 명세
                </div>
                <div className="text-xs text-slate-600 font-mono-num">
                  발행: {quote.senderCompany}
                  {quote.senderPhone ? ` (${quote.senderPhone})` : ''}
                  {quote.deliveryDate ? ` · 납기: ${quote.deliveryDate}` : ''}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-y border-slate-200 text-slate-600">
                      <th className="py-2 px-2.5 text-left font-bold">품명</th>
                      <th className="py-2 px-2.5 text-left font-bold">규격</th>
                      <th className="py-2 px-2.5 text-left font-bold">재질</th>
                      <th className="py-2 px-2.5 text-right font-bold">수량</th>
                      <th className="py-2 px-2.5 text-right font-bold">단가</th>
                      <th className="py-2 px-2.5 text-right font-bold">금액</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {quote.items.map((item, idx) => (
                      <tr key={idx}>
                        <td className="py-2 px-2.5 font-semibold text-slate-900">{item.itemName}</td>
                        <td className="py-2 px-2.5 text-slate-600">{item.spec || '-'}</td>
                        <td className="py-2 px-2.5 text-slate-600">{item.material || '-'}</td>
                        <td className="py-2 px-2.5 text-right font-mono-num">
                          {item.quantity.toLocaleString('ko-KR')}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono-num">
                          ₩{item.unitPrice.toLocaleString('ko-KR')}
                        </td>
                        <td className="py-2 px-2.5 text-right font-bold font-mono-num text-slate-950">
                          ₩{item.amount.toLocaleString('ko-KR')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-4 pt-2.5 border-t border-slate-200 text-xs font-mono-num">
                <span className="text-slate-600">
                  공급가액 <strong>₩{quote.supplyAmount.toLocaleString('ko-KR')}</strong>
                </span>
                <span className="text-slate-600">
                  부가세 <strong>₩{quote.vatAmount.toLocaleString('ko-KR')}</strong>
                </span>
                <span className="text-sm font-bold text-blue-700">
                  합계 ₩{quote.totalAmount.toLocaleString('ko-KR')}
                </span>
              </div>

              {quote.notes && (
                <div className="p-2.5 bg-slate-50 rounded-lg text-xs text-slate-700">
                  <strong className="text-slate-900">특이사항:</strong> {quote.notes}
                </div>
              )}
            </div>
          </div>

          {/* In-Site-Only Machining Blueprint Canvas Viewer */}
          <div className="border border-slate-300 rounded-xl overflow-hidden bg-slate-900">
            <div className="px-4 py-2.5 bg-slate-800 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Eye className="w-4 h-4 text-sky-400" />
                <span>사이트 내 전용 가공도면 확인</span>
                {quote.drawingFileName && (
                  <span className="text-slate-300 font-normal">({quote.drawingFileName})</span>
                )}
              </div>
              {hasDrawing && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.25).toFixed(2))))}
                    className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white"
                    aria-label="도면 축소"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-xs font-mono-num px-1.5 text-slate-200">
                    {Math.round(zoom * 100)}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
                    className="p-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white"
                    aria-label="도면 확대"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {hasDrawing ? (
              <div className="p-3 bg-slate-950 overflow-auto max-h-[460px] flex flex-col items-center">
                {drawingError ? (
                  <div className="py-10 text-xs text-rose-300">{drawingError}</div>
                ) : (
                  <>
                    {!drawingLoaded && (
                      <div className="py-6 text-xs text-slate-400">
                        보안 워터마크를 도면에 합성하는 중...
                      </div>
                    )}
                    <canvas
                      ref={canvasRef}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setSecurityNotice('가공도면은 저장·다운로드할 수 없으며 사이트 내에서만 확인 가능합니다.');
                      }}
                      className="max-w-full rounded-lg shadow-lg cursor-default"
                    />
                  </>
                )}
                <p className="text-[11px] text-slate-400 mt-2.5 text-center break-keep">
                  가공도면은 외부 파일 유출 방지를 위해 PDF에 첨부되지 않으며, 공단브릿지 보안 캔버스에서만 열람됩니다.
                </p>
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-400 bg-slate-900">
                이 견적서에는 첨부된 가공도면이 없습니다.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
