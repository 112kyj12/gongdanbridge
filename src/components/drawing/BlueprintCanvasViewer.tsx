import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Plus,
  Printer,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { DrawingDisclosureStage, DrawingMaskBox } from '../../types/drawingAccess';
import {
  formatDurationKorean,
  formatKoreanDateTime,
  isSafeDrawingSrc,
} from '../../types/drawingAccess';

const CANVAS_W = 1120;
const CANVAS_H = 740;

/**
 * Draws a crisp, realistic Korean industrial CNC machining blueprint directly onto Canvas
 * so users can immediately test masked vs. original disclosure without external CAD files.
 */
function paintBuiltinBlueprint(
  ctx: CanvasRenderingContext2D,
  presetKey: string,
  title: string,
  partName: string,
  fileName: string,
  buyerCompanyName: string
) {
  // Paper blueprint surface
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Outer engineering border & zone markers
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 24, CANVAS_W - 48, CANVAS_H - 48);
  ctx.lineWidth = 1;
  ctx.strokeRect(32, 32, CANVAS_W - 64, CANVAS_H - 64);

  // Subtle CAD grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 0.75;
  for (let x = 72; x < CANVAS_W - 40; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 32);
    ctx.lineTo(x, CANVAS_H - 32);
    ctx.stroke();
  }
  for (let y = 72; y < CANVAS_H - 40; y += 40) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(CANVAS_W - 32, y);
    ctx.stroke();
  }

  // Top drawing header
  ctx.fillStyle = '#334155';
  ctx.font = '600 13px "IBM Plex Mono", monospace';
  ctx.fillText(`THIRD ANGLE PROJECTION · UNIT: mm · SCALE 1:1 · FILE: ${fileName}`, 48, 58);

  const isShaft = presetKey === 'builtin:shaft_gear';

  if (!isShaft) {
    // === FLANGE BEARING HOUSING (Front View + Section A-A) ===
    const cx = 310;
    const cy = 370;

    // Centerlines
    ctx.save();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 1;
    ctx.setLineDash([14, 5, 3, 5]);
    ctx.beginPath();
    ctx.moveTo(cx - 210, cy);
    ctx.lineTo(cx + 210, cy);
    ctx.moveTo(cx, cy - 210);
    ctx.lineTo(cx, cy + 210);
    ctx.stroke();
    ctx.restore();

    // Outer flange circle Ø160
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 155, 0, Math.PI * 2);
    ctx.stroke();

    // Pitch circle Ø124 (dashed)
    ctx.save();
    ctx.strokeStyle = '#2563EB';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, 118, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 6 bolt holes (6-M8 TAP)
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3;
      const hx = cx + Math.cos(ang) * 118;
      const hy = cy + Math.sin(ang) * 118;
      ctx.beginPath();
      ctx.arc(hx, hy, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(hx, hy, 16, 0.25, Math.PI * 1.85);
      ctx.stroke();
    }

    // Inner step & precision bore Ø48 H6 (±0.005)
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.stroke();

    // Side Section A-A
    const sx = 630;
    const sy = 215;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(sx, sy, 140, 310);
    ctx.strokeRect(sx + 140, sy + 72, 110, 166);

    // Bore cutout in section
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(sx - 2, sy + 107, 254, 96);
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx, sy + 107);
    ctx.lineTo(sx + 250, sy + 107);
    ctx.moveTo(sx, sy + 203);
    ctx.lineTo(sx + 250, sy + 203);
    ctx.stroke();

    // Hatching lines in section
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    for (let x = sx + 8; x < sx + 140; x += 14) {
      ctx.beginPath();
      ctx.moveTo(x, sy);
      ctx.lineTo(x - 16, sy + 22);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, sy + 203);
      ctx.lineTo(x - 20, sy + 235);
      ctx.stroke();
    }

    // Dimension callouts (Sensitive areas aligned with DEFAULT_FLANGE_MASK_BOXES)
    ctx.strokeStyle = '#1D4ED8';
    ctx.fillStyle = '#1D4ED8';
    ctx.lineWidth = 1.3;
    ctx.font = '700 17px "IBM Plex Mono", monospace';
    // Box 1: Core bore tolerance (x:35%, y:17%, w:22%, h:11% => ~392..638, 126..207)
    ctx.beginPath();
    ctx.moveTo(cx + 34, cy - 34);
    ctx.lineTo(410, 162);
    ctx.lineTo(615, 162);
    ctx.stroke();
    ctx.fillText('Ø48.000 ±0.005 (H6)', 412, 154);
    ctx.font = '600 13px "IBM Plex Mono", monospace';
    ctx.fillText('Ra 0.4 GRINDING', 412, 184);

    // Box 2: Geometric tolerance (x:58%, y:31%, w:20%, h:12% => ~650..874, 229..318)
    ctx.strokeStyle = '#0F172A';
    ctx.fillStyle = '#0F172A';
    ctx.strokeRect(666, 244, 192, 54);
    ctx.beginPath();
    ctx.moveTo(706, 244);
    ctx.lineTo(706, 298);
    ctx.moveTo(812, 244);
    ctx.lineTo(812, 298);
    ctx.stroke();
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillText('◎', 678, 277);
    ctx.fillText('0.003', 722, 277);
    ctx.fillText('A-B', 822, 277);

    // Non-sensitive general dimensions (remain visible in masked stage for quoting)
    ctx.fillStyle = '#334155';
    ctx.font = '600 14px "IBM Plex Mono", monospace';
    ctx.fillText('OUTER Ø160.0 (GENERAL)', 210, 568);
    ctx.fillText('PCD Ø124.0 · 6-M8x1.25 TAP', 195, 594);
    ctx.fillText('TOTAL LENGTH 88.0mm', 675, 568);
    ctx.fillText('SECTION A-A', 705, 198);
  } else {
    // === DRIVE SHAFT (Stepped Precision Shaft) ===
    const yMid = 355;
    ctx.save();
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 1;
    ctx.setLineDash([16, 5, 3, 5]);
    ctx.beginPath();
    ctx.moveTo(80, yMid);
    ctx.lineTo(960, yMid);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2.5;
    // Left end
    ctx.strokeRect(120, yMid - 55, 160, 110);
    // Mid journal (precision)
    ctx.strokeRect(280, yMid - 78, 260, 156);
    // Flange collar
    ctx.strokeRect(540, yMid - 115, 70, 230);
    // Right gear spline section
    ctx.strokeRect(610, yMid - 64, 270, 128);

    // Keyway
    ctx.lineWidth = 1.6;
    ctx.strokeRect(148, yMid - 14, 96, 28);

    // Sensitive dimension 1 (x:32%, y:16%, w:24%, h:11%)
    ctx.fillStyle = '#1D4ED8';
    ctx.font = '700 17px "IBM Plex Mono", monospace';
    ctx.fillText('Ø32.000 h5 (-0.009)', 374, 152);
    ctx.font = '600 13px "IBM Plex Mono", monospace';
    ctx.fillText('CYLINDRICAL GRIND Ra 0.2', 374, 180);

    // Sensitive dimension 2 (x:58%, y:26%, w:22%, h:12%)
    ctx.strokeStyle = '#0F172A';
    ctx.fillStyle = '#0F172A';
    ctx.strokeRect(664, 212, 206, 54);
    ctx.font = '700 16px "IBM Plex Mono", monospace';
    ctx.fillText('↗  0.004  |  DATUM A', 678, 245);

    // General dimensions visible for quoting
    ctx.fillStyle = '#334155';
    ctx.font = '600 14px "IBM Plex Mono", monospace';
    ctx.fillText('TOTAL LENGTH 340.0mm · KEYWAY 8x7x60', 140, 560);
    ctx.fillText('SPLINE Z=18 M=2.0', 655, 560);
  }

  // Bottom-Right Spec & Material Block (aligned with box-material: x:64%, y:69%, w:30%, h:13%)
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.8;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(716, 512, 344, 94);
  ctx.strokeRect(716, 512, 344, 94);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13px sans-serif';
  ctx.fillText(
    isShaft ? '재질: SCM420 침탄열처리 (HRC 58~62)' : '재질: SKD11 진공열처리 (HRC 58~60)',
    730,
    538
  );
  ctx.font = '600 12px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#334155';
  ctx.fillText('표면처리: TiN PVD COATING 3μm / Ra 0.4', 730, 564);
  ctx.fillText('검사기준: 3차원 측정기(CMM) 전수 성적서 첨부', 730, 588);

  // Title Block (aligned with box-title: x:64%, y:83%, w:30%, h:11%)
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(716, 612, 344, 84);
  ctx.strokeRect(716, 612, 344, 84);
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 13px sans-serif';
  ctx.fillText(`발주처: ${buyerCompanyName} · ${partName}`, 730, 638);
  ctx.font = '600 12px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#475569';
  ctx.fillText(`DWG: ${title.slice(0, 32)}`, 730, 662);
  ctx.fillText('CONFIDENTIAL · DO NOT DISTRIBUTE', 730, 684);
}

