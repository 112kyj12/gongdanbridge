import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Building2,
  Eye,
  FileLock2,
  History,
  LogIn,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../../lib/firebase';
import type { Business, Review, SiteNotificationType } from '../../types/sihwa';
import type {
  DrawingAccount,
  DrawingActorRole,
  DrawingGrant,
  DrawingMaskBox,
  DrawingRfq,
  DrawingStatusLog,
  DrawingViewLog,
  RfqQuoteSubmission,
} from '../../types/drawingAccess';
import {
  calculateGrantExpiryIso,
  computeSha256Hex,
  generateSessionCode,
  getEffectiveGrantStatus,
  isSharedAccountName,
  maskPhoneNumber,
  NDA_TERMS_VERSION,
} from '../../types/drawingAccess';
import { BuyerRfqScreen } from './BuyerRfqScreen';
import { CompanyRepScreen } from './CompanyRepScreen';
import { IndividualViewerScreen } from './IndividualViewerScreen';
import { BuyerAuditLogScreen } from './BuyerAuditLogScreen';
import { NdaAgreementModal } from './NdaAgreementModal';
import {
  BlueprintSecureViewerModal,
  type ViewerViolationCounts,
} from './BlueprintCanvasViewer';

type DrawingScreenTab = 'buyer_rfq' | 'company_rep' | 'individual' | 'buyer_audit';

interface DrawingAccessHubProps {
  currentUser: User | null;
  userCompanyName?: string;
  directoryBusinesses: Business[];
  reviews?: Review[];
  preselectedBusinessId?: string | null;
  onClearPreselectedBusiness?: () => void;
  onRequireSignIn: () => void;
}

