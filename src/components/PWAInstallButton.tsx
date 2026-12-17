import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'banner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'compact' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installing, setInstalling] = useState(false);

  // Already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        await install();
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      {variant === 'banner' ? (
        <button
          type="button"
          disabled={installing}
          onClick={() => void handleClick()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          {installing ? '설치 중...' : isInstallable ? '앱으로 바로 설치' : '홈 화면에 앱 저장'}
        </button>
      ) : (
        <button
          type="button"
          disabled={installing}
          onClick={() => void handleClick()}
          className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          {installing ? '설치 중...' : '앱 설치'}
        </button>
      )}

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png?v=2"
                  alt="공단브릿지 앱 아이콘"
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl shadow-sm shrink-0 object-cover"
                />
                <div>
                  <h3 className="text-base font-bold text-slate-950 leading-tight">
                    공단브릿지 앱으로 저장
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    홈 화면에 아이콘을 추가해 일반 앱처럼 바로 열 수 있습니다
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="닫기"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 bg-slate-50 border border-slate-200 rounded-xl p-3.5 break-keep">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-blue-700 shrink-0">1.</span>
                  <span>
                    Safari 브라우저 하단의{' '}
                    <strong className="inline-flex items-center gap-0.5 text-slate-950">
                      <Share className="w-3.5 h-3.5 text-blue-700" />
                      공유
                    </strong>{' '}
                    버튼을 누르세요.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-blue-700 shrink-0">2.</span>
                  <span>
                    메뉴를 아래로 내려 <strong className="text-slate-950">홈 화면에 추가</strong>를 선택하세요.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-blue-700 shrink-0">3.</span>
                  <span>
                    우측 상단 <strong className="text-slate-950">추가</strong>를 누르면 공단브릿지 앱 아이콘이 생성됩니다.
                  </span>
                </li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs sm:text-sm text-slate-700 break-keep">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="font-bold text-slate-950 text-xs">안드로이드 (크롬 · 삼성 인터넷)</div>
                  <p className="leading-relaxed">
                    브라우저 우측 상단 <strong className="text-slate-950">메뉴(⋮)</strong> →{' '}
                    <strong className="text-slate-950">앱 설치</strong> 또는{' '}
                    <strong className="text-slate-950">홈 화면에 추가</strong>를 눌러 설치하세요.
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="font-bold text-slate-950 text-xs">아이폰 (Safari)</div>
                  <p className="leading-relaxed">
                    하단 <strong className="text-slate-950">공유</strong> 버튼 →{' '}
                    <strong className="text-slate-950">홈 화면에 추가</strong>를 선택하세요.
                  </p>
                </div>
                <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 text-xs text-blue-900 leading-relaxed">
                  미리보기 창에서는 자동 설치 팝업이 제한될 수 있습니다. 휴대폰 기본 브라우저(크롬·사파리)에서 앱 주소로 열면 바로 설치할 수 있습니다.
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <a
                href="/pwa-512x512.png?v=2"
                download="gongdan-bridge-icon-512x512.png"
                className="w-full min-h-[40px] py-2 text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 rounded-xl hover:bg-blue-100 transition-colors flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                구글 플레이용 앱 아이콘 저장 (512×512 PNG)
              </a>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full min-h-[42px] py-2.5 text-xs font-bold bg-slate-950 text-white rounded-xl hover:bg-slate-800 transition-colors"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
