import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Bell,
  Briefcase,
  Building2,
  Flame,
  Gavel,
  LogIn,
  LogOut,
  Megaphone,
  MessageSquare,
  Search,
  ShieldCheck,
  Store,
  Trees,
  TrendingUp,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './lib/firebase';
import {
  DEFAULT_ADS,
  DEFAULT_BUSINESSES,
  DEFAULT_FIELD_REQUESTS,
  HERO_IMAGE_PATH,
  INDUSTRIAL_COMPLEX_REGION_KEYS,
  isAdVisibleInRegion,
  isCargoCategory,
} from './data/sihwaSeed';
import { OfflineIndicator } from './components/OfflineIndicator';
import type {
  AdBanner,
  AuctionBid,
  BambooComment,
  BambooMood,
  BambooPost,
  BuddyContact,
  BuddyGroup,
  BuddyPublicProfile,
  Business,
  BusinessLicenseDoc,
  BusinessMetricEvent,
  BusinessPost,
  BusinessReport,
  CargoInquiry,
  Certificate,
  DevMessage,
  DirectMessage,
  DirectThread,
  DocumentDispatchLog,
  ExpoItem,
  FieldRequest,
  GoindolComment,
  GoindolPost,
  JobPosting,
  MachineryAuction,
  PaymentOrder,
  PlanTier,
  PreRegistration,
  Quote,
  Review,
  ScrapDailySnapshot,
  ScrapPriceItem,
  ScrapPriceSource,
  SiteAnnouncement,
  SiteNotification,
  UserProfile,
} from './types/sihwa';
import type {
  DrawingGrant,
  DrawingRfq,
  DrawingViewLog,
  RfqQuoteSubmission,
} from './types/drawingAccess';
import { AdBannerSlider } from './components/AdBannerSlider';
import { DirectorySection } from './components/DirectorySection';
import { QuoteCertificateSection } from './components/QuoteCertificateSection';
import { FieldToolsSection } from './components/FieldToolsSection';
import { ScrapPriceSection } from './components/ScrapPriceSection';
import { SubscriptionAdSection } from './components/SubscriptionAdSection';
import { DevMessageSection } from './components/DevMessageSection';
import { MachineryAuctionSection } from './components/MachineryAuctionSection';
import { ExpoSection } from './components/ExpoSection';
import { GoindolBoardSection } from './components/GoindolBoardSection';
import { BambooForestSection } from './components/BambooForestSection';
import { JobBoardSection } from './components/JobBoardSection';
import { MessengerDrawer, toMillis } from './components/MessengerDrawer';
import { MyBusinessHubSection } from './components/MyBusinessHubSection';
import { DrawingAccessHub } from './components/drawing/DrawingAccessHub';
import { NotificationDrawer } from './components/NotificationDrawer';
import { AdminConsoleSection } from './components/AdminConsoleSection';
import { LegalPoliciesModal, type LegalPolicyTab } from './components/LegalPoliciesModal';

const MSG_SOUND_STORAGE_KEY = 'gongdan_msg_sound_v1';
const MSG_SOUND_VOLUME_KEY = 'gongdan_msg_sound_vol_v1';

function playNotificationChime(volumePercent = 60) {
  const clamped = Math.max(0, Math.min(100, Math.round(volumePercent)));
  if (clamped <= 0) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Perceptual curve: 5% is a gentle whisper (~0.018), 60% is clear office (~0.24), 100% is loud factory floor (~0.68)
    const norm = clamped / 100;
    const peakGain = 0.014 + Math.pow(norm, 1.55) * 0.66;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, now);
    compressor.knee.setValueAtTime(18, now);
    compressor.ratio.setValueAtTime(6, now);
    compressor.connect(ctx.destination);

    const playTone = (
      freq: number,
      start: number,
      duration: number,
      type: OscillatorType,
      weight = 1
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      const targetPeak = Math.max(0.002, peakGain * weight);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(targetPeak, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(compressor);
      osc.start(start);
      osc.stop(start + duration);
    };

    playTone(587.33, now, 0.13, 'triangle', 1.0); // D5
    playTone(880.0, now + 0.095, 0.2, 'triangle', 1.0); // A5
    if (clamped >= 70) {
      // Extra crisp upper harmonic at higher volumes so it cuts through workshop noise
      playTone(1760.0, now + 0.095, 0.16, 'sine', 0.35);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 450);
  } catch {
    // ignore Web Audio autoplay restrictions
  }
}

function buildBuddyHandle(user: User): string {
  const emailPrefix = (user.email || '').split('@')[0] || '';
  const cleaned = emailPrefix.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32);
  if (cleaned.length >= 2) return cleaned.toLowerCase();
  return `buddy_${user.uid.slice(0, 8).toLowerCase()}`;
}