function makeShortId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function makeInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'INV-';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export const DrawingAccessHub: React.FC<DrawingAccessHubProps> = ({
  currentUser,
  userCompanyName,
  directoryBusinesses,
  reviews = [],
  preselectedBusinessId,
  onClearPreselectedBusiness,
  onRequireSignIn,
}) => {
  const [activeScreen, setActiveScreen] = useState<DrawingScreenTab>('buyer_rfq');
  const [accounts, setAccounts] = useState<DrawingAccount[]>([]);
  const [ownedRfqs, setOwnedRfqs] = useState<DrawingRfq[]>([]);
  const [invitedRfqs, setInvitedRfqs] = useState<DrawingRfq[]>([]);
  const [buyerSubmissions, setBuyerSubmissions] = useState<RfqQuoteSubmission[]>([]);
  const [vendorSubmissions, setVendorSubmissions] = useState<RfqQuoteSubmission[]>([]);
  const [grants, setGrants] = useState<DrawingGrant[]>([]);
  const [statusLogs, setStatusLogs] = useState<DrawingStatusLog[]>([]);
  const [viewLogs, setViewLogs] = useState<DrawingViewLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  const [selectedRepCompanyId, setSelectedRepCompanyId] = useState<string>('');
  const [selectedIndividualId, setSelectedIndividualId] = useState<string>('');
  const [auditRfqFilter, setAuditRfqFilter] = useState<string>('all');

  // Active NDA & Secure Viewer modal states
  const [ndaTarget, setNdaTarget] = useState<{ grant: DrawingGrant; rfq: DrawingRfq } | null>(null);
  const [viewerTarget, setViewerTarget] = useState<{
    grant: DrawingGrant;
    rfq: DrawingRfq;
    sessionCode: string;
  } | null>(null);

  // Switch straight to Buyer RFQ screen when triggered from business card "견적 요청하기"
  useEffect(() => {
    if (preselectedBusinessId) {
      setActiveScreen('buyer_rfq');
    }
  }, [preselectedBusinessId]);

  useEffect(() => {
    if (!feedbackBanner) return;
    const timer = window.setTimeout(() => setFeedbackBanner(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedbackBanner]);

  // Real-time Firestore subscriptions (owner-scoped & invited-vendor-scoped)
  useEffect(() => {
    if (!currentUser) {
      setAccounts([]);
      setOwnedRfqs([]);
      setInvitedRfqs([]);
      setBuyerSubmissions([]);
      setVendorSubmissions([]);
      setGrants([]);
      setStatusLogs([]);
      setViewLogs([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const uid = currentUser.uid;

    const unsubAccounts = onSnapshot(
      query(collection(db, 'drawing_accounts'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingAccount, 'id'>) }));
        setAccounts(items);
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'drawing_accounts')
    );

    const unsubOwnedRfqs = onSnapshot(
      query(collection(db, 'drawing_rfqs'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingRfq, 'id'>) }));
        setOwnedRfqs(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'drawing_rfqs')
    );

    const unsubInvitedRfqs = onSnapshot(
      query(
        collection(db, 'drawing_rfqs'),
        where('targetOwnerUids', 'array-contains', uid),
        limit(100)
      ),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingRfq, 'id'>) }));
        setInvitedRfqs(items);
      },
      () => {
        setInvitedRfqs([]);
      }
    );

    const unsubBuyerSubs = onSnapshot(
      query(collection(db, 'rfq_submissions'), where('rfqOwnerId', '==', uid), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RfqQuoteSubmission, 'id'>),
        }));
        setBuyerSubmissions(items);
      },
      () => setBuyerSubmissions([])
    );

    const unsubVendorSubs = onSnapshot(
      query(collection(db, 'rfq_submissions'), where('vendorOwnerUid', '==', uid), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<RfqQuoteSubmission, 'id'>),
        }));
        setVendorSubmissions(items);
      },
      () => setVendorSubmissions([])
    );

    const unsubGrants = onSnapshot(
      query(collection(db, 'drawing_grants'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingGrant, 'id'>) }));
        items.sort((a, b) => (b.lastChangedAtIso || '').localeCompare(a.lastChangedAtIso || ''));
        setGrants(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'drawing_grants')
    );

    const unsubStatusLogs = onSnapshot(
      query(collection(db, 'drawing_status_logs'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DrawingStatusLog, 'id'>),
        }));
        items.sort((a, b) => (b.changedAtIso || '').localeCompare(a.changedAtIso || ''));
        setStatusLogs(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'drawing_status_logs')
    );

    const unsubViewLogs = onSnapshot(
      query(collection(db, 'drawing_view_logs'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DrawingViewLog, 'id'>),
        }));
        items.sort((a, b) => (b.startedAtIso || '').localeCompare(a.startedAtIso || ''));
        setViewLogs(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'drawing_view_logs')
    );

    return () => {
      unsubAccounts();
      unsubOwnedRfqs();
      unsubInvitedRfqs();
      unsubBuyerSubs();
      unsubVendorSubs();
      unsubGrants();
      unsubStatusLogs();
      unsubViewLogs();
    };
  }, [currentUser]);

  // Merge owned + invited RFQs cleanly
  const allRfqs = useMemo(() => {
    const map = new Map<string, DrawingRfq>();
    for (const r of invitedRfqs) map.set(r.id, r);
    for (const r of ownedRfqs) map.set(r.id, r);
    return Array.from(map.values()).sort((a, b) =>
      (b.rfqNumber || '').localeCompare(a.rfqNumber || '')
    );
  }, [ownedRfqs, invitedRfqs]);

  const submissions = useMemo(() => {
    const map = new Map<string, RfqQuoteSubmission>();
    for (const s of vendorSubmissions) map.set(s.id, s);
    for (const s of buyerSubmissions) map.set(s.id, s);
    return Array.from(map.values()).sort((a, b) =>
      (b.submittedAtIso || '').localeCompare(a.submittedAtIso || '')
    );
  }, [buyerSubmissions, vendorSubmissions]);

  const buyerAccount = useMemo(
    () => accounts.find((a) => a.accountType === 'buyer') || null,
    [accounts]
  );

  // Combine drawing_accounts company_reps AND user's own registered directory businesses so vendor flow works immediately!
  const companyReps = useMemo(() => {
    const reps = accounts.filter((a) => a.accountType === 'company_rep');
    if (!currentUser) return reps;
    const existingIds = new Set(reps.map((r) => r.companyId));
    const myDirBusinesses: DrawingAccount[] = directoryBusinesses
      .filter((b) => b.ownerId === currentUser.uid && !existingIds.has(b.id))
      .map((b) => ({
        id: `dir_rep_${b.id}`,
        ownerId: currentUser.uid,
        accountType: 'company_rep',
        companyId: b.id,
        companyName: b.name,
        businessNumber: b.businessNumber || '',
        businessVerified: b.approvalStatus === 'approved' || Boolean(b.businessNumber),
        personName: currentUser.displayName || '사업장 대표',
        phoneMasked: '',
        phoneLast4: '',
        phoneVerified: true,
        phoneVerifiedAtIso: '',
        employmentStatus: 'active',
        removedAtIso: '',
      }));
    return [...reps, ...myDirBusinesses];
  }, [accounts, directoryBusinesses, currentUser]);

  const individuals = useMemo(
    () => accounts.filter((a) => a.accountType === 'individual'),
    [accounts]
  );

  useEffect(() => {
    if (companyReps.length > 0 && !companyReps.some((r) => r.companyId === selectedRepCompanyId)) {
      setSelectedRepCompanyId(companyReps[0].companyId);
    }
  }, [companyReps, selectedRepCompanyId]);

  useEffect(() => {
    if (individuals.length > 0 && !individuals.some((i) => i.id === selectedIndividualId)) {
      setSelectedIndividualId(individuals[0].id);
    }
  }, [individuals, selectedIndividualId]);

  const buyerActorName =
    buyerAccount?.personName || currentUser?.displayName || userCompanyName || '발주 담당자';

  const sendSiteNotification = useCallback(
    async (params: {
      recipientUid: string;
      type: SiteNotificationType;
      title: string;
      message: string;
      relatedRfqId?: string;
      targetTab?: 'directory' | 'drawing' | 'myhub' | 'admin';
    }) => {
      if (!currentUser || !params.recipientUid) return;
      try {
        await addDoc(collection(db, 'site_notifications'), {
          recipientUid: params.recipientUid,
          senderUid: currentUser.uid,
          senderName: buyerActorName,
          type: params.type,
          title: params.title.slice(0, 120),
          message: params.message.slice(0, 400),
          relatedRfqId: params.relatedRfqId || '',
          targetTab: params.targetTab || 'drawing',
          read: false,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Non-blocking notification failure
      }
    },
    [currentUser, buyerActorName]
  );

  const appendStatusLog = useCallback(
    async (params: {
      rfqId: string;
      rfqTitle: string;
      grantId: string;
      companyName: string;
      viewerName: string;
      viewerUid: string;
      fromStatus: string;
      toStatus: DrawingGrant['status'];
      disclosureStage: DrawingGrant['disclosureStage'];
      actorName: string;
      actorRole: DrawingActorRole;
      reason: string;
      changedAtIso: string;
    }) => {
      if (!currentUser) return;
      await addDoc(collection(db, 'drawing_status_logs'), {
        ownerId: currentUser.uid,
        ...params,
        createdAt: serverTimestamp(),
      });
    },
    [currentUser]
  );

  // --- Screen 1 Handlers (Buyer) ---
  const handleCreateRfq = async (payload: {
    buyerCompanyName: string;
    title: string;
    partName: string;
    processType: string;
    quantity: number;
    desiredDeliveryDate: string;
    deadlineDate: string;
    hasDrawing: boolean;
    drawingFileName: string;
    drawingImageUrl: string;
    maskedFields: string[];
    maskBoxes: DrawingMaskBox[];
    targetCompanyIds: string[];
    targetCompanyNames: string[];
    targetOwnerUids: string[];
  }) => {
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    setBusyAction('create_rfq');
    try {
      const nowIso = new Date().toISOString();
      const rfqNumber = `RFQ-${new Date().getFullYear()}-${String(
        Math.floor(100 + Math.random() * 899)
      )}`;
      const drawingSha256 = payload.hasDrawing
        ? await computeSha256Hex(
            `${payload.drawingFileName}|${payload.drawingImageUrl.slice(0, 50000)}|${nowIso}`
          )
        : '';

      const rfqRef = await addDoc(collection(db, 'drawing_rfqs'), {
        ownerId: currentUser.uid,
        buyerCompanyName: payload.buyerCompanyName,
        rfqNumber,
        title: payload.title,
        partName: payload.partName,
        processType: payload.processType,
        quantity: payload.quantity,
        desiredDeliveryDate: payload.desiredDeliveryDate,
        deadlineDate: payload.deadlineDate,
        hasDrawing: payload.hasDrawing,
        drawingFileName: payload.drawingFileName,
        drawingImageUrl: payload.drawingImageUrl,
        drawingSha256,
        drawingUploadedAtIso: payload.hasDrawing ? nowIso : '',
        maskedFields: payload.maskedFields,
        maskBoxes: payload.maskBoxes,
        targetCompanyIds: payload.targetCompanyIds,
        targetCompanyNames: payload.targetCompanyNames,
        targetOwnerUids: payload.targetOwnerUids,
        selectedCompanyId: '',
        selectedCompanyName: '',
        status: 'quoting',
        statusHistory: [
          {
            status: '요청됨',
            actorName: payload.buyerCompanyName,
            atIso: nowIso,
            note: `${payload.targetCompanyNames.join(', ')} (${payload.targetCompanyIds.length}곳)에 견적 요청 및 도면 열람 초대 발송`,
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Notify every selected target vendor (견적 요청 도착 + 도면 열람 초대)
      const recipientUids = Array.from(new Set(payload.targetOwnerUids.filter(Boolean)));
      for (const recipientUid of recipientUids) {
        await sendSiteNotification({
          recipientUid,
          type: payload.hasDrawing ? 'drawing_invite' : 'rfq_received',
          title: payload.hasDrawing
            ? `[도면 열람 초대 · 견적 요청] ${payload.title}`
            : `[견적 요청 도착] ${payload.title}`,
          message: `${payload.buyerCompanyName}에서 ${payload.partName} (${payload.quantity}EA, 마감 ${payload.deadlineDate}) 견적을 요청했습니다. 플랫폼에서 비밀유지 동의 후 도면을 열람하고 견적을 제출해 주세요.`,
          relatedRfqId: rfqRef.id,
          targetTab: 'drawing',
        });
      }

      setFeedbackBanner(
        `견적 요청(${rfqNumber})이 등록되었으며 ${payload.targetCompanyIds.length}개 업체에 도면 열람 초대 알림을 발송했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'drawing_rfqs');
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveExtraGrant = async (grant: DrawingGrant) => {
    if (!currentUser) return;
    setBusyAction(`approve_${grant.id}`);
    try {
      const nowIso = new Date().toISOString();
      const rfq = allRfqs.find((r) => r.id === grant.rfqId);
      const nextExpiresAt = calculateGrantExpiryIso(rfq?.deadlineDate || '');
      const reason = '발주자가 업체당 기본 3명 초과 추가 열람자 요청을 승인함';

      await updateDoc(doc(db, 'drawing_grants', grant.id), {
        status: 'pending_nda',
        expiresAtIso: nextExpiresAt,
        lastChangedByName: buyerActorName,
        lastChangedByRole: '발주자',
        lastChangedAtIso: nowIso,
        lastChangeReason: reason,
        updatedAt: serverTimestamp(),
      });

      await appendStatusLog({
        rfqId: grant.rfqId,
        rfqTitle: grant.rfqTitle,
        grantId: grant.id,
        companyName: grant.companyName,
        viewerName: grant.viewerName,
        viewerUid: grant.viewerUid,
        fromStatus: grant.status,
        toStatus: 'pending_nda',
        disclosureStage: grant.disclosureStage,
        actorName: buyerActorName,
        actorRole: '발주자',
        reason,
        changedAtIso: nowIso,
      });
      setFeedbackBanner(`${grant.companyName} ${grant.viewerName}님의 추가 열람 요청을 승인했습니다.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_grants/${grant.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRejectExtraGrant = async (grant: DrawingGrant) => {
    if (!currentUser) return;
    setBusyAction(`reject_${grant.id}`);
    try {
      const nowIso = new Date().toISOString();
      const reason = '발주자가 3명 초과 추가 열람자 요청을 반려(회수)함';
      await updateDoc(doc(db, 'drawing_grants', grant.id), {
        status: 'revoked',
        lastChangedByName: buyerActorName,
        lastChangedByRole: '발주자',
        lastChangedAtIso: nowIso,
        lastChangeReason: reason,
        updatedAt: serverTimestamp(),
      });
      await appendStatusLog({
        rfqId: grant.rfqId,
        rfqTitle: grant.rfqTitle,
        grantId: grant.id,
        companyName: grant.companyName,
        viewerName: grant.viewerName,
        viewerUid: grant.viewerUid,
        fromStatus: grant.status,
        toStatus: 'revoked',
        disclosureStage: grant.disclosureStage,
        actorName: buyerActorName,
        actorRole: '발주자',
        reason,
        changedAtIso: nowIso,
      });
      setFeedbackBanner(`${grant.viewerName}님의 추가 열람 요청을 반려했습니다.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_grants/${grant.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectWinningVendor = async (
    rfq: DrawingRfq,
    companyId: string,
    companyName: string
  ) => {
    if (!currentUser) return;
    setBusyAction(`select_vendor_${rfq.id}_${companyId}`);
    try {
      const nowIso = new Date().toISOString();
      const nextHistory = [
        ...(rfq.statusHistory || []),
        {
          status: '선정/미선정',
          actorName: buyerActorName,
          atIso: nowIso,
          note: `${companyName} 최종 선정 완료 (선정 업체에만 원본 공개 부여 가능)`,
        },
      ];

      const batch = writeBatch(db);
      batch.update(doc(db, 'drawing_rfqs', rfq.id), {
        selectedCompanyId: companyId,
        selectedCompanyName: companyName,
        status: 'vendor_selected',
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });

      // Update quote submissions to selected / not_selected
      const rfqSubs = submissions.filter((s) => s.rfqId === rfq.id);
      for (const sub of rfqSubs) {
        batch.update(doc(db, 'rfq_submissions', sub.id), {
          status: sub.companyId === companyId ? 'selected' : 'not_selected',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();

      // Send selection result notifications to participating vendors
      for (const sub of rfqSubs) {
        const isWinner = sub.companyId === companyId;
        await sendSiteNotification({
          recipientUid: sub.vendorOwnerUid,
          type: 'vendor_selected',
          title: isWinner
            ? `[업체 선정 확정] ${rfq.title}`
            : `[견적 선정 결과 안내] ${rfq.title}`,
          message: isWinner
            ? `축하합니다! ${rfq.buyerCompanyName}의 견적 요청(${rfq.rfqNumber})에 최종 선정되었습니다. 발주자 확인 후 원본 도면 열람이 열립니다.`
            : `${rfq.buyerCompanyName}의 견적 요청(${rfq.rfqNumber})에서 미선정되었습니다.`,
          relatedRfqId: rfq.id,
          targetTab: 'drawing',
        });
      }

      setFeedbackBanner(
        `${companyName}이(가) 최종 업체로 선정되었습니다. 선정 업체의 열람자 행에서 [원본 공개 부여]를 눌러 원본 도면을 열어주세요.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_rfqs/${rfq.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCompleteRfqTrade = async (rfq: DrawingRfq) => {
    if (!currentUser) return;
    setBusyAction(`complete_rfq_${rfq.id}`);
    try {
      const nowIso = new Date().toISOString();
      const nextHistory = [
        ...(rfq.statusHistory || []),
        {
          status: '거래 완료',
          actorName: buyerActorName,
          atIso: nowIso,
          note: `${rfq.selectedCompanyName} 납품 및 거래 완료 확정 (검증 리뷰 작성 가능)`,
        },
      ];
      const batch = writeBatch(db);
      batch.update(doc(db, 'drawing_rfqs', rfq.id), {
        status: 'completed',
        statusHistory: nextHistory,
        updatedAt: serverTimestamp(),
      });

      const winnerSub = submissions.find(
        (s) => s.rfqId === rfq.id && s.companyId === rfq.selectedCompanyId
      );
      if (winnerSub) {
        batch.update(doc(db, 'rfq_submissions', winnerSub.id), {
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setFeedbackBanner(
        `${rfq.rfqNumber} 거래가 완료 확정되었습니다. 이제 ${rfq.selectedCompanyName} 업체 상세에서 검증 리뷰를 작성할 수 있습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_rfqs/${rfq.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleGrantOriginalAccess = async (rfq: DrawingRfq, grant: DrawingGrant) => {
    if (!currentUser) return;
    setBusyAction(`original_${grant.id}`);
    try {
      const nowIso = new Date().toISOString();
      const reason = `선정 업체(${rfq.selectedCompanyName}) 확인 후 발주자가 원본 도면 공개를 부여함`;
      await updateDoc(doc(db, 'drawing_grants', grant.id), {
        disclosureStage: 'original',
        originalGrantedAtIso: nowIso,
        originalGrantedByName: buyerActorName,
        lastChangedByName: buyerActorName,
        lastChangedByRole: '발주자',
        lastChangedAtIso: nowIso,
        lastChangeReason: reason,
        updatedAt: serverTimestamp(),
      });
      await appendStatusLog({
        rfqId: rfq.id,
        rfqTitle: rfq.title,
        grantId: grant.id,
        companyName: grant.companyName,
        viewerName: grant.viewerName,
        viewerUid: grant.viewerUid,
        fromStatus: grant.status,
        toStatus: grant.status,
        disclosureStage: 'original',
        actorName: buyerActorName,
        actorRole: '발주자',
        reason,
        changedAtIso: nowIso,
      });
      setFeedbackBanner(
        `${grant.companyName} ${grant.viewerName}님에게 원본 도면 열람을 확인 부여했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_grants/${grant.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeSingleGrant = async (grant: DrawingGrant, reason: string) => {
    if (!currentUser) return;
    setBusyAction(`revoke_${grant.id}`);
    try {
      const nowIso = new Date().toISOString();
      await updateDoc(doc(db, 'drawing_grants', grant.id), {
        status: 'revoked',
        lastChangedByName: buyerActorName,
        lastChangedByRole: '발주자',
        lastChangedAtIso: nowIso,
        lastChangeReason: reason,
        updatedAt: serverTimestamp(),
      });
      await appendStatusLog({
        rfqId: grant.rfqId,
        rfqTitle: grant.rfqTitle,
        grantId: grant.id,
        companyName: grant.companyName,
        viewerName: grant.viewerName,
        viewerUid: grant.viewerUid,
        fromStatus: grant.status,
        toStatus: 'revoked',
        disclosureStage: grant.disclosureStage,
        actorName: buyerActorName,
        actorRole: '발주자',
        reason,
        changedAtIso: nowIso,
      });
      setFeedbackBanner(`${grant.viewerName}님의 도면 열람 권한을 즉시 회수했습니다.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_grants/${grant.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleBatchRevokeCompany = async (
    rfq: DrawingRfq,
    companyId: string,
    companyName: string
  ) => {
    if (!currentUser) return;
    setBusyAction(`batch_company_${rfq.id}_${companyId}`);
    try {
      const nowIso = new Date().toISOString();
      const reason = `발주자가 ${companyName} 소속 전체 열람 권한을 즉시 일괄 회수함`;
      const targetGrants = grants.filter(
        (g) =>
          g.rfqId === rfq.id &&
          g.companyId === companyId &&
          (g.status === 'active' ||
            g.status === 'pending_nda' ||
            g.status === 'pending_buyer_approval')
      );

      const batch = writeBatch(db);
      for (const g of targetGrants) {
        batch.update(doc(db, 'drawing_grants', g.id), {
          status: 'revoked',
          lastChangedByName: buyerActorName,
          lastChangedByRole: '발주자',
          lastChangedAtIso: nowIso,
          lastChangeReason: reason,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'drawing_status_logs', makeShortId('slog')), {
          ownerId: currentUser.uid,
          rfqId: rfq.id,
          rfqTitle: rfq.title,
          grantId: g.id,
          companyName: g.companyName,
          viewerName: g.viewerName,
          viewerUid: g.viewerUid,
          fromStatus: g.status,
          toStatus: 'revoked',
          disclosureStage: g.disclosureStage,
          actorName: buyerActorName,
          actorRole: '발주자',
          reason,
          changedAtIso: nowIso,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setFeedbackBanner(
        `${companyName}의 도면 열람 권한 ${targetGrants.length}건을 즉시 일괄 회수했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `drawing_grants`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleBatchRevokeRfq = async (rfq: DrawingRfq) => {
    if (!currentUser) return;
    setBusyAction(`batch_revoke_${rfq.id}`);
    try {
      const nowIso = new Date().toISOString();
      const reason = '발주자가 견적 요청 건의 전체 열람 권한을 일괄 회수함';
      const targetGrants = grants.filter(
        (g) =>
          g.rfqId === rfq.id &&
          (g.status === 'active' ||
            g.status === 'pending_nda' ||
            g.status === 'pending_buyer_approval' ||
            g.status === 'expired')
      );

      const batch = writeBatch(db);
      batch.update(doc(db, 'drawing_rfqs', rfq.id), {
        status: 'revoked_all',
        statusHistory: [
          ...(rfq.statusHistory || []),
          {
            status: '권한 일괄 회수',
            actorName: buyerActorName,
            atIso: nowIso,
            note: `전체 열람 권한 ${targetGrants.length}건 일괄 회수`,
          },
        ],
        updatedAt: serverTimestamp(),
      });

      for (const g of targetGrants) {
        batch.update(doc(db, 'drawing_grants', g.id), {
          status: 'revoked',
          lastChangedByName: buyerActorName,
          lastChangedByRole: '발주자',
          lastChangedAtIso: nowIso,
          lastChangeReason: reason,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'drawing_status_logs', makeShortId('slog')), {
          ownerId: currentUser.uid,
          rfqId: rfq.id,
          rfqTitle: rfq.title,
          grantId: g.id,
          companyName: g.companyName,
          viewerName: g.viewerName,
          viewerUid: g.viewerUid,
          fromStatus: g.status,
          toStatus: 'revoked',
          disclosureStage: g.disclosureStage,
          actorName: buyerActorName,
          actorRole: '발주자',
          reason,
          changedAtIso: nowIso,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setFeedbackBanner(
        `${rfq.rfqNumber}의 열람 권한 ${targetGrants.length}건을 일괄 회수하고 감사 이력에 기록했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `drawing_rfqs/${rfq.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  // --- Screen 2 Handlers (Company Rep) ---
  const handleRegisterCompanyRep = async (payload: {
    companyName: string;
    businessNumber: string;
    repName: string;
  }) => {
    if (!currentUser) {
      onRequireSignIn();
      return;
    }
    setBusyAction('create_company_rep');
    try {
      const companyId = makeShortId('comp');
      await addDoc(collection(db, 'drawing_accounts'), {
        ownerId: currentUser.uid,
        accountType: 'company_rep',
        companyId,
        companyName: payload.companyName,
        businessNumber: payload.businessNumber,
        businessVerified: false,
        personName: payload.repName,
        isSharedAccount: false,
        phoneMasked: '',
        phoneLast4: '',
        phoneVerified: true,
        phoneVerifiedAtIso: '',
        employmentStatus: 'active',
        removedAtIso: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedRepCompanyId(companyId);
      setFeedbackBanner(`${payload.companyName} 대표 계정이 등록되었습니다.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'drawing_accounts');
    } finally {
      setBusyAction(null);
    }
  };

  const handleInviteEmployee = async (payload: {
    companyId: string;
    companyName: string;
    personName: string;
    rawPhone: string;
  }) => {
    if (!currentUser) return;
    if (isSharedAccountName(payload.personName)) return;
    setBusyAction('invite_employee');
    try {
      const { masked, last4 } = payload.rawPhone
        ? maskPhoneNumber(payload.rawPhone)
        : { masked: '', last4: '' };
      const ref = await addDoc(collection(db, 'drawing_accounts'), {
        ownerId: currentUser.uid,
        memberUid: currentUser.uid,
        accountType: 'individual',
        companyId: payload.companyId,
        companyName: payload.companyName,
        businessNumber: '',
        businessVerified: false,
        personName: payload.personName,
        isSharedAccount: false,
        phoneMasked: masked,
        phoneLast4: last4,
        phoneVerified: true,
        phoneVerifiedAtIso: '',
        employmentStatus: 'active',
        removedAtIso: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setSelectedIndividualId(ref.id);
      setFeedbackBanner(`${payload.personName}님을 소속 개인 열람자로 등록했습니다.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'drawing_accounts');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDismissEmployee = async (employee: DrawingAccount, repAccount: DrawingAccount) => {
    if (!currentUser) return;
    setBusyAction(`dismiss_${employee.id}`);
    try {
      const nowIso = new Date().toISOString();
      const reason = `업체 대표(${repAccount.personName})의 직원 해제에 따른 즉시 자동 회수`;
      const empGrants = grants.filter(
        (g) =>
          g.viewerAccountId === employee.id &&
          (g.status === 'active' ||
            g.status === 'pending_nda' ||
            g.status === 'pending_buyer_approval' ||
            g.status === 'expired')
      );

      const batch = writeBatch(db);
      batch.update(doc(db, 'drawing_accounts', employee.id), {
        employmentStatus: 'removed',
        removedAtIso: nowIso,
        updatedAt: serverTimestamp(),
      });

      for (const g of empGrants) {
        batch.update(doc(db, 'drawing_grants', g.id), {
          status: 'company_removed',
          lastChangedByName: repAccount.personName,
          lastChangedByRole: '업체 대표',
          lastChangedAtIso: nowIso,
          lastChangeReason: reason,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'drawing_status_logs', makeShortId('slog')), {
          ownerId: currentUser.uid,
          rfqId: g.rfqId,
          rfqTitle: g.rfqTitle,
          grantId: g.id,
          companyName: g.companyName,
          viewerName: g.viewerName,
          viewerUid: g.viewerUid,
          fromStatus: g.status,
          toStatus: 'company_removed',
          disclosureStage: g.disclosureStage,
          actorName: repAccount.personName,
          actorRole: '업체 대표',
          reason,
          changedAtIso: nowIso,
          createdAt: serverTimestamp(),
        });
      }

      await batch.commit();
      setFeedbackBanner(
        `${employee.personName}님을 해제하고 도면 열람 권한 ${empGrants.length}건을 즉시 자동 회수했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `drawing_accounts/${employee.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleAssignViewerToRfq = async (
    rfq: DrawingRfq,
    employee: DrawingAccount,
    repAccount: DrawingAccount,
    exceedsQuota: boolean
  ) => {
    if (!currentUser) return;
    setBusyAction(`assign_${rfq.id}_${employee.id}`);
    try {
      const nowIso = new Date().toISOString();
      const expiresAtIso = calculateGrantExpiryIso(rfq.deadlineDate);
      const nextStatus: DrawingGrant['status'] = exceedsQuota
        ? 'pending_buyer_approval'
        : 'pending_nda';
      const inviteCode = makeInviteCode();
      const reason = exceedsQuota
        ? '업체당 기본 3명 초과로 발주자 추가 승인 요청'
        : '업체 대표가 기본 한도(3명) 내 열람 담당자로 지정 (초대 링크 발급)';

      const grantRef = await addDoc(collection(db, 'drawing_grants'), {
        ownerId: currentUser.uid,
        rfqId: rfq.id,
        rfqTitle: rfq.title,
        companyId: repAccount.companyId,
        companyName: repAccount.companyName,
        viewerAccountId: employee.id,
        viewerUid: currentUser.uid,
        viewerName: employee.personName,
        viewerPhoneMasked: employee.phoneMasked || '',
        disclosureStage: 'masked',
        status: nextStatus,
        exceedsDefaultQuota: exceedsQuota,
        inviteCode,
        grantedAtIso: nowIso,
        expiresAtIso,
        ndaVersion: '',
        ndaAgreedAtIso: '',
        originalGrantedAtIso: '',
        originalGrantedByName: '',
        lastChangedByName: repAccount.personName,
        lastChangedByRole: '업체 대표',
        lastChangedAtIso: nowIso,
        lastChangeReason: reason,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await appendStatusLog({
        rfqId: rfq.id,
        rfqTitle: rfq.title,
        grantId: grantRef.id,
        companyName: repAccount.companyName,
        viewerName: employee.personName,
        viewerUid: currentUser.uid,
        fromStatus: 'none',
        toStatus: nextStatus,
        disclosureStage: 'masked',
        actorName: repAccount.personName,
        actorRole: '업체 대표',
        reason,
        changedAtIso: nowIso,
      });

      setFeedbackBanner(
        exceedsQuota
          ? `${employee.personName}님은 기본 3명 초과로 발주자 승인 요청이 전달되었습니다.`
          : `${employee.personName}님에게 도면 열람 초대(${inviteCode})를 발송했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'drawing_grants');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReplaceViewerOnRfq = async (
    rfq: DrawingRfq,
    outgoingGrant: DrawingGrant,
    replacementEmployee: DrawingAccount,
    repAccount: DrawingAccount
  ) => {
    if (!currentUser) return;
    setBusyAction(`replace_${outgoingGrant.id}_${replacementEmployee.id}`);
    try {
      const nowIso = new Date().toISOString();
      const expiresAtIso = calculateGrantExpiryIso(rfq.deadlineDate);
      const newGrantId = makeShortId('grant');
      const inviteCode = makeInviteCode();

      const batch = writeBatch(db);
      batch.update(doc(db, 'drawing_grants', outgoingGrant.id), {
        status: 'revoked',
        lastChangedByName: repAccount.personName,
        lastChangedByRole: '업체 대표',
        lastChangedAtIso: nowIso,
        lastChangeReason: `열람자 교체 (${outgoingGrant.viewerName} → ${replacementEmployee.personName})로 권한 해제`,
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'drawing_grants', newGrantId), {
        ownerId: currentUser.uid,
        rfqId: rfq.id,
        rfqTitle: rfq.title,
        companyId: repAccount.companyId,
        companyName: repAccount.companyName,
        viewerAccountId: replacementEmployee.id,
        viewerUid: currentUser.uid,
        viewerName: replacementEmployee.personName,
        viewerPhoneMasked: replacementEmployee.phoneMasked || '',
        disclosureStage: outgoingGrant.disclosureStage,
        status: 'pending_nda',
        exceedsDefaultQuota: false,
        inviteCode,
        grantedAtIso: nowIso,
        expiresAtIso,
        ndaVersion: '',
        ndaAgreedAtIso: '',
        originalGrantedAtIso: outgoingGrant.originalGrantedAtIso || '',
        originalGrantedByName: outgoingGrant.originalGrantedByName || '',
        lastChangedByName: repAccount.personName,
        lastChangedByRole: '업체 대표',
        lastChangedAtIso: nowIso,
        lastChangeReason: `열람자 교체 지정 (${outgoingGrant.viewerName} 후임)`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'drawing_status_logs', makeShortId('slog')), {
        ownerId: currentUser.uid,
        rfqId: rfq.id,
        rfqTitle: rfq.title,
        grantId: outgoingGrant.id,
        companyName: repAccount.companyName,
        viewerName: outgoingGrant.viewerName,
        viewerUid: outgoingGrant.viewerUid,
        fromStatus: outgoingGrant.status,
        toStatus: 'revoked',
        disclosureStage: outgoingGrant.disclosureStage,
        actorName: repAccount.personName,
        actorRole: '업체 대표',
        reason: `열람자 교체로 기존 담당자 해제 (후임: ${replacementEmployee.personName})`,
        changedAtIso: nowIso,
        createdAt: serverTimestamp(),
      });

      batch.set(doc(db, 'drawing_status_logs', makeShortId('slog')), {
        ownerId: currentUser.uid,
        rfqId: rfq.id,
        rfqTitle: rfq.title,
        grantId: newGrantId,
        companyName: repAccount.companyName,
        viewerName: replacementEmployee.personName,
        viewerUid: currentUser.uid,
        fromStatus: 'none',
        toStatus: 'pending_nda',
        disclosureStage: outgoingGrant.disclosureStage,
        actorName: repAccount.personName,
        actorRole: '업체 대표',
        reason: `열람자 교체로 신규 담당자 지정 (전임: ${outgoingGrant.viewerName})`,
        changedAtIso: nowIso,
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setFeedbackBanner(
        `열람 담당자를 ${outgoingGrant.viewerName}님에서 ${replacementEmployee.personName}님으로 교체하고 이력을 기록했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'drawing_grants');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevokeGrantByRep = async (grant: DrawingGrant, repAccount: DrawingAccount) => {
    if (!currentUser) return;
    setBusyAction(`rep_revoke_${grant.id}`);
    try {
      const nowIso = new Date().toISOString();
      const reason = `업체 대표(${repAccount.personName})가 열람 담당자 지정 삭제`;
      await updateDoc(doc(db, 'drawing_grants', grant.id), {
        status: 'revoked',
        lastChangedByName: repAccount.personName,
        lastChangedByRole: '업체 대표',
        lastChangedAtIso: nowIso,
        lastChangeReason: reason,
        updatedAt: serverTimestamp(),
      });
      await appendStatusLog({
        rfqId: grant.rfqId,
        rfqTitle: grant.rfqTitle,
        grantId: grant.id,
        companyName: grant.companyName,
        viewerName: grant.viewerName,
        viewerUid: grant.viewerUid,
        fromStatus: grant.status,
        toStatus: 'revoked',
        disclosureStage: grant.disclosureStage,
        actorName: repAccount.personName,
        actorRole: '업체 대표',
        reason,
        changedAtIso: nowIso,
      });
      setFeedbackBanner(`${grant.viewerName}님의 열람 담당자 지정을 삭제하고 이력에 남겼습니다.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_grants/${grant.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitRfqQuote = async (payload: {
    rfq: DrawingRfq;
    companyId: string;
    companyName: string;
    quotedAmount: number;
    proposedDeliveryDate: string;
    terms: string;
  }) => {
    if (!currentUser) return;
    setBusyAction(`submit_quote_${payload.rfq.id}`);
    try {
      const nowIso = new Date().toISOString();
      await addDoc(collection(db, 'rfq_submissions'), {
        rfqId: payload.rfq.id,
        rfqOwnerId: payload.rfq.ownerId,
        rfqTitle: payload.rfq.title,
        companyId: payload.companyId,
        companyName: payload.companyName,
        vendorOwnerUid: currentUser.uid,
        quotedAmount: payload.quotedAmount,
        proposedDeliveryDate: payload.proposedDeliveryDate,
        terms: payload.terms,
        status: 'quoted',
        submittedAtIso: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // Append status history when owned by currentUser (if cross-user, notification handles alerting buyer)
      if (payload.rfq.ownerId === currentUser.uid) {
        await updateDoc(doc(db, 'drawing_rfqs', payload.rfq.id), {
          statusHistory: [
            ...(payload.rfq.statusHistory || []),
            {
              status: '견적 제출',
              actorName: payload.companyName,
              atIso: nowIso,
              note: `₩${payload.quotedAmount.toLocaleString('ko-KR')} · 납기 ${payload.proposedDeliveryDate}`,
            },
          ],
          updatedAt: serverTimestamp(),
        });
      }

      await sendSiteNotification({
        recipientUid: payload.rfq.ownerId,
        type: 'quote_submitted',
        title: `[견적 제출 도착] ${payload.companyName} — ${payload.rfq.title}`,
        message: `${payload.companyName}에서 ₩${payload.quotedAmount.toLocaleString('ko-KR')}원 (납기 ${payload.proposedDeliveryDate})으로 견적을 제출했습니다. 비교표에서 확인해 주세요.`,
        relatedRfqId: payload.rfq.id,
        targetTab: 'drawing',
      });

      setFeedbackBanner(
        `${payload.companyName}의 견적(₩${payload.quotedAmount.toLocaleString('ko-KR')}원)을 발주자 비교표로 제출했습니다.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'rfq_submissions');
    } finally {
      setBusyAction(null);
    }
  };

  // --- Screen 3 Handlers (Individual Viewer) ---
  const handleAgreeNdaAndOpen = async (grant: DrawingGrant, ndaVersion: string) => {
    if (!currentUser || !ndaTarget) return;
    setBusyAction(`nda_${grant.id}`);
    try {
      const nowIso = new Date().toISOString();
      const reason = `개인 열람자가 비밀유지 동의(${ndaVersion || NDA_TERMS_VERSION})를 완료하여 열람 권한 활성화`;
      await updateDoc(doc(db, 'drawing_grants', grant.id), {
        status: 'active',
        ndaVersion: ndaVersion || NDA_TERMS_VERSION,
        ndaAgreedAtIso: nowIso,
        lastChangedByName: grant.viewerName,
        lastChangedByRole: '개인 열람자',
        lastChangedAtIso: nowIso,
        lastChangeReason: reason,
        updatedAt: serverTimestamp(),
      });

      await appendStatusLog({
        rfqId: grant.rfqId,
        rfqTitle: grant.rfqTitle,
        grantId: grant.id,
        companyName: grant.companyName,
        viewerName: grant.viewerName,
        viewerUid: grant.viewerUid,
        fromStatus: grant.status,
        toStatus: 'active',
        disclosureStage: grant.disclosureStage,
        actorName: grant.viewerName,
        actorRole: '개인 열람자',
        reason,
        changedAtIso: nowIso,
      });

      const updatedGrant: DrawingGrant = {
        ...grant,
        status: 'active',
        ndaVersion: ndaVersion || NDA_TERMS_VERSION,
        ndaAgreedAtIso: nowIso,
      };
      const targetRfq = ndaTarget.rfq;
      setNdaTarget(null);
      setViewerTarget({
        grant: updatedGrant,
        rfq: targetRfq,
        sessionCode: generateSessionCode(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_grants/${grant.id}`);
    } finally {
      setBusyAction(null);
    }
  };

  const handleViewerSessionStart = useCallback(
    async (sessionCode: string): Promise<string | null> => {
      if (!currentUser || !viewerTarget) return null;
      try {
        const { grant, rfq } = viewerTarget;
        const nowIso = new Date().toISOString();
        const docRef = await addDoc(collection(db, 'drawing_view_logs'), {
          ownerId: currentUser.uid,
          rfqId: rfq.id,
          rfqTitle: rfq.title,
          drawingFileName: rfq.drawingFileName,
          grantId: grant.id,
          companyId: grant.companyId,
          companyName: grant.companyName,
          viewerAccountId: grant.viewerAccountId,
          viewerUid: grant.viewerUid,
          viewerName: grant.viewerName,
          viewerPhoneMasked: grant.viewerPhoneMasked,
          disclosureStage: grant.disclosureStage,
          sessionCode,
          startedAtIso: nowIso,
          endedAtIso: '',
          durationSeconds: 1,
          blockedDownloadCount: 0,
          blockedPrintCount: 0,
          blockedRightClickCount: 0,
          violationSummary: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return docRef.id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'drawing_view_logs');
        return null;
      }
    },
    [currentUser, viewerTarget]
  );

  const handleViewerSessionUpdate = useCallback(
    async (
      viewLogId: string,
      durationSeconds: number,
      endedAtIso: string,
      violations: ViewerViolationCounts
    ) => {
      if (!currentUser) return;
      try {
        await updateDoc(doc(db, 'drawing_view_logs', viewLogId), {
          endedAtIso,
          durationSeconds: Math.max(1, Math.round(durationSeconds)),
          blockedDownloadCount: violations.blockedDownloadCount,
          blockedPrintCount: violations.blockedPrintCount,
          blockedRightClickCount: violations.blockedRightClickCount,
          violationSummary: violations.violationSummary,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `drawing_view_logs/${viewLogId}`);
      }
    },
    [currentUser]
  );

  // Quick KPI counts for header tabs
  const pendingBuyerApprovalCount = useMemo(
    () => grants.filter((g) => g.status === 'pending_buyer_approval').length,
    [grants]
  );
  const activeGrantTotal = useMemo(
    () => grants.filter((g) => getEffectiveGrantStatus(g) === 'active').length,
    [grants]
  );

  if (!currentUser) {
    return (
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-950 text-white">
          <FileLock2 className="w-6 h-6" />
        </div>
        <div className="max-w-lg mx-auto space-y-1.5">
          <h2 className="text-lg font-bold text-slate-950">보안 가공도면 · 견적 비교 센터</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed break-keep">
            도면 열람 초대, 비밀유지 동의, 워터마크 뷰어 및 견적 비교 기능은 계정 인증과 감사 로그 보호를 위해 로그인 후 이용할 수 있습니다.
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireSignIn}
          className="px-5 py-2.5 min-h-[44px] rounded-xl bg-blue-700 text-white text-xs sm:text-sm font-bold hover:bg-blue-800 inline-flex items-center gap-2"
        >
          <LogIn className="w-4 h-4" />
          구글 로그인하고 견적·도면 보안 시작하기
        </button>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Security Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            <span className="font-bold text-blue-700 inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              공단브릿지 · 보안 도면 열람 및 견적 비교
            </span>
            <span className="text-slate-300">|</span>
            <span className="text-slate-600">
              파일 외부 전송 차단 · 개인 지정(3명) · 자동 만료 · 대각선 워터마크 · 증거 패키지 PDF
            </span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-950 break-keep">
            사업장 지정 견적 요청 · 비교표 · 개인 단위 도면 보안 열람
          </h2>
        </div>

        {/* 4 Core Screen Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
          {(
            [
              {
                key: 'buyer_rfq',
                step: '발주자',
                title: '견적 요청 · 비교표 · 권한',
                meta: `견적 ${ownedRfqs.length}건 · 제출 ${buyerSubmissions.length}건${pendingBuyerApprovalCount > 0 ? ` · 승인대기 ${pendingBuyerApprovalCount}` : ''}`,
                icon: FileLock2,
              },
              {
                key: 'company_rep',
                step: '가공업체 대표',
                title: '열람자 지정 · 견적 제출',
                meta: `업체 ${companyReps.length}곳 · 담당자 ${individuals.filter((i) => i.employmentStatus === 'active').length}명`,
                icon: Building2,
              },
              {
                key: 'individual',
                step: '개인 열람자',
                title: '초대 수락 · NDA · 뷰어',
                meta: `활성 권한 ${activeGrantTotal}건`,
                icon: UserCheck,
              },
              {
                key: 'buyer_audit',
                step: '감사·증거',
                title: '열람 기록 · 증거 PDF',
                meta: `열람 ${viewLogs.length}회 · 이력 ${statusLogs.length}건`,
                icon: History,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeScreen === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveScreen(tab.key)}
                className={`text-left rounded-xl border p-3 min-h-[68px] transition-colors ${
                  isActive
                    ? 'border-blue-700 bg-blue-50/70 text-slate-950'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px]">
                  <span className={isActive ? 'font-bold text-blue-700' : 'font-semibold text-slate-500'}>
                    {tab.step}
                  </span>
                  <Icon className={`w-4 h-4 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                </div>
                <div className="text-xs sm:text-sm font-bold mt-1 truncate">{tab.title}</div>
                <div className="text-[11px] font-mono-num text-slate-500 mt-0.5 truncate">
                  {tab.meta}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {feedbackBanner && (
        <div
          role="status"
          className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-semibold text-blue-950 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <Eye className="w-4 h-4 text-blue-700 shrink-0" />
            <span>{feedbackBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-[11px] font-bold text-blue-700 underline shrink-0"
          >
            닫기
          </button>
        </div>
      )}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
          견적 및 가공도면 열람 권한 데이터를 불러오는 중입니다...
        </div>
      ) : (
        <>
          {activeScreen === 'buyer_rfq' && (
            <BuyerRfqScreen
              buyerAccount={buyerAccount}
              companyReps={companyReps}
              directoryBusinesses={directoryBusinesses}
              reviews={reviews}
              rfqs={ownedRfqs}
              submissions={submissions}
              grants={grants}
              statusLogs={statusLogs}
              viewLogs={viewLogs}
              preselectedBusinessId={preselectedBusinessId}
              onClearPreselectedBusiness={onClearPreselectedBusiness}
              busyAction={busyAction}
              onCreateRfq={handleCreateRfq}
              onApproveExtraGrant={handleApproveExtraGrant}
              onRejectExtraGrant={handleRejectExtraGrant}
              onSelectWinningVendor={handleSelectWinningVendor}
              onCompleteRfqTrade={handleCompleteRfqTrade}
              onGrantOriginalAccess={handleGrantOriginalAccess}
              onRevokeSingleGrant={handleRevokeSingleGrant}
              onBatchRevokeCompany={handleBatchRevokeCompany}
              onBatchRevokeRfq={handleBatchRevokeRfq}
              onOpenAuditForRfq={(rfqId) => {
                setAuditRfqFilter(rfqId);
                setActiveScreen('buyer_audit');
              }}
            />
          )}

          {activeScreen === 'company_rep' && (
            <CompanyRepScreen
              companyReps={companyReps}
              selectedRepCompanyId={selectedRepCompanyId}
              onSelectRepCompanyId={setSelectedRepCompanyId}
              individuals={individuals}
              rfqs={allRfqs}
              submissions={submissions}
              grants={grants}
              busyAction={busyAction}
              onRegisterCompanyRep={handleRegisterCompanyRep}
              onInviteEmployee={handleInviteEmployee}
              onDismissEmployee={handleDismissEmployee}
              onAssignViewerToRfq={handleAssignViewerToRfq}
              onReplaceViewerOnRfq={handleReplaceViewerOnRfq}
              onRevokeGrantByRep={handleRevokeGrantByRep}
              onSubmitRfqQuote={handleSubmitRfqQuote}
            />
          )}

          {activeScreen === 'individual' && (
            <IndividualViewerScreen
              individuals={individuals}
              selectedIndividualId={selectedIndividualId}
              onSelectIndividualId={setSelectedIndividualId}
              rfqs={allRfqs}
              grants={grants}
              onRequestOpenNda={(grant, rfq) => setNdaTarget({ grant, rfq })}
              onRequestOpenViewer={(grant, rfq) =>
                setViewerTarget({ grant, rfq, sessionCode: generateSessionCode() })
              }
            />
          )}

          {activeScreen === 'buyer_audit' && (
            <BuyerAuditLogScreen
              rfqs={ownedRfqs}
              grants={grants}
              viewLogs={viewLogs}
              statusLogs={statusLogs}
              initialRfqFilter={auditRfqFilter}
            />
          )}
        </>
      )}

      {/* Mandatory Pre-View NDA Modal */}
      <NdaAgreementModal
        isOpen={!!ndaTarget}
        grant={ndaTarget?.grant || null}
        rfq={ndaTarget?.rfq || null}
        busy={busyAction === (ndaTarget ? `nda_${ndaTarget.grant.id}` : '')}
        onClose={() => setNdaTarget(null)}
        onAgreeAndOpen={handleAgreeNdaAndOpen}
      />

      {/* Watermarked Read-Only Canvas Blueprint Viewer */}
      <BlueprintSecureViewerModal
        isOpen={!!viewerTarget}
        onClose={() => setViewerTarget(null)}
        rfqTitle={viewerTarget?.rfq.title || ''}
        rfqNumber={viewerTarget?.rfq.rfqNumber || ''}
        partName={viewerTarget?.rfq.partName || ''}
        buyerCompanyName={viewerTarget?.rfq.buyerCompanyName || ''}
        drawingFileName={viewerTarget?.rfq.drawingFileName || ''}
        drawingImageUrl={viewerTarget?.rfq.drawingImageUrl || ''}
        maskedFields={viewerTarget?.rfq.maskedFields || []}
        maskBoxes={viewerTarget?.rfq.maskBoxes || []}
        disclosureStage={viewerTarget?.grant.disclosureStage || 'masked'}
        viewerName={viewerTarget?.grant.viewerName || ''}
        companyName={viewerTarget?.grant.companyName || ''}
        viewerPhoneMasked={viewerTarget?.grant.viewerPhoneMasked || ''}
        expiresAtIso={viewerTarget?.grant.expiresAtIso || ''}
        sessionCode={viewerTarget?.sessionCode || 'SES-000000'}
        onSessionStart={handleViewerSessionStart}
        onSessionUpdate={handleViewerSessionUpdate}
      />
    </div>
  );
};