function paintMaskBoxes(
  ctx: CanvasRenderingContext2D,
  maskBoxes: DrawingMaskBox[],
  isEditorMode: boolean
) {
  for (const box of maskBoxes) {
    const px = (box.x / 100) * CANVAS_W;
    const py = (box.y / 100) * CANVAS_H;
    const pw = (box.w / 100) * CANVAS_W;
    const ph = (box.h / 100) * CANVAS_H;

    ctx.save();
    ctx.fillStyle = isEditorMode ? 'rgba(15, 23, 42, 0.86)' : '#0F172A';
    ctx.fillRect(px, py, pw, ph);

    // Subtle diagonal security hatch inside masked box
    ctx.beginPath();
    ctx.rect(px, py, pw, ph);
    ctx.clip();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.12)';
    ctx.lineWidth = 2;
    for (let i = -ph; i < pw + ph; i += 14) {
      ctx.beginPath();
      ctx.moveTo(px + i, py);
      ctx.lineTo(px + i - ph, py + ph);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);

    ctx.fillStyle = '#FEF3C7';
    ctx.font = '700 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelText = `비공개 마스킹 · ${box.label}`;
    ctx.fillText(labelText, px + pw / 2, py + ph / 2, Math.max(40, pw - 12));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

function paintPersonalWatermark(
  ctx: CanvasRenderingContext2D,
  viewerName: string,
  companyName: string,
  disclosureStage: DrawingDisclosureStage,
  openedAtText: string,
  sessionCode: string
) {
  const stageTag = disclosureStage === 'original' ? '원본(선정업체)' : '마스킹본(견적용)';
  const line1 = `${viewerName} · ${companyName} · ${openedAtText}`;
  const line2 = `공단브릿지 보안열람 (${stageTag}) · ${sessionCode} · 복제·촬영·전달 금지`;

  // Dense full-canvas diagonal watermark so phone camera photos always capture viewer identity
  ctx.save();
  ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
  ctx.rotate((-26 * Math.PI) / 180);
  ctx.textAlign = 'center';

  for (let row = -5; row <= 5; row++) {
    for (let col = -2; col <= 2; col++) {
      const x = col * 370 + (row % 2 === 0 ? 0 : 120);
      const y = row * 125;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.font = '700 15px "Noto Sans KR", sans-serif';
      ctx.fillText(line1, x, y);
      ctx.fillStyle = 'rgba(185, 28, 28, 0.14)';
      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillText(line2, x, y + 18);
    }
  }
  ctx.restore();

  // Corner Session Identifier Stamp baked directly into canvas pixels
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fillRect(CANVAS_W - 270, CANVAS_H - 46, 246, 30);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 12px "IBM Plex Mono", monospace';
  ctx.fillText(`SESSION ${sessionCode} · ${viewerName}`, CANVAS_W - 258, CANVAS_H - 27);
  ctx.restore();
}

interface BlueprintMaskEditorProps {
  drawingImageUrl: string;
  drawingFileName: string;
  title: string;
  partName: string;
  buyerCompanyName: string;
  maskBoxes: DrawingMaskBox[];
  onChangeMaskBoxes: (boxes: DrawingMaskBox[]) => void;
}

export const BlueprintMaskEditor: React.FC<BlueprintMaskEditorProps> = ({
  drawingImageUrl,
  drawingFileName,
  title,
  partName,
  buyerCompanyName,
  maskBoxes,
  onChangeMaskBoxes,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [previewMasked, setPreviewMasked] = useState(true);
  const [newBoxLabel, setNewBoxLabel] = useState('핵심 치수·공차');
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const renderOverlays = () => {
      if (previewMasked) {
        paintMaskBoxes(ctx, maskBoxes, true);
      }
      if (dragStart && dragCurrent) {
        const x = Math.min(dragStart.x, dragCurrent.x);
        const y = Math.min(dragStart.y, dragCurrent.y);
        const w = Math.abs(dragCurrent.x - dragStart.x);
        const h = Math.abs(dragCurrent.y - dragStart.y);
        ctx.save();
        ctx.fillStyle = 'rgba(245, 158, 11, 0.25)';
        ctx.strokeStyle = '#D97706';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.fillRect((x / 100) * CANVAS_W, (y / 100) * CANVAS_H, (w / 100) * CANVAS_W, (h / 100) * CANVAS_H);
        ctx.strokeRect((x / 100) * CANVAS_W, (y / 100) * CANVAS_H, (w / 100) * CANVAS_W, (h / 100) * CANVAS_H);
        ctx.restore();
      }
    };

    if (!isSafeDrawingSrc(drawingImageUrl) || drawingImageUrl.startsWith('builtin:')) {
      paintBuiltinBlueprint(
        ctx,
        drawingImageUrl || 'builtin:flange_housing',
        title || '정밀 가공품',
        partName || '가공 부품',
        drawingFileName || 'drawing.dwg',
        buyerCompanyName || '발주사'
      );
      renderOverlays();
      return;
    }

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      const scale = Math.min((CANVAS_W - 40) / img.width, (CANVAS_H - 40) / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, (CANVAS_W - drawW) / 2, (CANVAS_H - drawH) / 2, drawW, drawH);
      renderOverlays();
    };
    img.src = drawingImageUrl;
  }, [drawingImageUrl, drawingFileName, title, partName, buyerCompanyName, maskBoxes, previewMasked, dragStart, dragCurrent]);

  const toPercentCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!previewMasked || maskBoxes.length >= 10) return;
    const pt = toPercentCoords(e);
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragStart) return;
    setDragCurrent(toPercentCoords(e));
  };

  const handleMouseUp = () => {
    if (!dragStart || !dragCurrent) return;
    const x = Math.round(Math.min(dragStart.x, dragCurrent.x) * 10) / 10;
    const y = Math.round(Math.min(dragStart.y, dragCurrent.y) * 10) / 10;
    const w = Math.round(Math.abs(dragCurrent.x - dragStart.x) * 10) / 10;
    const h = Math.round(Math.abs(dragCurrent.y - dragStart.y) * 10) / 10;
    setDragStart(null);
    setDragCurrent(null);

    if (w >= 4 && h >= 4 && maskBoxes.length < 10) {
      onChangeMaskBoxes([
        ...maskBoxes,
        {
          id: `mask_${Date.now()}`,
          label: newBoxLabel.trim() || '핵심 치수',
          x,
          y,
          w,
          h,
        },
      ]);
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold text-slate-900">
            견적 단계 마스킹 영역 설정 (도면 위를 드래그해 가림 영역 추가 · 최대 10개)
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            견적 단계에서는 지정한 마스킹 영역이 검정 블록으로 덮여 공개되며, 업체 선정 후 발주자 확인을 거쳐야 원본이 열립니다.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setPreviewMasked(true)}
            className={`px-2.5 py-1.5 rounded-md font-semibold inline-flex items-center gap-1 ${
              previewMasked ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <EyeOff className="w-3.5 h-3.5" />
            마스킹본 보기
          </button>
          <button
            type="button"
            onClick={() => setPreviewMasked(false)}
            className={`px-2.5 py-1.5 rounded-md font-semibold inline-flex items-center gap-1 ${
              !previewMasked ? 'bg-blue-700 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            원본 보기
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newBoxLabel}
          onChange={(e) => setNewBoxLabel(e.target.value)}
          maxLength={24}
          placeholder="드래그할 마스킹 항목명 (예: 내경 공차)"
          className="flex-1 min-w-[180px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
        />
        <button
          type="button"
          disabled={maskBoxes.length >= 10}
          onClick={() => {
            setPreviewMasked(true);
            onChangeMaskBoxes([
              ...maskBoxes,
              {
                id: `mask_${Date.now()}`,
                label: newBoxLabel.trim() || '핵심 치수',
                x: 24 + (maskBoxes.length % 4) * 8,
                y: 24 + (maskBoxes.length % 3) * 12,
                w: 20,
                h: 11,
              },
            ]);
          }}
          className="px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 inline-flex items-center gap-1 disabled:opacity-40"
        >
          <Plus className="w-3.5 h-3.5" />
          가림 영역 빠른 추가
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-300 bg-white">
        <canvas
          ref={canvasRef}
          width={CANVAS_W}
          height={CANVAS_H}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          className={`block w-full h-auto ${previewMasked ? 'cursor-crosshair' : 'cursor-default'}`}
        />
      </div>

      {maskBoxes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {maskBoxes.map((box) => (
            <div
              key={box.id}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700"
            >
              <span>{box.label}</span>
              <button
                type="button"
                onClick={() => onChangeMaskBoxes(maskBoxes.filter((b) => b.id !== box.id))}
                className="text-slate-400 hover:text-red-600"
                aria-label={`${box.label} 마스킹 제거`}
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export interface ViewerViolationCounts {
  blockedDownloadCount: number;
  blockedPrintCount: number;
  blockedRightClickCount: number;
  violationSummary: string;
}

interface BlueprintSecureViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  rfqTitle: string;
  rfqNumber: string;
  partName: string;
  buyerCompanyName: string;
  drawingFileName: string;
  drawingImageUrl: string;
  maskedFields: string[];
  maskBoxes: DrawingMaskBox[];
  disclosureStage: DrawingDisclosureStage;
  viewerName: string;
  companyName: string;
  viewerPhoneMasked: string;
  expiresAtIso: string;
  sessionCode: string;
  onSessionStart: (sessionCode: string) => Promise<string | null>;
  onSessionUpdate: (
    viewLogId: string,
    durationSeconds: number,
    endedAtIso: string,
    violations: ViewerViolationCounts
  ) => Promise<void>;
}

export const BlueprintSecureViewerModal: React.FC<BlueprintSecureViewerModalProps> = ({
  isOpen,
  onClose,
  rfqTitle,
  rfqNumber,
  partName,
  buyerCompanyName,
  drawingFileName,
  drawingImageUrl,
  maskedFields,
  maskBoxes,
  disclosureStage,
  viewerName,
  companyName,
  viewerPhoneMasked,
  expiresAtIso,
  sessionCode,
  onSessionStart,
  onSessionUpdate,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [securityAlert, setSecurityAlert] = useState<string | null>(null);
  const [blurredForGuard, setBlurredForGuard] = useState(false);

  const viewLogIdRef = useRef<string | null>(null);
  const startedAtMsRef = useRef<number>(Date.now());
  const openedAtLabelRef = useRef<string>(formatKoreanDateTime(new Date().toISOString()));
  const violationsRef = useRef<ViewerViolationCounts>({
    blockedDownloadCount: 0,
    blockedPrintCount: 0,
    blockedRightClickCount: 0,
    violationSummary: '',
  });
  const onSessionStartRef = useRef(onSessionStart);
  const onSessionUpdateRef = useRef(onSessionUpdate);

  useEffect(() => {
    onSessionStartRef.current = onSessionStart;
    onSessionUpdateRef.current = onSessionUpdate;
  }, [onSessionStart, onSessionUpdate]);

  const flushSessionLog = (endedAtIso: string) => {
    if (!viewLogIdRef.current) return;
    const secs = Math.max(1, Math.floor((Date.now() - startedAtMsRef.current) / 1000));
    void onSessionUpdateRef.current(
      viewLogIdRef.current,
      secs,
      endedAtIso,
      { ...violationsRef.current }
    );
  };

  const recordViolation = (kind: 'download' | 'print' | 'right_click', message: string) => {
    if (kind === 'download') {
      violationsRef.current.blockedDownloadCount += 1;
    } else if (kind === 'print') {
      violationsRef.current.blockedPrintCount += 1;
    } else {
      violationsRef.current.blockedRightClickCount += 1;
    }
    const { blockedDownloadCount, blockedPrintCount, blockedRightClickCount } = violationsRef.current;
    violationsRef.current.violationSummary = `저장 ${blockedDownloadCount}회 · 인쇄 ${blockedPrintCount}회 · 우클릭 ${blockedRightClickCount}회`;
    setSecurityAlert(`${message} (시도 기록이 발주자 감사 로그에 즉시 저장되었습니다)`);
    flushSessionLog(new Date().toISOString());
  };

  // Session lifecycle & elapsed timer
  useEffect(() => {
    if (!isOpen) return;
    startedAtMsRef.current = Date.now();
    openedAtLabelRef.current = formatKoreanDateTime(new Date().toISOString());
    violationsRef.current = {
      blockedDownloadCount: 0,
      blockedPrintCount: 0,
      blockedRightClickCount: 0,
      violationSummary: '',
    };
    setElapsedSeconds(0);
    setZoom(1);
    setSecurityAlert(null);

    let cancelled = false;
    void onSessionStartRef.current(sessionCode).then((logId) => {
      if (!cancelled) {
        viewLogIdRef.current = logId;
      }
    });

    const tickInterval = window.setInterval(() => {
      const secs = Math.max(1, Math.floor((Date.now() - startedAtMsRef.current) / 1000));
      setElapsedSeconds(secs);
    }, 1000);

    const heartbeatInterval = window.setInterval(() => {
      flushSessionLog(new Date().toISOString());
    }, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(tickInterval);
      window.clearInterval(heartbeatInterval);
      if (viewLogIdRef.current) {
        flushSessionLog(new Date().toISOString());
        viewLogIdRef.current = null;
      }
    };
  }, [isOpen, sessionCode]);

  // Block download, print, copy shortcuts while viewer is open & log attempts
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === 'p') {
        e.preventDefault();
        recordViolation('print', '도면 인쇄(Ctrl+P)가 차단되었습니다.');
        return;
      }
      if ((e.ctrlKey || e.metaKey) && ['s', 'c', 'u'].includes(key)) {
        e.preventDefault();
        recordViolation('download', '도면 다운로드·복사 단축키가 차단되었습니다.');
        return;
      }
      if (e.key === 'PrintScreen') {
        e.preventDefault();
        setBlurredForGuard(true);
        recordViolation('download', '화면 캡처 시도가 감지되어 도면을 일시 가림 처리했습니다.');
        window.setTimeout(() => setBlurredForGuard(false), 2500);
      }
      if (e.key === 'Escape') {
        onClose();
      }
    };

    const handleBeforePrint = () => {
      recordViolation('print', '도면 인쇄 시도가 감지되어 차단되었습니다.');
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('beforeprint', handleBeforePrint);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('beforeprint', handleBeforePrint);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!securityAlert) return;
    const timer = window.setTimeout(() => setSecurityAlert(null), 4500);
    return () => window.clearTimeout(timer);
  }, [securityAlert]);

  // Paint blueprint + optional masking + full-screen diagonal personal watermark + corner session code
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const finalizeLayers = () => {
      if (disclosureStage === 'masked') {
        paintMaskBoxes(ctx, maskBoxes, false);
      }
      paintPersonalWatermark(
        ctx,
        viewerName,
        companyName,
        disclosureStage,
        openedAtLabelRef.current,
        sessionCode
      );
    };

    if (!isSafeDrawingSrc(drawingImageUrl) || drawingImageUrl.startsWith('builtin:')) {
      paintBuiltinBlueprint(
        ctx,
        drawingImageUrl || 'builtin:flange_housing',
        rfqTitle,
        partName,
        drawingFileName,
        buyerCompanyName
      );
      finalizeLayers();
      return;
    }

    const img = new Image();
    img.onload = () => {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      const scale = Math.min((CANVAS_W - 40) / img.width, (CANVAS_H - 40) / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, (CANVAS_W - drawW) / 2, (CANVAS_H - drawH) / 2, drawW, drawH);
      finalizeLayers();
    };
    img.src = drawingImageUrl;
  }, [
    isOpen,
    drawingImageUrl,
    drawingFileName,
    rfqTitle,
    partName,
    buyerCompanyName,
    maskBoxes,
    disclosureStage,
    viewerName,
    companyName,
    sessionCode,
  ]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/92 backdrop-blur-xs select-none print:hidden"
      onContextMenu={(e) => {
        e.preventDefault();
        recordViolation('right_click', '우클릭 저장 및 복사가 금지된 열람 전용 뷰어입니다.');
      }}
    >
      {/* Top Viewer Toolbar */}
      <header className="border-b border-slate-800 bg-slate-950 px-3 sm:px-5 py-3 text-white">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-mono-num font-bold text-slate-300">{rfqNumber}</span>
              <span className="text-slate-600">·</span>
              <span
                className={`font-bold ${
                  disclosureStage === 'original' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {disclosureStage === 'original'
                  ? '원본 공개 (선정 업체 확인 부여)'
                  : '마스킹본 공개 (견적 단계 · 핵심 항목 비공개)'}
              </span>
              <span className="text-slate-600">·</span>
              <span className="font-mono-num font-bold text-blue-300">세션 {sessionCode}</span>
            </div>
            <h2 className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
              {rfqTitle} — {drawingFileName}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-mono-num text-emerald-300">
              <Clock className="w-3.5 h-3.5" />
              <span>열람 중 {formatDurationKorean(elapsedSeconds)}</span>
            </div>

            <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-900">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Math.round((z - 0.25) * 100) / 100))}
                className="p-2 text-slate-300 hover:text-white min-h-[38px] min-w-[38px] flex items-center justify-center"
                aria-label="축소"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="px-2 text-xs font-mono-num text-slate-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2, Math.round((z + 0.25) * 100) / 100))}
                className="p-2 text-slate-300 hover:text-white min-h-[38px] min-w-[38px] flex items-center justify-center"
                aria-label="확대"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                recordViolation('print', '다운로드 및 인쇄는 보안 정책에 의해 차단됩니다.')
              }
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2 text-xs text-slate-400 hover:text-red-300"
              title="다운로드·인쇄 기본 금지"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>인쇄·저장 금지</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3.5 py-2 min-h-[38px] text-xs font-bold text-slate-950 hover:bg-slate-200"
            >
              <X className="w-4 h-4" />
              <span>열람 종료 (기록 저장)</span>
            </button>
          </div>
        </div>
      </header>

      {/* Viewer Identity & Security Notice Bar */}
      <div className="border-b border-slate-800 bg-slate-900 px-3 sm:px-5 py-2 text-[11px] text-slate-300">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-1 font-semibold text-white">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              개인 열람자: {viewerName} ({companyName}{viewerPhoneMasked ? ` · ${viewerPhoneMasked}` : ''})
            </span>
            <span className="text-slate-500">|</span>
            <span>발주처: {buyerCompanyName}</span>
            <span className="text-slate-500">|</span>
            <span className="font-mono-num">권한 만료: {formatKoreanDateTime(expiresAtIso)}</span>
          </div>
          <span className="text-amber-300 font-medium">
            열람 시각·체류 시간·저장/인쇄/우클릭 시도가 발주자 감사 로그에 자동 기록됩니다.
          </span>
        </div>
      </div>

      {securityAlert && (
        <div className="bg-red-950/90 border-b border-red-800 px-4 py-2 text-center text-xs font-semibold text-red-100 flex items-center justify-center gap-2">
          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
          <span>{securityAlert}</span>
        </div>
      )}

      {/* Main Canvas Viewport + Right Spec Panel */}
      <div className="flex-1 overflow-auto p-3 sm:p-5">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-9 relative overflow-auto rounded-xl border border-slate-800 bg-slate-900 p-2 sm:p-3">
            {/* Corner Session Code Overlay */}
            <div className="pointer-events-none sticky top-2 left-2 z-10 inline-flex items-center gap-2 rounded-md border border-slate-700 bg-slate-950/85 px-2.5 py-1 text-[11px] font-mono-num font-bold text-slate-100">
              <span>열람 세션 코드: {sessionCode}</span>
              <span className="text-slate-500">|</span>
              <span>{viewerName} · {companyName}</span>
            </div>

            <div
              className="mx-auto mt-1 transition-transform origin-top-left"
              style={{ width: `${Math.round(zoom * 100)}%` }}
            >
              <canvas
                ref={canvasRef}
                width={CANVAS_W}
                height={CANVAS_H}
                draggable={false}
                className={`block w-full h-auto rounded-lg transition-all ${
                  blurredForGuard ? 'blur-xl opacity-40' : ''
                }`}
              />
            </div>
          </div>

          <aside className="lg:col-span-3 rounded-xl border border-slate-800 bg-slate-900 p-4 text-slate-200 space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                공개 단계 및 보안 정책
              </div>
              <div className="mt-1.5 text-sm font-bold text-white">
                {disclosureStage === 'original' ? '원본 도면 (전체 사양 공개)' : '마스킹본 (견적 산출용)'}
              </div>
              <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                {disclosureStage === 'original'
                  ? '발주자가 선정 업체 확인 후 원본 공개를 부여했습니다. 핵심 공차·재질·열처리 사양이 모두 표시됩니다.'
                  : '견적 단계에서는 발주자가 지정한 핵심 치수·공차·재질 항목이 마스킹 처리됩니다.'}
              </p>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="text-xs font-bold text-white mb-2 flex items-center gap-1.5">
                {disclosureStage === 'masked' ? (
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Eye className="w-3.5 h-3.5 text-emerald-400" />
                )}
                발주자 지정 보호 항목 ({maskedFields.length}건)
              </div>
              {maskedFields.length === 0 ? (
                <p className="text-xs text-slate-500">별도 지정된 텍스트 마스킹 항목이 없습니다.</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {maskedFields.map((field) => (
                    <li
                      key={field}
                      className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2"
                    >
                      <div className="font-medium text-slate-300">{field}</div>
                      <div
                        className={`mt-0.5 font-mono-num text-[11px] ${
                          disclosureStage === 'masked' ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        {disclosureStage === 'masked'
                          ? '[견적 단계 비공개 · 마스킹 처리]'
                          : '원본 도면에서 확인 가능'}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="border-t border-slate-800 pt-3 text-[11px] text-slate-400 space-y-1.5">
              <div className="flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  화면 전체에 대각선 개인 워터마크와 모서리 세션 코드({sessionCode})가 적용되어 휴대폰 촬영 시에도 열람자가 식별됩니다.
                </span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