type AppTab =
  | 'directory'
  | 'scrap'
  | 'drawing'
  | 'jobs'
  | 'market'
  | 'community'
  | 'field'
  | 'myhub'
  | 'subscription'
  | 'dev'
  | 'admin';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('directory');
  const [marketSubTab, setMarketSubTab] = useState<'auction' | 'expo'>('auction');
  const [communitySubTab, setCommunitySubTab] = useState<'goindol' | 'bamboo'>('goindol');
  const [messengerOpen, setMessengerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalModalTab, setLegalModalTab] = useState<LegalPolicyTab>('terms');
  const [preselectedRfqBusinessId, setPreselectedRfqBusinessId] = useState<string | null>(null);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [docsMode, setDocsMode] = useState<'portfolio' | 'quote' | 'certificate' | 'review'>('portfolio');
  const [selectedBusiness, setSelectedBusiness] = useState<Business | null>(null);
  const [selectedRegion, setSelectedRegion] = useState<string>('시화유통상가');
  const [openRegisterModal, setOpenRegisterModal] = useState(false);
  const [homeSearchTerm, setHomeSearchTerm] = useState('');

  // Auth & Profile
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  // Domain Collections
  const [firestoreBusinesses, setFirestoreBusinesses] = useState<Business[]>([]);
  const [publicPosts, setPublicPosts] = useState<BusinessPost[]>([]);
  const [myOwnedPosts, setMyOwnedPosts] = useState<BusinessPost[]>([]);
  const [firestoreAds, setFirestoreAds] = useState<AdBanner[]>([]);
  const [firestoreRequests, setFirestoreRequests] = useState<FieldRequest[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [receivedQuotes, setReceivedQuotes] = useState<Quote[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [documentDispatches, setDocumentDispatches] = useState<DocumentDispatchLog[]>([]);
  const [devMessages, setDevMessages] = useState<DevMessage[]>([]);
  const [sentCargoInquiries, setSentCargoInquiries] = useState<CargoInquiry[]>([]);
  const [receivedCargoInquiries, setReceivedCargoInquiries] = useState<CargoInquiry[]>([]);
  const [paymentOrders, setPaymentOrders] = useState<PaymentOrder[]>([]);
  const [savedScrapSnapshots, setSavedScrapSnapshots] = useState<ScrapDailySnapshot[]>([]);
  const [liveScrapSnapshot, setLiveScrapSnapshot] = useState<ScrapDailySnapshot | null>(null);
  const [scrapLoading, setScrapLoading] = useState(false);
  const [scrapError, setScrapError] = useState<string | null>(null);
  const [machineryAuctions, setMachineryAuctions] = useState<MachineryAuction[]>([]);
  const [auctionBids, setAuctionBids] = useState<AuctionBid[]>([]);
  const [expoItems, setExpoItems] = useState<ExpoItem[]>([]);
  const [goindolPosts, setGoindolPosts] = useState<GoindolPost[]>([]);
  const [goindolComments, setGoindolComments] = useState<GoindolComment[]>([]);
  const [bambooPosts, setBambooPosts] = useState<BambooPost[]>([]);
  const [bambooComments, setBambooComments] = useState<BambooComment[]>([]);
  const [jobPostings, setJobPostings] = useState<JobPosting[]>([]);
  const [directThreads, setDirectThreads] = useState<DirectThread[]>([]);
  const [directMessages, setDirectMessages] = useState<DirectMessage[]>([]);
  const [buddies, setBuddies] = useState<BuddyContact[]>([]);
  const [buddyProfiles, setBuddyProfiles] = useState<BuddyPublicProfile[]>([]);
  const [siteNotifications, setSiteNotifications] = useState<SiteNotification[]>([]);
  const [publicAnnouncements, setPublicAnnouncements] = useState<SiteAnnouncement[]>([]);
  const [adminAnnouncements, setAdminAnnouncements] = useState<SiteAnnouncement[]>([]);
  const [buyerRfqSubmissions, setBuyerRfqSubmissions] = useState<RfqQuoteSubmission[]>([]);
  const [vendorRfqSubmissions, setVendorRfqSubmissions] = useState<RfqQuoteSubmission[]>([]);
  const [myDrawingRfqs, setMyDrawingRfqs] = useState<DrawingRfq[]>([]);
  const [receivedDrawingRfqs, setReceivedDrawingRfqs] = useState<DrawingRfq[]>([]);
  const [myDrawingGrants, setMyDrawingGrants] = useState<DrawingGrant[]>([]);
  const [invitedDrawingGrants, setInvitedDrawingGrants] = useState<DrawingGrant[]>([]);
  const [myDrawingViewLogs, setMyDrawingViewLogs] = useState<DrawingViewLog[]>([]);
  const [businessMetrics, setBusinessMetrics] = useState<BusinessMetricEvent[]>([]);
  const [businessReports, setBusinessReports] = useState<BusinessReport[]>([]);
  const [preRegistrations, setPreRegistrations] = useState<PreRegistration[]>([]);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(MSG_SOUND_STORAGE_KEY);
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [soundVolume, setSoundVolume] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(MSG_SOUND_VOLUME_KEY);
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed)) {
          return Math.max(0, Math.min(100, Math.round(parsed)));
        }
      }
      return 60;
    } catch {
      return 60;
    }
  });
  const [incomingAlert, setIncomingAlert] = useState<{
    threadId: string;
    senderName: string;
    body: string;
  } | null>(null);
  const [buddyToast, setBuddyToast] = useState<string | null>(null);

  const seenMessageIdsRef = useRef<Set<string> | null>(null);
  const messengerOpenRef = useRef(messengerOpen);
  const activeThreadIdRef = useRef(activeThreadId);
  const soundEnabledRef = useRef(soundEnabled);
  const soundVolumeRef = useRef(soundVolume);
  const lastNonZeroVolumeRef = useRef(soundVolume > 0 ? soundVolume : 60);

  useEffect(() => {
    messengerOpenRef.current = messengerOpen;
  }, [messengerOpen]);

  useEffect(() => {
    activeThreadIdRef.current = activeThreadId;
  }, [activeThreadId]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    soundVolumeRef.current = soundVolume;
    if (soundVolume > 0) {
      lastNonZeroVolumeRef.current = soundVolume;
    }
  }, [soundVolume]);

  useEffect(() => {
    if (!incomingAlert) return;
    const timer = window.setTimeout(() => setIncomingAlert(null), 7000);
    return () => window.clearTimeout(timer);
  }, [incomingAlert]);

  useEffect(() => {
    if (!buddyToast) return;
    const timer = window.setTimeout(() => setBuddyToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [buddyToast]);

  const handleToggleSound = () => {
    const currentlyActive = soundEnabled && soundVolume > 0;
    if (currentlyActive) {
      setSoundEnabled(false);
      try {
        localStorage.setItem(MSG_SOUND_STORAGE_KEY, '0');
      } catch {
        // ignore storage errors
      }
    } else {
      const restored = lastNonZeroVolumeRef.current > 0 ? lastNonZeroVolumeRef.current : 60;
      setSoundEnabled(true);
      setSoundVolume(restored);
      try {
        localStorage.setItem(MSG_SOUND_STORAGE_KEY, '1');
        localStorage.setItem(MSG_SOUND_VOLUME_KEY, String(restored));
      } catch {
        // ignore storage errors
      }
      playNotificationChime(restored);
    }
  };

  const handleChangeSoundVolume = (vol: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(vol)));
    setSoundVolume(clamped);
    const enabled = clamped > 0;
    setSoundEnabled(enabled);
    try {
      localStorage.setItem(MSG_SOUND_VOLUME_KEY, String(clamped));
      localStorage.setItem(MSG_SOUND_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  };

  const handleTestSound = (vol?: number) => {
    const target = vol !== undefined ? vol : soundEnabled ? soundVolume : 60;
    playNotificationChime(target > 0 ? target : 60);
  };

  const isDeveloperAdmin =
    Boolean(currentUser?.emailVerified) &&
    (currentUser?.email === '112kyj@gmail.com' || currentUser?.email === 'iqtech@daum.net');

  // Ensure UserProfile & public BuddyProfile exist on login
  const syncUserProfile = useCallback(async (user: User) => {
    const userRef = doc(db, 'users', user.uid);
    let resolvedProfile: UserProfile | null = null;
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        resolvedProfile = snap.data() as UserProfile;
        setUserProfile(resolvedProfile);
      } else {
        const fresh: UserProfile = {
          uid: user.uid,
          displayName: (user.displayName || '공단브릿지 회원').slice(0, 80),
          email: (user.email || 'user@gongdan.local').slice(0, 160),
          plan: 'free',
          cargoPartner: false,
          companyName: '',
          phone: '',
          faxNumber: '',
          favorites: [],
          mainPartners: [],
        };
        await setDoc(userRef, {
          ...fresh,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        resolvedProfile = fresh;
        setUserProfile(fresh);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    }

    if (resolvedProfile) {
      try {
        await setDoc(
          doc(db, 'buddy_profiles', user.uid),
          {
            uid: user.uid,
            displayName: (resolvedProfile.displayName || user.displayName || '회원').slice(0, 80),
            companyName: (resolvedProfile.companyName || '').slice(0, 100),
            region: '',
            buddyId: buildBuddyHandle(user),
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      } catch (err) {
        console.warn('[buddy_profiles] sync skipped:', err);
      }
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (user) {
        void syncUserProfile(user);
      } else {
        setUserProfile(null);
        setQuotes([]);
        setReceivedQuotes([]);
        setCertificates([]);
        setDevMessages([]);
        setMyOwnedPosts([]);
        setSentCargoInquiries([]);
        setReceivedCargoInquiries([]);
        setPaymentOrders([]);
        setDirectThreads([]);
        setDirectMessages([]);
        setBuddies([]);
        setBuddyProfiles([]);
        setSiteNotifications([]);
        setBuyerRfqSubmissions([]);
        setVendorRfqSubmissions([]);
        setMyDrawingRfqs([]);
        setReceivedDrawingRfqs([]);
        setMyDrawingGrants([]);
        setInvitedDrawingGrants([]);
        setMyDrawingViewLogs([]);
        setBusinessMetrics([]);
        setBusinessReports([]);
        setPreRegistrations([]);
        setAdminUsers([]);
        setAdminAnnouncements([]);
        setActiveThreadId(null);
        setIncomingAlert(null);
        seenMessageIdsRef.current = null;
      }
    });
    return unsub;
  }, [syncUserProfile]);

  // Public Directory, Ads, Field SOS & Reviews Subscriptions
  useEffect(() => {
    const bizQuery = query(
      collection(db, 'businesses'),
      where('status', '==', 'active'),
      limit(50)
    );
    const unsubBiz = onSnapshot(
      bizQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Business, 'id'>),
        }));
        setFirestoreBusinesses(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'businesses')
    );

    const adQuery = query(collection(db, 'ads'), where('status', '==', 'active'), limit(20));
    const unsubAds = onSnapshot(
      adQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AdBanner, 'id'>),
        }));
        setFirestoreAds(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'ads')
    );

    const sosQuery = query(
      collection(db, 'field_requests'),
      where('status', 'in', ['open', 'matched']),
      limit(30)
    );
    const unsubSos = onSnapshot(
      sosQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<FieldRequest, 'id'>),
          }))
          .filter(
            (item) =>
              item.requestType === '용달차 업체' ||
              item.requestType === '화물차 업체' ||
              item.requestType === '공장이사 업체'
          );
        setFirestoreRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'field_requests')
    );

    const reviewsQuery = query(
      collection(db, 'reviews'),
      where('rating', '>=', 1),
      limit(100)
    );
    const unsubReviews = onSnapshot(
      reviewsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Review, 'id'>),
        }));
        setReviews(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'reviews')
    );

    const postsQuery = query(
      collection(db, 'business_posts'),
      where('status', '==', 'active'),
      limit(200)
    );
    const unsubPosts = onSnapshot(
      postsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BusinessPost, 'id'>),
        }));
        setPublicPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'business_posts')
    );

    const scrapQuery = query(
      collection(db, 'scrap_price_snapshots'),
      where('status', '==', 'published'),
      limit(14)
    );
    const unsubScrap = onSnapshot(
      scrapQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ScrapDailySnapshot, 'id'>),
          }))
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        setSavedScrapSnapshots(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'scrap_price_snapshots')
    );

    const auctionQuery = query(
      collection(db, 'machinery_auctions'),
      where('status', 'in', ['active', 'closed']),
      limit(50)
    );
    const unsubAuctions = onSnapshot(
      auctionQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<MachineryAuction, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setMachineryAuctions(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'machinery_auctions')
    );

    const bidsQuery = query(
      collection(db, 'auction_bids'),
      where('amount', '>=', 10000),
      limit(200)
    );
    const unsubBids = onSnapshot(
      bidsQuery,
      (snap) => {
        setAuctionBids(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuctionBid, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'auction_bids')
    );

    const expoQuery = query(
      collection(db, 'expo_items'),
      where('status', '==', 'active'),
      limit(100)
    );
    const unsubExpo = onSnapshot(
      expoQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ExpoItem, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setExpoItems(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'expo_items')
    );

    const goindolQuery = query(
      collection(db, 'goindol_posts'),
      where('status', '==', 'active'),
      limit(100)
    );
    const unsubGoindol = onSnapshot(
      goindolQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GoindolPost, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setGoindolPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'goindol_posts')
    );

    const goindolCommentsQuery = query(
      collection(db, 'goindol_comments'),
      where('status', '==', 'active'),
      limit(200)
    );
    const unsubGoindolComments = onSnapshot(
      goindolCommentsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<GoindolComment, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return at - bt;
        });
        setGoindolComments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'goindol_comments')
    );

    const bambooQuery = query(
      collection(db, 'bamboo_posts'),
      where('status', '==', 'active'),
      limit(100)
    );
    const unsubBamboo = onSnapshot(
      bambooQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BambooPost, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setBambooPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bamboo_posts')
    );

    const bambooCommentsQuery = query(
      collection(db, 'bamboo_comments'),
      where('status', '==', 'active'),
      limit(200)
    );
    const unsubBambooComments = onSnapshot(
      bambooCommentsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BambooComment, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return at - bt;
        });
        setBambooComments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'bamboo_comments')
    );

    const jobsQuery = query(
      collection(db, 'job_postings'),
      where('status', 'in', ['open', 'closed']),
      limit(100)
    );
    const unsubJobs = onSnapshot(
      jobsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<JobPosting, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setJobPostings(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'job_postings')
    );

    const annQuery = query(
      collection(db, 'site_announcements'),
      where('status', '==', 'active'),
      limit(20)
    );
    const unsubAnn = onSnapshot(
      annQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SiteAnnouncement, 'id'>),
        }));
        list.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
        setPublicAnnouncements(list);
      },
      (err) => console.warn('[site_announcements] public read skipped:', err)
    );

    return () => {
      unsubBiz();
      unsubAds();
      unsubSos();
      unsubReviews();
      unsubPosts();
      unsubScrap();
      unsubAuctions();
      unsubBids();
      unsubExpo();
      unsubGoindol();
      unsubGoindolComments();
      unsubBamboo();
      unsubBambooComments();
      unsubJobs();
      unsubAnn();
    };
  }, []);

  // Authenticated User Private Collections (Quotes, Certificates, Dev Messages)
  useEffect(() => {
    if (!authReady || !currentUser?.uid) return;
    const uid = currentUser.uid;

    const qQuotes = query(
      collection(db, 'quotes'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubQuotes = onSnapshot(
      qQuotes,
      (snap) => {
        setQuotes(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quote, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'quotes')
    );

    let unsubReceivedQuotes = () => {};
    if (currentUser.emailVerified && currentUser.email) {
      const qReceivedQuotes = query(
        collection(db, 'quotes'),
        where('visibilityScope', '==', 'designated_only'),
        where('recipientEmail', '==', currentUser.email),
        limit(30)
      );
      unsubReceivedQuotes = onSnapshot(
        qReceivedQuotes,
        (snap) => {
          setReceivedQuotes(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Quote, 'id'>) }))
          );
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'quotes')
      );
    }

    const qCerts = query(
      collection(db, 'certificates'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(30)
    );
    const unsubCerts = onSnapshot(
      qCerts,
      (snap) => {
        setCertificates(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Certificate, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'certificates')
    );

    const qMessages = isDeveloperAdmin
      ? query(collection(db, 'dev_messages'), orderBy('createdAt', 'desc'), limit(50))
      : query(
          collection(db, 'dev_messages'),
          where('ownerId', '==', uid),
          orderBy('createdAt', 'desc'),
          limit(30)
        );
    const unsubMessages = onSnapshot(
      qMessages,
      (snap) => {
        setDevMessages(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DevMessage, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'dev_messages')
    );

    const qSentInquiries = query(
      collection(db, 'cargo_inquiries'),
      where('ownerId', '==', uid),
      limit(30)
    );
    const unsubSentInquiries = onSnapshot(
      qSentInquiries,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CargoInquiry, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setSentCargoInquiries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'cargo_inquiries')
    );

    const qReceivedInquiries = query(
      collection(db, 'cargo_inquiries'),
      where('targetOperatorId', '==', uid),
      limit(30)
    );
    const unsubReceivedInquiries = onSnapshot(
      qReceivedInquiries,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<CargoInquiry, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setReceivedCargoInquiries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'cargo_inquiries')
    );

    const qMyPosts = query(
      collection(db, 'business_posts'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubMyPosts = onSnapshot(
      qMyPosts,
      (snap) => {
        setMyOwnedPosts(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BusinessPost, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'business_posts')
    );

    const qPaymentOrders = isDeveloperAdmin
      ? query(collection(db, 'payment_orders'), limit(50))
      : query(
          collection(db, 'payment_orders'),
          where('ownerId', '==', uid),
          limit(30)
        );
    const unsubPayments = onSnapshot(
      qPaymentOrders,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PaymentOrder, 'id'>),
        }));
        list.sort((a, b) => {
          const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
          return bt - at;
        });
        setPaymentOrders(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payment_orders')
    );

    const qDirectThreads = query(
      collection(db, 'direct_threads'),
      where('participants', 'array-contains', uid),
      limit(40)
    );
    const unsubDirectThreads = onSnapshot(
      qDirectThreads,
      (snap) => {
        setDirectThreads(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DirectThread, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'direct_threads')
    );

    const qDirectMessages = query(
      collection(db, 'direct_messages'),
      where('participants', 'array-contains', uid),
      limit(150)
    );
    const unsubDirectMessages = onSnapshot(
      qDirectMessages,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DirectMessage, 'id'>),
        }));
        if (seenMessageIdsRef.current === null) {
          seenMessageIdsRef.current = new Set(list.map((m) => m.id));
        } else {
          const newlyReceived: DirectMessage[] = [];
          for (const msg of list) {
            if (!seenMessageIdsRef.current.has(msg.id)) {
              seenMessageIdsRef.current.add(msg.id);
              if (msg.senderId !== uid) {
                newlyReceived.push(msg);
              }
            }
          }
          if (newlyReceived.length > 0) {
            newlyReceived.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
            const latest = newlyReceived[0];
            const isCurrentlyViewing =
              messengerOpenRef.current && activeThreadIdRef.current === latest.threadId;
            if (!isCurrentlyViewing) {
              setIncomingAlert({
                threadId: latest.threadId,
                senderName: latest.senderName,
                body: latest.body,
              });
              if (soundEnabledRef.current && soundVolumeRef.current > 0) {
                playNotificationChime(soundVolumeRef.current);
              }
            }
          }
        }
        setDirectMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'direct_messages')
    );

    const qBuddies = query(
      collection(db, 'buddy_contacts'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const unsubBuddies = onSnapshot(
      qBuddies,
      (snap) => {
        setBuddies(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BuddyContact, 'id'>) }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'buddy_contacts')
    );

    const qBuddyProfiles = query(collection(db, 'buddy_profiles'), limit(100));
    const unsubBuddyProfiles = onSnapshot(
      qBuddyProfiles,
      (snap) => {
        setBuddyProfiles(
          snap.docs.map((d) => ({ ...(d.data() as BuddyPublicProfile), uid: d.id }))
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'buddy_profiles')
    );

    const qNotifs = query(
      collection(db, 'site_notifications'),
      where('recipientUid', '==', uid),
      limit(50)
    );
    const unsubNotifs = onSnapshot(
      qNotifs,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<SiteNotification, 'id'>),
        }));
        list.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
        setSiteNotifications(list);
      },
      (err) => console.warn('[site_notifications] read skipped:', err)
    );

    const qBuyerSubs = query(
      collection(db, 'rfq_submissions'),
      where('rfqOwnerId', '==', uid),
      limit(100)
    );
    const unsubBuyerSubs = onSnapshot(
      qBuyerSubs,
      (snap) => {
        setBuyerRfqSubmissions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RfqQuoteSubmission, 'id'>) }))
        );
      },
      (err) => console.warn('[rfq_submissions/buyer] read skipped:', err)
    );

    const qVendorSubs = query(
      collection(db, 'rfq_submissions'),
      where('vendorOwnerUid', '==', uid),
      limit(100)
    );
    const unsubVendorSubs = onSnapshot(
      qVendorSubs,
      (snap) => {
        setVendorRfqSubmissions(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RfqQuoteSubmission, 'id'>) }))
        );
      },
      (err) => console.warn('[rfq_submissions/vendor] read skipped:', err)
    );

    const unsubMyRfqs = onSnapshot(
      query(collection(db, 'drawing_rfqs'), where('ownerId', '==', uid), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingRfq, 'id'>) }));
        list.sort((a, b) =>
          (b.drawingUploadedAtIso || b.deadlineDate || '').localeCompare(
            a.drawingUploadedAtIso || a.deadlineDate || ''
          )
        );
        setMyDrawingRfqs(list);
      },
      (err) => console.warn('[drawing_rfqs/owned] read skipped:', err)
    );

    const unsubReceivedRfqs = onSnapshot(
      query(collection(db, 'drawing_rfqs'), where('targetOwnerUids', 'array-contains', uid), limit(60)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingRfq, 'id'>) }));
        list.sort((a, b) => (a.deadlineDate || '').localeCompare(b.deadlineDate || ''));
        setReceivedDrawingRfqs(list);
      },
      (err) => console.warn('[drawing_rfqs/received] read skipped:', err)
    );

    const unsubMyGrants = onSnapshot(
      query(collection(db, 'drawing_grants'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        setMyDrawingGrants(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingGrant, 'id'>) }))
        );
      },
      (err) => console.warn('[drawing_grants/owned] read skipped:', err)
    );

    const unsubInvitedGrants = onSnapshot(
      query(collection(db, 'drawing_grants'), where('viewerUid', '==', uid), limit(60)),
      (snap) => {
        setInvitedDrawingGrants(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingGrant, 'id'>) }))
        );
      },
      (err) => console.warn('[drawing_grants/viewer] read skipped:', err)
    );

    const unsubMyViewLogs = onSnapshot(
      query(collection(db, 'drawing_view_logs'), where('ownerId', '==', uid), limit(120)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<DrawingViewLog, 'id'>) }));
        list.sort((a, b) => (b.startedAtIso || '').localeCompare(a.startedAtIso || ''));
        setMyDrawingViewLogs(list);
      },
      (err) => console.warn('[drawing_view_logs/owned] read skipped:', err)
    );

    const unsubBizMetrics = onSnapshot(
      query(collection(db, 'business_metrics'), where('businessOwnerId', '==', uid), limit(300)),
      (snap) => {
        setBusinessMetrics(
          snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BusinessMetricEvent, 'id'>) }))
        );
      },
      (err) => console.warn('[business_metrics] read skipped:', err)
    );

    const unsubDispatches = onSnapshot(
      query(collection(db, 'document_dispatches'), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DocumentDispatchLog, 'id'>),
        }));
        list.sort((a, b) => (b.dispatchedAtIso || '').localeCompare(a.dispatchedAtIso || ''));
        setDocumentDispatches(list);
      },
      (err) => console.warn('[document_dispatches] read skipped:', err)
    );

    let unsubReports = () => {};
    let unsubPreReg = () => {};
    let unsubAdminUsers = () => {};
    let unsubAdminAnn = () => {};
    if (isDeveloperAdmin) {
      unsubReports = onSnapshot(
        query(collection(db, 'business_reports'), limit(100)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BusinessReport, 'id'>),
          }));
          list.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
          setBusinessReports(list);
        },
        (err) => console.warn('[business_reports] admin read skipped:', err)
      );
      unsubPreReg = onSnapshot(
        query(collection(db, 'pre_registrations'), limit(100)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PreRegistration, 'id'>),
          }));
          list.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
          setPreRegistrations(list);
        },
        (err) => console.warn('[pre_registrations] admin read skipped:', err)
      );
      unsubAdminUsers = onSnapshot(
        query(collection(db, 'users'), limit(150)),
        (snap) => {
          setAdminUsers(
            snap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id }))
          );
        },
        (err) => console.warn('[users] admin read skipped:', err)
      );
      unsubAdminAnn = onSnapshot(
        query(collection(db, 'site_announcements'), limit(50)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SiteAnnouncement, 'id'>),
          }));
          list.sort((a, b) => (b.createdAtIso || '').localeCompare(a.createdAtIso || ''));
          setAdminAnnouncements(list);
        },
        (err) => console.warn('[site_announcements] admin read skipped:', err)
      );
    }

    return () => {
      unsubQuotes();
      unsubReceivedQuotes();
      unsubCerts();
      unsubMessages();
      unsubSentInquiries();
      unsubReceivedInquiries();
      unsubMyPosts();
      unsubPayments();
      unsubDirectThreads();
      unsubDirectMessages();
      unsubBuddies();
      unsubBuddyProfiles();
      unsubNotifs();
      unsubBuyerSubs();
      unsubVendorSubs();
      unsubMyRfqs();
      unsubReceivedRfqs();
      unsubMyGrants();
      unsubInvitedGrants();
      unsubMyViewLogs();
      unsubBizMetrics();
      unsubDispatches();
      unsubReports();
      unsubPreReg();
      unsubAdminUsers();
      unsubAdminAnn();
    };
  }, [authReady, currentUser?.uid, currentUser?.email, currentUser?.emailVerified, isDeveloperAdmin]);

  const allBusinesses = useMemo(
    () => [...firestoreBusinesses, ...DEFAULT_BUSINESSES],
    [firestoreBusinesses]
  );
  const allPosts = useMemo(() => {
    const map = new Map<string, BusinessPost>();
    for (const p of publicPosts) map.set(p.id, p);
    for (const p of myOwnedPosts) map.set(p.id, p);
    const merged = Array.from(map.values());
    merged.sort((a, b) => {
      const at = (a.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      const bt = (b.createdAt as { seconds?: number } | undefined)?.seconds || 0;
      return bt - at;
    });
    return merged;
  }, [publicPosts, myOwnedPosts]);
  const allAds = useMemo(() => [...firestoreAds, ...DEFAULT_ADS], [firestoreAds]);
  const allFieldRequests = useMemo(
    () => [...firestoreRequests, ...DEFAULT_FIELD_REQUESTS],
    [firestoreRequests]
  );

  const myBusinesses = useMemo(
    () =>
      currentUser
        ? firestoreBusinesses.filter((b) => b.ownerId === currentUser.uid)
        : [],
    [firestoreBusinesses, currentUser]
  );

  const topBannerAds = useMemo(
    () =>
      allAds.filter(
        (a) =>
          a.status === 'active' &&
          (a.placement === 'top_banner' || a.placement === 'both') &&
          isAdVisibleInRegion(a, selectedRegion)
      ),
    [allAds, selectedRegion]
  );

  const buddyFriendUids = useMemo(() => buddies.map((b) => b.friendUid), [buddies]);

  const { unreadByThread, totalUnreadCount } = useMemo(() => {
    const map: Record<string, number> = {};
    if (!currentUser) return { unreadByThread: map, totalUnreadCount: 0 };
    const uid = currentUser.uid;
    let total = 0;

    for (const thread of directThreads) {
      const myLastReadMs =
        thread.initiatorId === uid
          ? toMillis(thread.initiatorLastReadAt)
          : toMillis(thread.receiverLastReadAt);

      let count = 0;
      for (const msg of directMessages) {
        if (
          msg.threadId === thread.id &&
          msg.senderId !== uid &&
          toMillis(msg.createdAt) > myLastReadMs
        ) {
          count += 1;
        }
      }
      if (
        count === 0 &&
        thread.lastMessage &&
        thread.lastSenderId &&
        thread.lastSenderId !== uid &&
        toMillis(thread.updatedAt) > myLastReadMs
      ) {
        count = 1;
      }
      if (count > 0) {
        map[thread.id] = count;
        total += count;
      }
    }
    return { unreadByThread: map, totalUnreadCount: total };
  }, [currentUser, directThreads, directMessages]);

  const unreadNotificationCount = useMemo(
    () => siteNotifications.filter((n) => !n.read).length,
    [siteNotifications]
  );

  // Completed transaction counts per business & verified buyer review eligibility
  const { completedTradeCountByBiz, verifiedReviewBusinessIds } = useMemo(() => {
    const counts: Record<string, number> = {};
    const verifiedSet = new Set<string>();
    const seenSubIds = new Set<string>();
    const allSubs = [...buyerRfqSubmissions, ...vendorRfqSubmissions];
    for (const sub of allSubs) {
      if (seenSubIds.has(sub.id)) continue;
      seenSubIds.add(sub.id);
      if (sub.status === 'completed') {
        counts[sub.companyId] = (counts[sub.companyId] || 0) + 1;
        if (currentUser && sub.rfqOwnerId === currentUser.uid) {
          verifiedSet.add(sub.companyId);
        }
      }
    }
    const seenQuoteIds = new Set<string>();
    for (const q of [...quotes, ...receivedQuotes]) {
      if (seenQuoteIds.has(q.id)) continue;
      seenQuoteIds.add(q.id);
      if (q.status === 'accepted' && q.targetBusinessId) {
        counts[q.targetBusinessId] = (counts[q.targetBusinessId] || 0) + 1;
        if (currentUser && q.ownerId === currentUser.uid) {
          verifiedSet.add(q.targetBusinessId);
        }
      }
    }
    return { completedTradeCountByBiz: counts, verifiedReviewBusinessIds: verifiedSet };
  }, [buyerRfqSubmissions, vendorRfqSubmissions, quotes, receivedQuotes, currentUser]);

  const pinnedAnnouncements = useMemo(
    () => publicAnnouncements.filter((a) => a.status === 'active' && a.pinned),
    [publicAnnouncements]
  );

  const handleSignIn = async () => {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign in cancelled or failed:', err);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const userPlan: PlanTier = userProfile?.plan || 'free';
  const favorites = userProfile?.favorites || [];
  const mainPartners = userProfile?.mainPartners || [];

  const handleToggleFavorite = async (businessId: string) => {
    if (!currentUser) {
      void handleSignIn();
      return;
    }
    const nextFavs = favorites.includes(businessId)
      ? favorites.filter((id) => id !== businessId)
      : [...favorites, businessId].slice(0, 30);

    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        favorites: nextFavs,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, favorites: nextFavs } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const handleToggleMainPartner = async (businessId: string) => {
    if (!currentUser) {
      void handleSignIn();
      return;
    }
    const nextPartners = mainPartners.includes(businessId)
      ? mainPartners.filter((id) => id !== businessId)
      : [...mainPartners, businessId].slice(0, 30);

    try {
      await updateDoc(doc(db, 'users', currentUser.uid), {
        mainPartners: nextPartners,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, mainPartners: nextPartners } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const handleSaveBusiness = async (
    payload: Omit<Business, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status'>,
    editId?: string
  ): Promise<Business | undefined> => {
    if (!currentUser) return undefined;
    const sanitizedPayload = {
      ...payload,
      deliveryAvailable: Boolean(payload.deliveryAvailable),
      coverImageUrl: payload.coverImageUrl || '',
    };
    if (editId) {
      const ref = doc(db, 'businesses', editId);
      try {
        await updateDoc(ref, {
          ...sanitizedPayload,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `businesses/${editId}`);
      }
      return undefined;
    } else {
      try {
        const docRef = await addDoc(collection(db, 'businesses'), {
          ...sanitizedPayload,
          ownerId: currentUser.uid,
          approvalStatus: 'approved',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (payload.region && selectedRegion !== '전체') {
          setSelectedRegion(payload.region);
        }
        if (isCargoCategory(payload.category) && !userProfile?.cargoPartner) {
          await updateDoc(doc(db, 'users', currentUser.uid), {
            cargoPartner: true,
            updatedAt: serverTimestamp(),
          });
          setUserProfile((prev) => (prev ? { ...prev, cargoPartner: true } : prev));
        }
        return {
          id: docRef.id,
          ownerId: currentUser.uid,
          approvalStatus: 'approved',
          status: 'active',
          ...sanitizedPayload,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'businesses');
      }
      return undefined;
    }
  };

  const handleDeleteBusiness = async (businessId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'businesses', businessId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `businesses/${businessId}`);
    }
  };

  const handleSavePost = async (
    payload: Omit<BusinessPost, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
    editId?: string
  ) => {
    if (!currentUser) return;
    if (editId) {
      try {
        await updateDoc(doc(db, 'business_posts', editId), {
          businessName: payload.businessName,
          postType: payload.postType,
          title: payload.title,
          content: payload.content,
          workSpec: payload.workSpec || '',
          photoNames: (payload.photoNames || []).slice(0, 4),
          status: payload.status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `business_posts/${editId}`);
      }
    } else {
      try {
        await addDoc(collection(db, 'business_posts'), {
          ...payload,
          photoNames: (payload.photoNames || []).slice(0, 4),
          ownerId: currentUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'business_posts');
      }
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'business_posts', postId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `business_posts/${postId}`);
    }
  };

  const handleCreateQuote = async (
    payload: Omit<Quote, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'quotes'), {
        ...payload,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'quotes');
    }
  };

  const handleUpdateQuoteStatus = async (quoteId: string, status: Quote['status']) => {
    try {
      await updateDoc(doc(db, 'quotes', quoteId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `quotes/${quoteId}`);
    }
  };

  const handleCreateCertificate = async (
    payload: Omit<Certificate, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'certificates'), {
        ...payload,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'certificates');
    }
  };

  const handleMarkFaxSent = async (certId: string) => {
    try {
      await updateDoc(doc(db, 'certificates', certId), {
        status: 'fax_sent',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `certificates/${certId}`);
    }
  };

  const handleCreateReview = async (
    payload: Omit<Review, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'reviews'), {
        ...payload,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'reviews');
    }
  };

  const handleChangePlan = async (nextPlan: PlanTier) => {
    if (!currentUser) return;
    try {
      await syncUserProfile(currentUser);
      await updateDoc(doc(db, 'users', currentUser.uid), {
        plan: nextPlan,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, plan: nextPlan } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const handleToggleCargoPartner = async (active: boolean) => {
    if (!currentUser) return;
    try {
      await syncUserProfile(currentUser);
      await updateDoc(doc(db, 'users', currentUser.uid), {
        cargoPartner: active,
        updatedAt: serverTimestamp(),
      });
      setUserProfile((prev) => (prev ? { ...prev, cargoPartner: active } : prev));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
    }
  };

  const handleCreatePaymentOrder = async (
    payload: Omit<PaymentOrder, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser) return;
    try {
      await syncUserProfile(currentUser);
      await addDoc(collection(db, 'payment_orders'), {
        ...payload,
        ownerId: currentUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (payload.productType === 'pro_subscription') {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          plan: 'pro',
          updatedAt: serverTimestamp(),
        });
        setUserProfile((prev) => (prev ? { ...prev, plan: 'pro' } : prev));
      } else if (payload.productType === 'cargo_partner') {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          cargoPartner: true,
          updatedAt: serverTimestamp(),
        });
        setUserProfile((prev) => (prev ? { ...prev, cargoPartner: true } : prev));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'payment_orders');
    }
  };

  const handleUpdatePaymentOrderStatus = async (
    orderId: string,
    status: PaymentOrder['status']
  ) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'payment_orders', orderId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payment_orders/${orderId}`);
    }
  };

  const handleCreateAd = async (
    payload: Omit<AdBanner, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status'>
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'ads'), {
        ...payload,
        ownerId: currentUser.uid,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'ads');
    }
  };

  const handleDeleteAd = async (adId: string) => {
    try {
      await deleteDoc(doc(db, 'ads', adId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `ads/${adId}`);
    }
  };

  const handleCreateFieldRequest = async (
    payload: Omit<FieldRequest, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status'>
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'field_requests'), {
        ...payload,
        ownerId: currentUser.uid,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (!userProfile?.cargoPartner) {
        await updateDoc(doc(db, 'users', currentUser.uid), {
          cargoPartner: true,
          updatedAt: serverTimestamp(),
        });
        setUserProfile((prev) => (prev ? { ...prev, cargoPartner: true } : prev));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'field_requests');
    }
  };

  const handleMarkFieldMatched = async (requestId: string) => {
    try {
      await updateDoc(doc(db, 'field_requests', requestId), {
        status: 'matched',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `field_requests/${requestId}`);
    }
  };

  const handleSendDevMessage = async (
    payload: Omit<
      DevMessage,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status' | 'adminReply'
    >
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'dev_messages'), {
        ...payload,
        ownerId: currentUser.uid,
        status: 'received',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'dev_messages');
    }
  };

  const handleReplyDevMessage = async (messageId: string, reply: string) => {
    if (!isDeveloperAdmin || !reply.trim()) return;
    try {
      await updateDoc(doc(db, 'dev_messages', messageId), {
        adminReply: reply.trim().slice(0, 500),
        status: 'replied',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dev_messages/${messageId}`);
    }
  };

  const handleCreateCargoInquiry = async (
    payload: Omit<
      CargoInquiry,
      'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'status' | 'quotedPrice' | 'operatorReply'
    >
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'cargo_inquiries'), {
        ...payload,
        ownerId: currentUser.uid,
        status: 'requested',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'cargo_inquiries');
    }
  };

  const handleReplyCargoInquiry = async (
    inquiryId: string,
    quotedPrice: number,
    operatorReply: string
  ) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'cargo_inquiries', inquiryId), {
        quotedPrice: Math.max(0, quotedPrice),
        operatorReply: operatorReply.trim().slice(0, 400),
        status: 'quoted',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cargo_inquiries/${inquiryId}`);
    }
  };

  const handleConfirmCargoInquiry = async (inquiryId: string) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'cargo_inquiries', inquiryId), {
        status: 'confirmed',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cargo_inquiries/${inquiryId}`);
    }
  };

  const handleFetchLiveScrapPrices = useCallback(
    async (force = false, mode: 'yesterday' | 'today' = 'yesterday') => {
      setScrapLoading(true);
      setScrapError(null);
      try {
        const params = new URLSearchParams({ mode });
        if (force) params.set('force', '1');
        const res = await fetch(`/api/scrap-prices?${params.toString()}`);
        const data = (await res.json()) as Partial<ScrapDailySnapshot> & { error?: string };
        if (!res.ok || !data.items || !data.dateKey) {
          throw new Error(data.error || '고철 시세를 불러오는 중 오류가 발생했습니다.');
        }
        setLiveScrapSnapshot({
          id: data.dateKey,
          dateKey: data.dateKey,
          sourceType: 'live_search',
          marketSummary: data.marketSummary || '',
          items: data.items,
          sources: data.sources || [],
          status: 'published',
          updatedAtText: data.updatedAtText,
        });
      } catch (err) {
        setScrapError(
          err instanceof Error ? err.message : '고철 시세를 불러오는 중 오류가 발생했습니다.'
        );
      } finally {
        setScrapLoading(false);
      }
    },
    []
  );

  const handleSaveScrapSnapshot = async (payload: {
    dateKey: string;
    sourceType: 'live_search' | 'admin_manual';
    marketSummary: string;
    items: ScrapPriceItem[];
    sources: ScrapPriceSource[];
  }) => {
    if (!currentUser || !isDeveloperAdmin) return;
    const ref = doc(db, 'scrap_price_snapshots', payload.dateKey);
    const sanitizedItems = payload.items.slice(0, 30);
    const sanitizedSources = payload.sources.slice(0, 10);
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, {
          updatedBy: currentUser.uid,
          sourceType: payload.sourceType,
          marketSummary: payload.marketSummary.slice(0, 500),
          items: sanitizedItems,
          sources: sanitizedSources,
          status: 'published',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          dateKey: payload.dateKey,
          updatedBy: currentUser.uid,
          sourceType: payload.sourceType,
          marketSummary: payload.marketSummary.slice(0, 500),
          items: sanitizedItems,
          sources: sanitizedSources,
          status: 'published',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `scrap_price_snapshots/${payload.dateKey}`);
    }
  };

  const handleCreateAuction = async (
    payload: Omit<
      MachineryAuction,
      | 'id'
      | 'ownerId'
      | 'currentBid'
      | 'bidCount'
      | 'highestBidderId'
      | 'highestBidderName'
      | 'status'
      | 'createdAt'
      | 'updatedAt'
    >
  ) => {
    if (!currentUser) return;
    const cleanPayload: Record<string, unknown> = {
      ownerId: currentUser.uid,
      sellerCompany: payload.sellerCompany,
      sellerPhone: payload.sellerPhone,
      region: payload.region,
      title: payload.title,
      manufacturer: payload.manufacturer,
      modelYear: payload.modelYear || '',
      condition: payload.condition,
      description: payload.description,
      imageUrl: payload.imageUrl || '',
      startPrice: payload.startPrice,
      bidStep: payload.bidStep,
      currentBid: payload.startPrice,
      bidCount: 0,
      endsAtIso: payload.endsAtIso,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (payload.buyoutPrice && payload.buyoutPrice >= payload.startPrice) {
      cleanPayload.buyoutPrice = payload.buyoutPrice;
    }
    try {
      await addDoc(collection(db, 'machinery_auctions'), cleanPayload);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'machinery_auctions');
    }
  };

  const handlePlaceBid = async (
    auction: MachineryAuction,
    bidAmount: number,
    bidderName: string,
    isBuyout = false
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'auction_bids'), {
        auctionId: auction.id,
        ownerId: currentUser.uid,
        bidderName: bidderName.slice(0, 80),
        amount: bidAmount,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'machinery_auctions', auction.id), {
        currentBid: bidAmount,
        bidCount: auction.bidCount + 1,
        highestBidderId: currentUser.uid,
        highestBidderName: bidderName.slice(0, 80),
        status: isBuyout ? 'closed' : 'active',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `machinery_auctions/${auction.id}`);
    }
  };

  const handleCloseAuction = async (auctionId: string) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'machinery_auctions', auctionId), {
        status: 'closed',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `machinery_auctions/${auctionId}`);
    }
  };

  const handleDeleteAuction = async (auctionId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'machinery_auctions', auctionId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `machinery_auctions/${auctionId}`);
    }
  };

  const handleSaveExpoItem = async (
    payload: Omit<ExpoItem, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser) return;
    const itemId = `${currentUser.uid}_slot_${payload.slotIndex}`;
    try {
      await setDoc(doc(db, 'expo_items', itemId), {
        ownerId: currentUser.uid,
        slotIndex: payload.slotIndex,
        companyName: payload.companyName,
        region: payload.region,
        category: payload.category,
        productName: payload.productName,
        specSummary: payload.specSummary,
        description: payload.description,
        priceLabel: payload.priceLabel || '',
        phone: payload.phone,
        imageUrl: payload.imageUrl || '',
        registrationFee: 0,
        paymentOrderNumber: payload.paymentOrderNumber || '',
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `expo_items/${itemId}`);
    }
  };

  const handleDeleteExpoItem = async (itemId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'expo_items', itemId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `expo_items/${itemId}`);
    }
  };

  const handleCreateGoindolPost = async (
    payload: Omit<GoindolPost, 'id' | 'ownerId' | 'likeCount' | 'status' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'goindol_posts'), {
        ownerId: currentUser.uid,
        authorName: payload.authorName,
        authorCompany: payload.authorCompany || '',
        category: payload.category,
        title: payload.title,
        content: payload.content,
        specTag: payload.specTag || '',
        imageUrl: payload.imageUrl || '',
        likeCount: 0,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'goindol_posts');
    }
  };

  const handleDeleteGoindolPost = async (postId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'goindol_posts', postId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `goindol_posts/${postId}`);
    }
  };

  const handleLikeGoindolPost = async (post: GoindolPost) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'goindol_posts', post.id), {
        likeCount: post.likeCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `goindol_posts/${post.id}`);
    }
  };

  const handleCreateGoindolComment = async (
    payload: Omit<GoindolComment, 'id' | 'ownerId' | 'status' | 'createdAt' | 'updatedAt'>
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'goindol_comments'), {
        postId: payload.postId,
        ownerId: currentUser.uid,
        authorName: payload.authorName,
        content: payload.content,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'goindol_comments');
    }
  };

  const handleDeleteGoindolComment = async (commentId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'goindol_comments', commentId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `goindol_comments/${commentId}`);
    }
  };

  const handleMarkThreadRead = useCallback(
    async (thread: DirectThread) => {
      if (!currentUser) return;
      const isInitiator = thread.initiatorId === currentUser.uid;
      try {
        await updateDoc(
          doc(db, 'direct_threads', thread.id),
          isInitiator
            ? { initiatorLastReadAt: serverTimestamp() }
            : { receiverLastReadAt: serverTimestamp() }
        );
      } catch (err) {
        console.warn('[direct_threads] markRead skipped:', err);
      }
    },
    [currentUser]
  );

  const handleOpenDirectChat = async (target: {
    ownerId: string;
    displayName: string;
    contextId: string;
    contextTitle: string;
  }) => {
    if (!currentUser) {
      void handleSignIn();
      return;
    }
    if (!target.ownerId || target.ownerId === 'sample') {
      setMessengerOpen(true);
      return;
    }
    if (target.ownerId === currentUser.uid) {
      setMessengerOpen(true);
      return;
    }
    const pair = [currentUser.uid, target.ownerId].sort();
    const safeCtx = target.contextId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36) || 'biz';
    const threadId = `${pair[0].slice(0, 36)}_${pair[1].slice(0, 36)}_${safeCtx}`.slice(0, 120);
    const threadRef = doc(db, 'direct_threads', threadId);
    try {
      const existingSnap = await getDoc(threadRef);
      if (!existingSnap.exists()) {
        const myName = (
          userProfile?.companyName ||
          userProfile?.displayName ||
          currentUser.displayName ||
          '회원'
        ).slice(0, 80);
        await setDoc(threadRef, {
          participants: [currentUser.uid, target.ownerId],
          initiatorId: currentUser.uid,
          initiatorName: myName,
          receiverId: target.ownerId,
          receiverName: (target.displayName || '사업장 담당자').slice(0, 80),
          businessId: safeCtx,
          businessName: (target.contextTitle || target.displayName || '사업장').slice(0, 100),
          lastMessage: '',
          lastSenderId: currentUser.uid,
          initiatorLastReadAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setActiveThreadId(threadId);
      setMessengerOpen(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `direct_threads/${threadId}`);
    }
  };

  const handleOpenBusinessMessage = (biz: Business) => {
    void handleTrackBusinessMetric(biz, 'message');
    void handleOpenDirectChat({
      ownerId: biz.ownerId,
      displayName: biz.representative || biz.name,
      contextId: biz.id,
      contextTitle: biz.name,
    });
  };

  const handleSendDirectMessage = async (thread: DirectThread, body: string) => {
    if (!currentUser) return;
    const trimmed = body.trim().slice(0, 1000);
    if (!trimmed) return;
    const senderName = (
      userProfile?.companyName ||
      userProfile?.displayName ||
      currentUser.displayName ||
      '회원'
    ).slice(0, 80);
    const isInitiator = thread.initiatorId === currentUser.uid;
    try {
      await addDoc(collection(db, 'direct_messages'), {
        threadId: thread.id,
        participants: thread.participants,
        senderId: currentUser.uid,
        senderName,
        body: trimmed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'direct_threads', thread.id), {
        lastMessage: trimmed.slice(0, 200),
        lastSenderId: currentUser.uid,
        ...(isInitiator
          ? { initiatorLastReadAt: serverTimestamp() }
          : { receiverLastReadAt: serverTimestamp() }),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'direct_messages');
    }
  };

  const handleDeleteDirectMessage = async (messageId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'direct_messages', messageId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `direct_messages/${messageId}`);
    }
  };

  const handleAddBuddy = async (target: {
    friendUid: string;
    friendName: string;
    companyName?: string;
    region?: string;
    group?: BuddyGroup;
    memo?: string;
  }) => {
    if (!currentUser) {
      void handleSignIn();
      return;
    }
    if (!target.friendUid || target.friendUid === 'sample' || target.friendUid === currentUser.uid) {
      return;
    }
    const contactId = `${currentUser.uid}_${target.friendUid}`.slice(0, 128);
    try {
      await setDoc(doc(db, 'buddy_contacts', contactId), {
        ownerId: currentUser.uid,
        friendUid: target.friendUid,
        friendName: (target.friendName || '회원').slice(0, 80),
        companyName: (target.companyName || '').slice(0, 100),
        region: (target.region || '').slice(0, 60),
        group: target.group || '일반 친구',
        memo: (target.memo || '').slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setBuddyToast(`'${target.friendName}'님을 버디 친구로 추가했습니다.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `buddy_contacts/${contactId}`);
    }
  };

  const handleAddBusinessBuddy = (biz: Business) => {
    if (!currentUser) {
      void handleSignIn();
      return;
    }
    if (buddyFriendUids.includes(biz.ownerId)) {
      setMessengerOpen(true);
      return;
    }
    void handleAddBuddy({
      friendUid: biz.ownerId,
      friendName: biz.representative || biz.name,
      companyName: biz.name,
      region: biz.region || '시화유통상가',
      group: '일반 친구',
    });
  };

  const handleUpdateBuddy = async (
    contactId: string,
    patch: { group?: BuddyGroup; memo?: string }
  ) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'buddy_contacts', contactId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `buddy_contacts/${contactId}`);
    }
  };

  const handleRemoveBuddy = async (contactId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'buddy_contacts', contactId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `buddy_contacts/${contactId}`);
    }
  };

  const handleStartBuddyChat = async (buddy: BuddyContact) => {
    await handleOpenDirectChat({
      ownerId: buddy.friendUid,
      displayName: buddy.friendName,
      contextId: 'buddy',
      contextTitle: buddy.companyName || buddy.friendName,
    });
  };

  const handleCreateBambooPost = async (payload: {
    anonymousName: string;
    mood: BambooMood;
    title: string;
    content: string;
  }) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'bamboo_posts'), {
        ownerId: currentUser.uid,
        anonymousName: payload.anonymousName.slice(0, 50),
        mood: payload.mood,
        title: payload.title.slice(0, 120),
        content: payload.content.slice(0, 2000),
        empathyCount: 0,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bamboo_posts');
    }
  };

  const handleDeleteBambooPost = async (postId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'bamboo_posts', postId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bamboo_posts/${postId}`);
    }
  };

  const handleEmpathizeBambooPost = async (post: BambooPost) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'bamboo_posts', post.id), {
        empathyCount: post.empathyCount + 1,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `bamboo_posts/${post.id}`);
    }
  };

  const handleCreateBambooComment = async (
    postId: string,
    anonymousName: string,
    content: string
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'bamboo_comments'), {
        postId,
        ownerId: currentUser.uid,
        anonymousName: anonymousName.slice(0, 50),
        content: content.slice(0, 500),
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'bamboo_comments');
    }
  };

  const handleDeleteBambooComment = async (commentId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'bamboo_comments', commentId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `bamboo_comments/${commentId}`);
    }
  };

  const handleCreateJobPosting = async (
    payload: Omit<
      JobPosting,
      'id' | 'ownerId' | 'isFree' | 'status' | 'createdAt' | 'updatedAt' | 'isSample'
    >
  ) => {
    if (!currentUser) return;
    try {
      await addDoc(collection(db, 'job_postings'), {
        ownerId: currentUser.uid,
        postType: payload.postType,
        complexRegion: payload.complexRegion.slice(0, 60),
        jobCategory: payload.jobCategory.slice(0, 60),
        companyOrAuthorName: payload.companyOrAuthorName.slice(0, 100),
        title: payload.title.slice(0, 120),
        salaryText: payload.salaryText.slice(0, 80),
        experienceLevel: payload.experienceLevel.slice(0, 60),
        workType: payload.workType.slice(0, 60),
        description: payload.description.slice(0, 1500),
        phone: payload.phone.slice(0, 30),
        imageUrl: (payload.imageUrl || '').slice(0, 350000),
        isFree: true,
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'job_postings');
    }
  };

  const handleToggleJobStatus = async (posting: JobPosting) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'job_postings', posting.id), {
        status: posting.status === 'open' ? 'closed' : 'open',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `job_postings/${posting.id}`);
    }
  };

  const handleDeleteJobPosting = async (jobId: string) => {
    if (!currentUser) return;
    try {
      await deleteDoc(doc(db, 'job_postings', jobId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `job_postings/${jobId}`);
    }
  };

  // --- Trust, Safety, RFQ Link, Notifications & Admin Console Handlers ---
  const handleRequestRfqWithBusiness = (biz: Business) => {
    setPreselectedRfqBusinessId(biz.id);
    setSelectedBusiness(null);
    setActiveTab('drawing');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUploadBusinessLicense = async (
    businessId: string,
    businessName: string,
    fileName: string,
    imageDataUrl: string
  ) => {
    if (!currentUser) return;
    const ref = doc(db, 'business_licenses', businessId);
    const uploadedAtIso = new Date().toISOString();
    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        await updateDoc(ref, {
          businessName: businessName.slice(0, 100),
          fileName: fileName.slice(0, 140),
          imageDataUrl,
          uploadedAtIso,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ownerId: currentUser.uid,
          businessId,
          businessName: businessName.slice(0, 100),
          fileName: fileName.slice(0, 140),
          imageDataUrl,
          uploadedAtIso,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `business_licenses/${businessId}`);
    }
  };

  const handleReportBusiness = async (biz: Business, reason: string, details: string) => {
    if (!currentUser) return;
    const allowedReasons: BusinessReport['reasonCategory'][] = [
      '허위 정보·사칭',
      '도면 유출·부정 사용 의심',
      '연락 두절·거래 불이행',
      '스팸·부적절한 홍보',
      '기타',
    ];
    const reasonCategory: BusinessReport['reasonCategory'] = allowedReasons.includes(
      reason as BusinessReport['reasonCategory']
    )
      ? (reason as BusinessReport['reasonCategory'])
      : '기타';
    try {
      await addDoc(collection(db, 'business_reports'), {
        reporterUid: currentUser.uid,
        reporterName: (userProfile?.companyName || currentUser.displayName || '회원').slice(0, 80),
        businessId: biz.id,
        businessName: biz.name.slice(0, 100),
        businessOwnerId: biz.ownerId,
        reasonCategory,
        details: details.slice(0, 500),
        status: 'pending',
        createdAtIso: new Date().toISOString(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'business_reports');
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'site_notifications', notifId), { read: true });
    } catch (err) {
      console.warn('[site_notifications] mark read failed:', err);
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!currentUser) return;
    const unread = siteNotifications.filter((n) => !n.read);
    await Promise.all(
      unread.map((n) =>
        updateDoc(doc(db, 'site_notifications', n.id), { read: true }).catch(() => {})
      )
    );
  };

  const handleApproveBusiness = async (
    businessId: string,
    approvalStatus: 'approved' | 'rejected' | 'blocked',
    reason?: string
  ) => {
    if (!isDeveloperAdmin) return;
    try {
      await updateDoc(doc(db, 'businesses', businessId), {
        approvalStatus,
        rejectionReason: (reason || '').slice(0, 200),
        status: approvalStatus === 'blocked' ? 'hidden' : 'active',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}`);
    }
  };

  const handleInspectBusinessLicense = async (
    businessId: string
  ): Promise<BusinessLicenseDoc | null> => {
    if (!isDeveloperAdmin) return null;
    try {
      const snap = await getDoc(doc(db, 'business_licenses', businessId));
      if (!snap.exists()) return null;
      return { id: snap.id, ...(snap.data() as Omit<BusinessLicenseDoc, 'id'>) };
    } catch (err) {
      console.warn('[business_licenses] inspect failed:', err);
      return null;
    }
  };

  const handleUpdateReportStatus = async (
    reportId: string,
    status: BusinessReport['status'],
    adminNote?: string
  ) => {
    if (!isDeveloperAdmin) return;
    try {
      await updateDoc(doc(db, 'business_reports', reportId), {
        status,
        adminNote: (adminNote || '').slice(0, 400),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `business_reports/${reportId}`);
    }
  };

  const handleToggleBlockUser = async (uid: string, blocked: boolean) => {
    if (!isDeveloperAdmin) return;
    try {
      await updateDoc(doc(db, 'users', uid), {
        blocked,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  };

  const handleCreateAnnouncement = async (payload: {
    title: string;
    body: string;
    pinned: boolean;
  }) => {
    if (!isDeveloperAdmin || !currentUser) return;
    try {
      await addDoc(collection(db, 'site_announcements'), {
        authorUid: currentUser.uid,
        authorName: (currentUser.displayName || '관리자').slice(0, 60),
        title: payload.title.slice(0, 140),
        body: payload.body.slice(0, 1000),
        pinned: payload.pinned,
        status: 'active',
        createdAtIso: new Date().toISOString(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'site_announcements');
    }
  };

  const handleToggleAnnouncementStatus = async (
    announcementId: string,
    status: 'active' | 'hidden'
  ) => {
    if (!isDeveloperAdmin) return;
    try {
      await updateDoc(doc(db, 'site_announcements', announcementId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `site_announcements/${announcementId}`);
    }
  };

  const handleDeleteAnnouncement = async (announcementId: string) => {
    if (!isDeveloperAdmin) return;
    try {
      await deleteDoc(doc(db, 'site_announcements', announcementId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `site_announcements/${announcementId}`);
    }
  };

  const handleUpdatePreRegistrationStatus = async (
    id: string,
    status: PreRegistration['status']
  ) => {
    if (!isDeveloperAdmin) return;
    try {
      await updateDoc(doc(db, 'pre_registrations', id), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `pre_registrations/${id}`);
    }
  };

  // --- My Business Hub Handlers (Metrics, Inline Profile Update, Review Reply, Quick RFQ Quote & Grant Revoke) ---
  const handleTrackBusinessMetric = async (
    biz: Business,
    eventType: 'view' | 'call' | 'message'
  ) => {
    if (!currentUser || !currentUser.emailVerified) return;
    if (!biz.id || !biz.ownerId || biz.ownerId === 'sample' || biz.ownerId === currentUser.uid) {
      return;
    }
    try {
      await addDoc(collection(db, 'business_metrics'), {
        businessId: biz.id,
        businessOwnerId: biz.ownerId,
        actorUid: currentUser.uid,
        eventType,
        createdAtIso: new Date().toISOString(),
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('[business_metrics] track skipped:', err);
    }
  };

  const handleOpenBusinessDetail = (
    biz: Business,
    mode: 'portfolio' | 'quote' | 'certificate' | 'review'
  ) => {
    setSelectedBusiness(biz);
    setDocsMode(mode);
    setActiveTab('directory');
    void handleTrackBusinessMetric(biz, 'view');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateMyBusinessProfile = async (
    businessId: string,
    patch: {
      description?: string;
      equipment?: string;
      materials?: string;
      coverImageUrl?: string;
      hours?: string;
      sameDayReady?: boolean;
      deliveryAvailable?: boolean;
    }
  ) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'businesses', businessId), {
        description: (patch.description ?? '').slice(0, 1000),
        equipment: (patch.equipment ?? '').slice(0, 200),
        materials: (patch.materials ?? '').slice(0, 300),
        coverImageUrl: patch.coverImageUrl ?? '',
        hours: (patch.hours ?? '').slice(0, 100),
        sameDayReady: Boolean(patch.sameDayReady),
        deliveryAvailable: Boolean(patch.deliveryAvailable),
        updatedAt: serverTimestamp(),
      });
      setSelectedBusiness((prev) =>
        prev && prev.id === businessId
          ? {
              ...prev,
              description: (patch.description ?? '').slice(0, 1000),
              equipment: (patch.equipment ?? '').slice(0, 200),
              materials: (patch.materials ?? '').slice(0, 300),
              coverImageUrl: patch.coverImageUrl ?? '',
              hours: (patch.hours ?? '').slice(0, 100),
              sameDayReady: Boolean(patch.sameDayReady),
              deliveryAvailable: Boolean(patch.deliveryAvailable),
            }
          : prev
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}`);
    }
  };

  const handleReplyReview = async (reviewId: string, ownerReply: string) => {
    if (!currentUser) return;
    try {
      await updateDoc(doc(db, 'reviews', reviewId), {
        ownerReply: ownerReply.trim().slice(0, 500),
        ownerReplyAtIso: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `reviews/${reviewId}`);
    }
  };

  const handleSubmitVendorRfqQuoteFromHub = async (payload: {
    rfq: DrawingRfq;
    companyId: string;
    companyName: string;
    quotedAmount: number;
    proposedDeliveryDate: string;
    terms: string;
  }) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    try {
      await addDoc(collection(db, 'rfq_submissions'), {
        rfqId: payload.rfq.id,
        rfqOwnerId: payload.rfq.ownerId,
        rfqTitle: payload.rfq.title.slice(0, 140),
        companyId: payload.companyId,
        companyName: payload.companyName.slice(0, 100),
        vendorOwnerUid: currentUser.uid,
        quotedAmount: Math.max(0, Math.round(payload.quotedAmount)),
        proposedDeliveryDate: payload.proposedDeliveryDate.slice(0, 10),
        terms: payload.terms.slice(0, 500),
        status: 'quoted',
        submittedAtIso: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'site_notifications'), {
        recipientUid: payload.rfq.ownerId,
        type: 'quote_submitted',
        title: `견적 도착 · ${payload.companyName}`.slice(0, 120),
        body: `${payload.rfq.title}에 ₩${Math.round(payload.quotedAmount).toLocaleString('ko-KR')} 견적이 제출되었습니다.`.slice(0, 300),
        linkTab: 'drawing',
        rfqId: payload.rfq.id,
        read: false,
        createdAtIso: nowIso,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'rfq_submissions');
    }
  };

  const handleRevokeDrawingGrantFromHub = async (grant: DrawingGrant) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    const actorName = (userProfile?.companyName || currentUser.displayName || '발주자').slice(0, 80);
    try {
      await updateDoc(doc(db, 'drawing_grants', grant.id), {
        status: 'revoked',
        lastChangedByName: actorName,
        lastChangedByRole: '발주자',
        lastChangedAtIso: nowIso,
        lastChangeReason: '내 사업장 관리에서 즉시 권한 회수',
        updatedAt: serverTimestamp(),
      });
      await addDoc(collection(db, 'drawing_status_logs'), {
        ownerId: currentUser.uid,
        rfqId: grant.rfqId,
        rfqTitle: grant.rfqTitle,
        grantId: grant.id,
        companyName: grant.companyName,
        viewerName: grant.viewerName,
        viewerUid: grant.viewerUid,
        fromStatus: grant.status,
        toStatus: 'revoked',
        disclosureStage: grant.disclosureStage,
        actorName,
        actorRole: '발주자',
        reason: '내 사업장 관리에서 즉시 권한 회수',
        changedAtIso: nowIso,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `drawing_grants/${grant.id}`);
    }
  };

  const handleLogDocumentDispatch = async (payload: {
    targetBusinessId?: string;
    docType: 'quote' | 'certificate';
    docNumber: string;
    senderCompany: string;
    recipientCompany: string;
    channel: 'email' | 'fax';
    recipientTarget: string;
    summaryText: string;
    status: 'sent' | 'failed' | 'pending_integration';
    failureReason?: string;
  }) => {
    if (!currentUser) return;
    const nowIso = new Date().toISOString();
    try {
      await addDoc(collection(db, 'document_dispatches'), {
        ownerId: currentUser.uid,
        ...(payload.targetBusinessId ? { targetBusinessId: payload.targetBusinessId } : {}),
        docType: payload.docType,
        docNumber: payload.docNumber.slice(0, 60),
        senderCompany: payload.senderCompany.slice(0, 100),
        recipientCompany: payload.recipientCompany.slice(0, 100),
        channel: payload.channel,
        recipientTarget: payload.recipientTarget.slice(0, 160),
        summaryText: payload.summaryText.slice(0, 240),
        status: payload.status,
        ...(payload.failureReason ? { failureReason: payload.failureReason.slice(0, 240) } : {}),
        dispatchedAtIso: nowIso,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'document_dispatches');
    }
  };

  const isHomeDirectory = activeTab === 'directory' && !selectedBusiness;
  const regionBusinessCount = allBusinesses.filter((b) => {
    const bizRegion = b.region || '시화유통상가';
    if (selectedRegion === '전체') return true;
    if (selectedRegion === '전국 공업단지') {
      return (
        bizRegion === '전국 공업단지' ||
        (INDUSTRIAL_COMPLEX_REGION_KEYS as readonly string[]).includes(bizRegion)
      );
    }
    return bizRegion === selectedRegion;
  }).length;
  const myRfqTotalCount = myDrawingRfqs.length + receivedDrawingRfqs.length + quotes.length;
  const visibleHomeStats = [
    regionBusinessCount > 0
      ? {
          label:
            selectedRegion === '전체'
              ? '전국 사업장'
              : selectedRegion === '전국 공업단지'
              ? '전국 공업단지 사업장'
              : `${selectedRegion} 사업장`,
          value: `${regionBusinessCount}곳`,
          tone: 'text-slate-950',
        }
      : null,
    myRfqTotalCount > 0
      ? { label: '견적 요청', value: `${myRfqTotalCount}건`, tone: 'text-orange-700' }
      : null,
  ].filter(Boolean) as { label: string; value: string; tone: string }[];

  return (
    <div className="min-h-screen bg-[#f4f6f9] text-slate-900 text-[15px] flex flex-col">
      {/* Single Authoritative Sticky Header — 사업장 등록 · 쪽지 보내기 · 알림 · 로그인 live ONLY here */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Brand */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSelectedBusiness(null);
              setActiveTab('directory');
            }}
            className="inline-flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0"
          >
            <img
              src="/pwa-192x192.png?v=2"
              alt="공단브릿지 로고"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg shrink-0 object-cover"
            />
            <span>공단브릿지</span>
          </a>

          {/* Desktop Top-Level Navigation (용달·공장이사 & 고철시세 promoted to top level) */}
          <nav className="hidden lg:flex items-center gap-4 text-[15px] font-semibold text-slate-700">
            {(
              [
                ['directory', '사업장·공단'],
                ['field', '용달·공장이사'],
                ['scrap', '고철시세'],
                ['jobs', '구인구직'],
                ['market', '경매·박람회'],
                ['community', '커뮤니티'],
                ['myhub', '내 사업장'],
              ] as const
            ).map(([tabKey, label]) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    if (tabKey === 'directory') setSelectedBusiness(null);
                    setActiveTab(tabKey);
                  }}
                  className={`whitespace-nowrap shrink-0 py-2 min-h-[44px] border-b-2 transition-colors ${
                    active
                      ? 'border-blue-700 text-blue-700 font-extrabold'
                      : 'border-transparent hover:text-slate-950'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Single Utility Cluster + 1 Solid Blue Primary CTA */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setNotificationsOpen(true)}
              aria-label="알림"
              className="min-h-[44px] px-2.5 sm:px-3 text-[13px] font-bold border border-slate-300 bg-white text-slate-800 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Bell className="w-4 h-4 text-slate-700 shrink-0" />
              <span className="hidden sm:inline">알림</span>
              {currentUser && unreadNotificationCount > 0 && (
                <span className="rounded-full bg-red-600 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-white leading-none">
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setMessengerOpen(true)}
              aria-label="쪽지 보내기"
              className="min-h-[44px] px-2.5 sm:px-3 text-[13px] font-bold border border-slate-300 bg-white text-slate-800 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4 text-slate-700 shrink-0" />
              <span className="hidden sm:inline">쪽지</span>
              {currentUser && totalUnreadCount > 0 && (
                <span className="rounded-full bg-red-600 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-white leading-none">
                  {totalUnreadCount > 99 ? '99+' : totalUnreadCount}
                </span>
              )}
            </button>
            {isDeveloperAdmin && (
              <button
                type="button"
                onClick={() => setActiveTab('admin')}
                className="min-h-[44px] px-2.5 text-[13px] font-bold border border-amber-400 bg-amber-50 text-amber-900 rounded-xl hover:bg-amber-100 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4" />
                <span className="hidden sm:inline">관리자</span>
              </button>
            )}
            {currentUser ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[44px] px-2.5 sm:px-3 text-[13px] font-bold border border-slate-300 bg-white text-slate-700 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">로그아웃</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleSignIn()}
                className="min-h-[44px] px-2.5 sm:px-3 text-[13px] font-bold border border-slate-300 bg-white text-slate-900 rounded-xl hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{authBusy ? '중...' : '로그인'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedBusiness(null);
                setActiveTab('directory');
                setOpenRegisterModal(true);
              }}
              className="px-3.5 sm:px-4 min-h-[44px] text-[14px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
            >
              사업장 등록
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Top-Level Tab Strip */}
        <div className="lg:hidden border-t border-slate-200 bg-white relative">
          <div className="flex items-center gap-1 overflow-x-auto px-3 py-1.5 pr-8 no-scrollbar">
            {(
              [
                ['directory', '사업장·공단'],
                ['field', '용달·공장이사'],
                ['scrap', '고철시세'],
                ['jobs', '구인구직'],
                ['market', '경매·박람회'],
                ['community', '커뮤니티'],
                ['myhub', '내 사업장'],
              ] as const
            ).map(([tabKey, label]) => {
              const active = activeTab === tabKey;
              return (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => {
                    if (tabKey === 'directory') setSelectedBusiness(null);
                    setActiveTab(tabKey);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`px-3.5 min-h-[44px] text-[14px] font-bold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-white to-transparent"
          />
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-4">
        {/* HOME SCREEN ONLY: Intro -> Top Search Bar -> Quick Shortcuts (견적 요청 · 용달·이사) -> Non-Zero Stats -> Founding Partner Showcase */}
        {isHomeDirectory && (
          <>
            <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
              <div className="lg:col-span-8 min-w-0 p-4 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3.5 min-w-0">
                  <div className="text-[13px] font-bold text-blue-700">
                    전국 유통상가·공업단지 가공·부품 현장 연결
                  </div>

                  {/* Intro Heading (20px+ Bold) */}
                  <h1 className="text-xl sm:text-2xl font-extrabold text-slate-950 leading-snug break-keep">
                    시화유통상가·전국 공업단지 업체 검색과 바로 견적 요청
                  </h1>

                  {/* PRIMARY ACTION AT TOP: Search Bar directly below intro copy */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const el = document.getElementById('directory-results-anchor');
                      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="flex items-stretch gap-2"
                  >
                    <div className="relative flex-1 min-w-0">
                      <Search className="w-5 h-5 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={homeSearchTerm}
                        onChange={(e) => setHomeSearchTerm(e.target.value)}
                        placeholder="업체명·상품명·업종·지역으로 검색"
                        aria-label="업체명, 상품명, 업종, 지역으로 검색"
                        className="w-full min-h-[48px] pl-11 pr-9 py-2.5 text-[15px] bg-white border border-slate-300 rounded-xl placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-600"
                      />
                      {homeSearchTerm && (
                        <button
                          type="button"
                          onClick={() => setHomeSearchTerm('')}
                          aria-label="검색어 지우기"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-600 hover:text-slate-900"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="min-h-[48px] px-5 py-2.5 text-[15px] font-bold bg-blue-700 text-white rounded-xl hover:bg-blue-800 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Search className="w-4 h-4" />
                      검색
                    </button>
                  </form>
                </div>

                {/* Non-Zero Stats Strip (Hides any 0 stat card completely) */}
                {visibleHomeStats.length > 0 && (
                  <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center gap-x-6 gap-y-2">
                    {visibleHomeStats.map((stat) => (
                      <div key={stat.label} className="flex items-baseline gap-1.5">
                        <span className="text-[13px] font-semibold text-slate-600">
                          {stat.label}
                        </span>
                        <span className={`text-base font-extrabold font-mono-num ${stat.tone}`}>
                          {stat.value}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="hidden lg:block lg:col-span-4 relative min-h-[180px] bg-slate-100">
                <img
                  src={HERO_IMAGE_PATH}
                  alt="유통상가 정밀가공 및 제조 현장"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </section>

            {/* Founding Partner Free Showcase (Below Search & Stats, Calm Distinct Tone) */}
            <AdBannerSlider
              ads={topBannerAds}
              variant="top"
              activeRegion={selectedRegion}
              businesses={allBusinesses}
              currentUserId={currentUser?.uid || null}
              onSelectBusiness={(biz) => handleOpenBusinessDetail(biz, 'portfolio')}
              onRequireSignIn={() => void handleSignIn()}
              onOpenAdApply={() => {
                setActiveTab('subscription');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          </>
        )}

        {/* Pinned Admin Announcements */}
        {pinnedAnnouncements.length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl px-4 py-3 space-y-1.5">
            {pinnedAnnouncements.slice(0, 2).map((ann) => (
              <div key={ann.id} className="flex items-start gap-2 text-[13px] text-blue-950">
                <Megaphone className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <strong className="font-bold">{ann.title}</strong>
                  <span className="text-blue-900 ml-1.5 break-keep">{ann.body}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Active Workspace View */}
        {activeTab === 'directory' && !selectedBusiness && (
          <div id="directory-results-anchor">
            <DirectorySection
              businesses={allBusinesses}
              posts={allPosts}
              favorites={favorites}
              mainPartners={mainPartners}
              buddyFriendUids={buddyFriendUids}
              ads={allAds}
              quotes={quotes}
              certificates={certificates}
              reviews={reviews}
              selectedRegion={selectedRegion}
              onChangeRegion={setSelectedRegion}
              externalSearchTerm={homeSearchTerm}
              onChangeExternalSearchTerm={setHomeSearchTerm}
              currentUserId={currentUser?.uid || null}
              userPlan={userPlan}
              onToggleFavorite={handleToggleFavorite}
              onToggleMainPartner={handleToggleMainPartner}
              onAddBuddy={handleAddBusinessBuddy}
              onSaveBusiness={handleSaveBusiness}
              onDeleteBusiness={handleDeleteBusiness}
              onStartPortfolio={(biz) => handleOpenBusinessDetail(biz, 'portfolio')}
              onStartQuote={(biz) => handleOpenBusinessDetail(biz, 'quote')}
              onStartCertificate={(biz) => handleOpenBusinessDetail(biz, 'certificate')}
              onStartReviews={(biz) => handleOpenBusinessDetail(biz, 'review')}
              onOpenMessage={handleOpenBusinessMessage}
              onTrackCall={(biz) => void handleTrackBusinessMetric(biz, 'call')}
              onOpenRegisterFromExternal={openRegisterModal}
              onCloseRegisterExternal={() => setOpenRegisterModal(false)}
              onRequireSignIn={() => void handleSignIn()}
              onNavigateAdManage={() => {
                setActiveTab('subscription');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              completedTradeCountByBiz={completedTradeCountByBiz}
              onRequestRfqWithBusiness={handleRequestRfqWithBusiness}
              onStartNewRfq={() => {
                setPreselectedRfqBusinessId(null);
                setActiveTab('drawing');
              }}
              onUploadBusinessLicense={handleUploadBusinessLicense}
            />
          </div>
        )}

        {activeTab === 'directory' && selectedBusiness && (
          <QuoteCertificateSection
            initialMode={docsMode}
            selectedBusiness={selectedBusiness}
            allBusinesses={allBusinesses}
            onBackToDirectory={() => setSelectedBusiness(null)}
            posts={allPosts}
            quotes={quotes}
            certificates={certificates}
            documentDispatches={documentDispatches}
            reviews={reviews}
            currentUserId={currentUser?.uid || null}
            currentUserName={currentUser?.displayName || ''}
            userCompanyName={userProfile?.companyName || ''}
            userPhone={userProfile?.phone || ''}
            userFax={userProfile?.faxNumber || ''}
            userPlan={userPlan}
            onCreateQuote={handleCreateQuote}
            onUpdateQuoteStatus={handleUpdateQuoteStatus}
            onCreateCertificate={handleCreateCertificate}
            onMarkFaxSent={handleMarkFaxSent}
            onLogDocumentDispatch={handleLogDocumentDispatch}
            onCreateReview={handleCreateReview}
            onSavePost={handleSavePost}
            onDeletePost={handleDeletePost}
            onOpenMessage={handleOpenBusinessMessage}
            onTrackCall={(biz) => void handleTrackBusinessMetric(biz, 'call')}
            isBuddy={buddyFriendUids.includes(selectedBusiness.ownerId)}
            onAddBuddy={handleAddBusinessBuddy}
            onRequireSignIn={() => void handleSignIn()}
            canWriteVerifiedReview={Boolean(
              currentUser &&
                selectedBusiness.ownerId !== currentUser.uid &&
                verifiedReviewBusinessIds.has(selectedBusiness.id)
            )}
            onRequestRfqWithBusiness={handleRequestRfqWithBusiness}
            onReportBusiness={handleReportBusiness}
          />
        )}

        {activeTab === 'scrap' && (
          <ScrapPriceSection
            savedSnapshots={savedScrapSnapshots}
            liveSnapshot={liveScrapSnapshot}
            loadingLive={scrapLoading}
            liveError={scrapError}
            isDeveloperAdmin={isDeveloperAdmin}
            onFetchLivePrices={handleFetchLiveScrapPrices}
            onSaveDailySnapshot={handleSaveScrapSnapshot}
          />
        )}

        {activeTab === 'drawing' && (
          <DrawingAccessHub
            currentUser={currentUser}
            userCompanyName={userProfile?.companyName || myBusinesses[0]?.name || ''}
            directoryBusinesses={allBusinesses}
            reviews={reviews}
            preselectedBusinessId={preselectedRfqBusinessId}
            onClearPreselectedBusiness={() => setPreselectedRfqBusinessId(null)}
            onRequireSignIn={() => void handleSignIn()}
          />
        )}

        {activeTab === 'jobs' && (
          <JobBoardSection
            postings={jobPostings}
            currentUser={currentUser}
            userProfile={userProfile}
            isAdmin={isDeveloperAdmin}
            buddyFriendUids={buddyFriendUids}
            onRequireAuth={() => void handleSignIn()}
            onCreatePosting={handleCreateJobPosting}
            onToggleStatus={handleToggleJobStatus}
            onDeletePosting={handleDeleteJobPosting}
            onMessagePoster={(target) => void handleOpenDirectChat(target)}
            onAddBuddy={handleAddBuddy}
          />
        )}

        {activeTab === 'market' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-1.5 inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMarketSubTab('auction')}
                className={`min-h-[42px] px-4 py-2 text-[13px] font-bold rounded-xl inline-flex items-center gap-1.5 transition-colors ${
                  marketSubTab === 'auction'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Gavel className="w-4 h-4" />
                기계 경매
                {machineryAuctions.filter((a) => a.status === 'active').length > 0
                  ? ` (${machineryAuctions.filter((a) => a.status === 'active').length})`
                  : ''}
              </button>
              <button
                type="button"
                onClick={() => setMarketSubTab('expo')}
                className={`min-h-[44px] px-4 py-2 text-[14px] font-bold rounded-xl inline-flex items-center gap-1.5 transition-colors ${
                  marketSubTab === 'expo'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Store className="w-4 h-4" />
                온라인 박람회{expoItems.length > 0 ? ` (${expoItems.length})` : ''}
              </button>
            </div>

            {marketSubTab === 'auction' ? (
              <MachineryAuctionSection
                auctions={machineryAuctions}
                bids={auctionBids}
                currentUserId={currentUser?.uid || null}
                currentUserName={currentUser?.displayName || ''}
                userCompanyName={userProfile?.companyName || myBusinesses[0]?.name || ''}
                userPhone={userProfile?.phone || myBusinesses[0]?.phone || ''}
                defaultRegion={selectedRegion}
                onCreateAuction={handleCreateAuction}
                onPlaceBid={handlePlaceBid}
                onCloseAuction={handleCloseAuction}
                onDeleteAuction={handleDeleteAuction}
                onRequireSignIn={() => void handleSignIn()}
              />
            ) : (
              <ExpoSection
                expoItems={expoItems}
                currentUserId={currentUser?.uid || null}
                currentUserName={currentUser?.displayName || ''}
                currentUserEmail={currentUser?.email || ''}
                userCompanyName={userProfile?.companyName || myBusinesses[0]?.name || ''}
                userPhone={userProfile?.phone || myBusinesses[0]?.phone || ''}
                defaultRegion={selectedRegion}
                onCreatePaymentOrder={handleCreatePaymentOrder}
                onSaveExpoItem={handleSaveExpoItem}
                onDeleteExpoItem={handleDeleteExpoItem}
                onRequireSignIn={() => void handleSignIn()}
              />
            )}
          </div>
        )}

        {activeTab === 'community' && (
          <div className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-1.5 inline-flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCommunitySubTab('goindol')}
                className={`px-4 min-h-[44px] text-[14px] font-bold rounded-xl inline-flex items-center gap-1.5 transition-colors ${
                  communitySubTab === 'goindol'
                    ? 'bg-slate-950 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Flame className="w-4 h-4" />
                고인돌{goindolPosts.length > 0 ? ` (${goindolPosts.length})` : ''}
              </button>
              <button
                type="button"
                onClick={() => setCommunitySubTab('bamboo')}
                className={`px-4 min-h-[44px] text-[14px] font-bold rounded-xl inline-flex items-center gap-1.5 transition-colors ${
                  communitySubTab === 'bamboo'
                    ? 'bg-emerald-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Trees className="w-4 h-4" />
                대나무숲{bambooPosts.length > 0 ? ` (${bambooPosts.length})` : ''}
              </button>
            </div>

            {communitySubTab === 'goindol' ? (
              <GoindolBoardSection
                posts={goindolPosts}
                comments={goindolComments}
                currentUserId={currentUser?.uid || null}
                currentUserName={currentUser?.displayName || ''}
                userCompanyName={userProfile?.companyName || myBusinesses[0]?.name || ''}
                onCreatePost={handleCreateGoindolPost}
                onDeletePost={handleDeleteGoindolPost}
                onLikePost={handleLikeGoindolPost}
                onCreateComment={handleCreateGoindolComment}
                onDeleteComment={handleDeleteGoindolComment}
                onRequireSignIn={() => void handleSignIn()}
              />
            ) : (
              <BambooForestSection
                posts={bambooPosts}
                comments={bambooComments}
                currentUser={currentUser}
                isAdmin={isDeveloperAdmin}
                onRequireAuth={() => void handleSignIn()}
                onCreatePost={handleCreateBambooPost}
                onDeletePost={handleDeleteBambooPost}
                onEmpathizePost={handleEmpathizeBambooPost}
                onCreateComment={handleCreateBambooComment}
                onDeleteComment={handleDeleteBambooComment}
              />
            )}
          </div>
        )}

        {activeTab === 'field' && (
          <FieldToolsSection
            fieldRequests={allFieldRequests}
            cargoBusinesses={allBusinesses.filter((b) => isCargoCategory(b.category))}
            myBusinesses={myBusinesses}
            sentCargoInquiries={sentCargoInquiries}
            receivedCargoInquiries={receivedCargoInquiries}
            cargoPartner={Boolean(userProfile?.cargoPartner)}
            currentUserId={currentUser?.uid || null}
            currentUserName={currentUser?.displayName || ''}
            userCompanyName={userProfile?.companyName || ''}
            userPhone={userProfile?.phone || ''}
            onCreateFieldRequest={handleCreateFieldRequest}
            onMarkFieldMatched={handleMarkFieldMatched}
            onCreateCargoInquiry={handleCreateCargoInquiry}
            onReplyCargoInquiry={handleReplyCargoInquiry}
            onConfirmCargoInquiry={handleConfirmCargoInquiry}
            onRequireSignIn={() => void handleSignIn()}
          />
        )}

        {activeTab === 'myhub' && (
          <MyBusinessHubSection
            currentUserId={currentUser?.uid || null}
            currentUserName={currentUser?.displayName || ''}
            currentUserEmail={currentUser?.email || ''}
            businesses={allBusinesses}
            myBusinesses={myBusinesses}
            reviews={reviews}
            favorites={favorites}
            mainPartners={mainPartners}
            issuedQuotes={quotes}
            receivedQuotes={receivedQuotes}
            sentRfqs={myDrawingRfqs}
            receivedRfqs={receivedDrawingRfqs}
            buyerRfqSubmissions={buyerRfqSubmissions}
            vendorRfqSubmissions={vendorRfqSubmissions}
            myDrawingGrants={myDrawingGrants}
            invitedDrawingGrants={invitedDrawingGrants}
            myDrawingViewLogs={myDrawingViewLogs}
            businessMetrics={businessMetrics}
            onToggleFavorite={handleToggleFavorite}
            onToggleMainPartner={handleToggleMainPartner}
            onOpenRegisterBusiness={() => {
              setSelectedBusiness(null);
              setActiveTab('directory');
              setOpenRegisterModal(true);
            }}
            onUpdateBusinessProfile={handleUpdateMyBusinessProfile}
            onReplyReview={handleReplyReview}
            onSubmitRfqQuote={handleSubmitVendorRfqQuoteFromHub}
            onRevokeDrawingGrant={handleRevokeDrawingGrantFromHub}
            onOpenDrawingHub={() => {
              setPreselectedRfqBusinessId(null);
              setActiveTab('drawing');
            }}
            onStartQuote={(biz) => handleOpenBusinessDetail(biz, 'quote')}
            onStartCertificate={(biz) => handleOpenBusinessDetail(biz, 'certificate')}
            onStartPortfolio={(biz) => handleOpenBusinessDetail(biz, 'portfolio')}
            onUpdateQuoteStatus={handleUpdateQuoteStatus}
            onRequireSignIn={() => void handleSignIn()}
          />
        )}

        {activeTab === 'subscription' && (
          <SubscriptionAdSection
            userPlan={userPlan}
            cargoPartner={Boolean(userProfile?.cargoPartner)}
            currentUserId={currentUser?.uid || null}
            currentUserName={currentUser?.displayName || ''}
            currentUserEmail={currentUser?.email || ''}
            userPhone={userProfile?.phone || ''}
            isDeveloperAdmin={isDeveloperAdmin}
            myBusinessCount={myBusinesses.length}
            ads={allAds}
            paymentOrders={paymentOrders}
            defaultRegion={selectedRegion}
            onChangePlan={handleChangePlan}
            onToggleCargoPartner={handleToggleCargoPartner}
            onCreateAd={handleCreateAd}
            onDeleteAd={handleDeleteAd}
            onCreatePaymentOrder={handleCreatePaymentOrder}
            onUpdatePaymentOrderStatus={handleUpdatePaymentOrderStatus}
            onRequireSignIn={() => void handleSignIn()}
            onOpenRegisterBusiness={() => {
              setSelectedBusiness(null);
              setActiveTab('directory');
              setOpenRegisterModal(true);
            }}
          />
        )}

        {activeTab === 'dev' && (
          <DevMessageSection
            messages={devMessages}
            currentUserId={currentUser?.uid || null}
            currentUserName={currentUser?.displayName || ''}
            currentUserEmail={currentUser?.email || ''}
            isDeveloperAdmin={isDeveloperAdmin}
            onSendMessage={handleSendDevMessage}
            onReplyMessage={handleReplyDevMessage}
            onRequireSignIn={() => void handleSignIn()}
          />
        )}

        {activeTab === 'admin' && isDeveloperAdmin && (
          <AdminConsoleSection
            businesses={allBusinesses}
            reports={businessReports}
            users={adminUsers}
            announcements={adminAnnouncements.length > 0 ? adminAnnouncements : publicAnnouncements}
            preRegistrations={preRegistrations}
            onApproveBusiness={handleApproveBusiness}
            onInspectBusinessLicense={handleInspectBusinessLicense}
            onUpdateReportStatus={handleUpdateReportStatus}
            onToggleBlockUser={handleToggleBlockUser}
            onCreateAnnouncement={handleCreateAnnouncement}
            onToggleAnnouncementStatus={handleToggleAnnouncementStatus}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            onUpdatePreRegistrationStatus={handleUpdatePreRegistrationStatus}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-6 sm:mt-10 pb-20 md:pb-0">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col sm:flex-row items-center justify-between gap-2.5 text-xs text-slate-600">
          <div className="text-center sm:text-left space-y-1">
            <div className="font-semibold text-slate-800">
              공단브릿지 · 시화유통상가·시화 스틸랜드 및 전국 유통상가 현장 네트워크
            </div>
            <div className="text-[11px] sm:text-xs text-slate-600">
              <strong className="text-slate-900">업체정보:</strong> 아이큐테크 · 경기도 시흥시 마유로 ·{' '}
              <a
                href="mailto:iqtech@daum.net"
                className="text-blue-700 hover:underline underline-offset-2 font-mono-num"
              >
                iqtech@daum.net
              </a>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setLegalModalTab('terms');
                setLegalModalOpen(true);
              }}
              className="py-1.5 hover:text-slate-950 font-semibold text-slate-800"
            >
              이용약관
            </button>
            <button
              type="button"
              onClick={() => {
                setLegalModalTab('privacy');
                setLegalModalOpen(true);
              }}
              className="py-1.5 hover:text-slate-950 font-semibold text-slate-800"
            >
              개인정보처리방침
            </button>
            <button
              type="button"
              onClick={() => {
                setLegalModalTab('nda');
                setLegalModalOpen(true);
              }}
              className="py-1.5 hover:text-slate-950 font-semibold text-blue-700"
            >
              비밀유지·도면 보호 정책
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('subscription');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="py-1.5 hover:text-slate-950 font-semibold text-amber-800"
            >
              창립 파트너 안내
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('dev');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="py-1.5 hover:text-slate-950 font-semibold text-slate-800"
            >
              개발자 문의
            </button>
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {/* Real-time Incoming Message Notification Popup */}
      {incomingAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 right-4 z-50 w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-blue-200 bg-white p-3.5 shadow-2xl ring-1 ring-slate-900/5"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
              <Bell className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-bold text-slate-950">
                  새 쪽지 · {incomingAlert.senderName}
                </span>
                <button
                  type="button"
                  onClick={() => setIncomingAlert(null)}
                  className="rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="알림 닫기"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-slate-600 break-words">
                {incomingAlert.body}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const targetThread = directThreads.find(
                      (t) => t.id === incomingAlert.threadId
                    );
                    setActiveThreadId(incomingAlert.threadId);
                    setMessengerOpen(true);
                    setIncomingAlert(null);
                    if (targetThread) {
                      void handleMarkThreadRead(targetThread);
                    }
                  }}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700"
                >
                  바로 답장하기
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingAlert(null)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Buddy Feedback Toast */}
      {buddyToast && !incomingAlert && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-5 right-4 z-50 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-lg"
        >
          {buddyToast}
        </div>
      )}

      <MessengerDrawer
        isOpen={messengerOpen}
        onClose={() => setMessengerOpen(false)}
        currentUser={currentUser}
        userProfile={userProfile}
        onRequireAuth={() => void handleSignIn()}
        threads={directThreads}
        messages={directMessages}
        activeThreadId={activeThreadId}
        onSelectThread={setActiveThreadId}
        onSendMessage={handleSendDirectMessage}
        onDeleteMessage={handleDeleteDirectMessage}
        onMarkThreadRead={handleMarkThreadRead}
        unreadByThread={unreadByThread}
        totalUnreadCount={totalUnreadCount}
        buddies={buddies}
        buddyProfiles={buddyProfiles}
        onAddBuddy={handleAddBuddy}
        onUpdateBuddy={handleUpdateBuddy}
        onRemoveBuddy={handleRemoveBuddy}
        onStartBuddyChat={handleStartBuddyChat}
        soundEnabled={soundEnabled}
        soundVolume={soundVolume}
        onToggleSound={handleToggleSound}
        onChangeSoundVolume={handleChangeSoundVolume}
        onTestSound={handleTestSound}
      />

      <NotificationDrawer
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        notifications={siteNotifications}
        currentUserId={currentUser?.uid || null}
        onRequireSignIn={() => void handleSignIn()}
        onMarkRead={handleMarkNotificationRead}
        onMarkAllRead={handleMarkAllNotificationsRead}
        onNavigateTab={(targetTab) => {
          setSelectedBusiness(null);
          setActiveTab(targetTab);
        }}
      />

      <LegalPoliciesModal
        isOpen={legalModalOpen}
        initialTab={legalModalTab}
        onClose={() => setLegalModalOpen(false)}
      />

      {/* Mobile Fixed Bottom Thumb Navigation Bar (5 Primary Tabs, Min 13px Label & High Contrast) */}
      <nav
        aria-label="모바일 하단 메뉴"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 h-[68px]">
          {(
            [
              ['directory', '사업장', Building2],
              ['field', '용달·이사', Truck],
              ['scrap', '고철시세', TrendingUp],
              ['jobs', '구인구직', UserCheck],
              ['myhub', '내 사업장', Briefcase],
            ] as const
          ).map(([tabKey, label, Icon]) => {
            const active =
              activeTab === tabKey ||
              (tabKey === 'directory' && activeTab === 'drawing');
            return (
              <button
                key={tabKey}
                type="button"
                onClick={() => {
                  if (tabKey === 'directory') setSelectedBusiness(null);
                  setActiveTab(tabKey);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors ${
                  active ? 'text-blue-700 font-bold' : 'text-slate-600 font-semibold'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 2} />
                <span className="text-[13px] leading-none whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
