import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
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
  writeBatch,
} from 'firebase/firestore';
import {
  Home,
  GraduationCap,
  CalendarCheck2,
  Users,
  MessageSquareText,
  LogOut,
  Loader2,
  CheckCircle2,
  AlertCircle,
  KeyRound,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  isQuotaExceededError,
  OperationType,
  testConnection,
} from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInScreen } from './components/SignInScreen';
import { VerifyEmailScreen } from './components/VerifyEmailScreen';
import { PendingApprovalScreen } from './components/PendingApprovalScreen';
import { HomeView } from './components/HomeView';
import { StudentsPage } from './components/StudentsPage';
import { AttendanceView } from './components/AttendanceView';
import { VisitationView } from './components/VisitationView';
import { ChatView } from './components/ChatView';
import { RosterView } from './components/RosterView';
import { DashboardView } from './components/DashboardView';
import { BackButton } from './components/BackButton';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';
import { SetPasswordModal } from './components/SetPasswordModal';
import {
  formatArabicShortDate,
  getLatestFriday,
  toDateKey,
} from './utils/dates';
import { buildEqualVisitationPlan } from './utils/visitation';
import {
  ADMIN_EMAIL,
  LIMITS,
  getEffectiveVisitationStatus,
  type AppTab,
  type ApprovedEmail,
  type AttendanceRecord,
  type ChatMessage,
  type JoinRequest,
  type LiturgyStatus,
  type MeetingStatus,
  type Member,
  type MessageTopic,
  type Servant,
  type ServantRoleTitle,
  type Student,
  type VisitationAssignment,
  type VisitationStatus,
} from './types';

function makeClientId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function mapAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'البريد الإلكتروني أو كلمة المرور غير صحيحة. لو كنت دخلت قبل كده بحساب Google ومحددتَش كلمة مرور لحسابك، ادخل بزر Google بالأسفل واضغط «تعيين كلمة مرور» لتفعيل الدخول بالإيميل والباسورد.';
    case 'auth/email-already-in-use':
      return 'هذا البريد الإلكتروني مسجل بالفعل — لو سجّلت بحساب Google، ادخل بزر Google بالأسفل ثم فعّل كلمة المرور لحسابك.';
    case 'auth/credential-already-in-use':
    case 'auth/provider-already-linked':
      return 'كلمة المرور مفعّلة بالفعل لهذا الحساب.';
    case 'auth/weak-password':
      return 'كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل.';
    case 'auth/password-does-not-meet-requirements':
      return 'سياسة الأمان في Firebase تطلب كلمة مرور أقوى (جرّب إضافة حروف كبيرة وصغيرة وأرقام).';
    case 'auth/invalid-email':
      return 'صيغة البريد الإلكتروني غير صحيحة.';
    case 'auth/operation-not-allowed':
      return 'تسجيل الدخول بالإيميل والباسورد غير مفعّل بعد في إعدادات Firebase Authentication — يمكنك تفعيله من لوحة Firebase أو استخدام زر الدخول السريع بحساب Google بالأسفل.';
    case 'auth/popup-blocked':
      return 'المتصفح منع نافذة التأكيد — اسمح بالنوافذ المنبثقة وحاول مرة أخرى.';
    case 'auth/requires-recent-login':
      return 'سجّل خروج ثم ادخل مرة أخرى بحساب Google ثم أعد تعيين كلمة المرور.';
    case 'auth/network-request-failed':
      return 'تعذر الاتصال بالإنترنت — تأكد من الشبكة وحاول مرة أخرى.';
    case 'auth/too-many-requests':
      return 'تمت المحاولة عدة مرات — انتظر قليلاً وحاول مرة أخرى.';
    default:
      return code
        ? `تعذر تنفيذ العملية حالياً (${code}).`
        : 'تعذر تنفيذ العملية حالياً. حاول مرة أخرى.';
  }
}

interface ToastState {
  message: string;
  tone: 'ok' | 'error';
}

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerifiedFlag, setEmailVerifiedFlag] = useState(false);
  const [hasPasswordProvider, setHasPasswordProvider] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [accessStatus, setAccessStatus] = useState<'checking' | 'approved' | 'pending'>('checking');
  const [myJoinRequest, setMyJoinRequest] = useState<JoinRequest | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [tabHistory, setTabHistory] = useState<AppTab[]>([]);
  const [dataError, setDataError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);

  const navigateTo = useCallback((nextTab: AppTab) => {
    setActiveTab((current) => {
      if (current !== nextTab) {
        setTabHistory((prev) => [...prev.slice(-15), current]);
      }
      return nextTab;
    });
  }, []);

  const goBack = useCallback(() => {
    setTabHistory((prev) => {
      if (prev.length === 0) {
        setActiveTab('home');
        return [];
      }
      const next = prev[prev.length - 1];
      setActiveTab(next);
      return prev.slice(0, -1);
    });
  }, []);

  // Domain state
  const [students, setStudents] = useState<Student[]>([]);
  const [servants, setServants] = useState<Servant[]>([]);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [latestFridayAttendance, setLatestFridayAttendance] = useState<AttendanceRecord[]>([]);
  const [assignments, setAssignments] = useState<VisitationAssignment[]>([]);
  const [latestWeekAssignments, setLatestWeekAssignments] = useState<VisitationAssignment[]>([]);
  const [groupMessages, setGroupMessages] = useState<ChatMessage[]>([]);
  const [sentPrivateMessages, setSentPrivateMessages] = useState<ChatMessage[]>([]);
  const [receivedPrivateMessages, setReceivedPrivateMessages] = useState<ChatMessage[]>([]);

  // Access control lists (visible to approved servants)
  const [members, setMembers] = useState<Member[]>([]);
  const [approvedEmails, setApprovedEmails] = useState<ApprovedEmail[]>([]);
  const [joinRequests, setJoinRequests] = useState<JoinRequest[]>([]);

  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const latestFridayKey = useMemo(() => toDateKey(getLatestFriday()), []);
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedDateKey, setSelectedDateKey] = useState(latestFridayKey);
  const [selectedWeekKey, setSelectedWeekKey] = useState(latestFridayKey);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: 'ok' | 'error' = 'ok') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const isAdmin = useMemo(() => {
    return Boolean(emailVerifiedFlag && user?.email?.toLowerCase() === ADMIN_EMAIL);
  }, [emailVerifiedFlag, user]);

  const currentServantName = useMemo(() => {
    if (!user) return 'خادم';
    const linked = servants.find((s) => s.linkedUid === user.uid);
    return (linked?.name || user.displayName || user.email?.split('@')[0] || 'خادم').slice(
      0,
      LIMITS.NAME,
    );
  }, [servants, user]);

  useEffect(() => {
    void testConnection();
  }, []);

  const clearSessionState = useCallback(() => {
    setStudents([]);
    setServants([]);
    setAttendanceRecords([]);
    setLatestFridayAttendance([]);
    setAssignments([]);
    setLatestWeekAssignments([]);
    setGroupMessages([]);
    setSentPrivateMessages([]);
    setReceivedPrivateMessages([]);
    setMembers([]);
    setApprovedEmails([]);
    setJoinRequests([]);
    setMyJoinRequest(null);
    setPasswordModalOpen(false);
    setHasPasswordProvider(false);
    setDataError('');
    setSelectedYear(currentYear);
    setTabHistory([]);
    setActiveTab('home');
  }, [currentYear]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setEmailVerifiedFlag(Boolean(nextUser?.emailVerified));
      setHasPasswordProvider(
        Boolean(nextUser?.providerData?.some((p) => p.providerId === 'password')),
      );
      if (!nextUser) {
        clearSessionState();
      }
      setAuthReady(true);
    });
    return unsub;
  }, [clearSessionState]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        clearSessionState();
        void signOut(auth);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [clearSessionState]);

  // Check membership for signed-in users (admin stays email-verified; regular servants use admin approval)
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAccessStatus('checking');
      setMyJoinRequest(null);
      return;
    }

    const lowerEmail = (user.email || '').trim().toLowerCase();
    // Keep admin account strictly protected by email verification
    if (lowerEmail === ADMIN_EMAIL && !emailVerifiedFlag) {
      setAccessStatus('checking');
      setMyJoinRequest(null);
      return;
    }

    let cancelled = false;

    async function verifyAccess() {
      if (!user) return;
      setAccessStatus('checking');
      const uid = user.uid;
      const email = (user.email || '').trim().toLowerCase();
      const displayName = (user.displayName || email.split('@')[0] || 'خادم').slice(
        0,
        LIMITS.NAME,
      );

      try {
        // 1. Existing approved member (works immediately after admin approval, no email verification needed)
        const memberRef = doc(db, 'members', uid);
        const memberSnap = await getDoc(memberRef);

        if (memberSnap.exists()) {
          const servantRef = doc(db, 'servants', uid);
          const servantSnap = await getDoc(servantRef);
          if (!servantSnap.exists()) {
            await setDoc(servantRef, {
              name: displayName,
              phone: '',
              roleTitle: email === ADMIN_EMAIL ? 'مسؤول الفصل' : 'خادم',
              linkedUid: uid,
              active: true,
              createdBy: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          if (!cancelled) setAccessStatus('approved');
          return;
        }

        // 2. Bootstrapped admin (verified email only)
        if (email === ADMIN_EMAIL && emailVerifiedFlag) {
          await setDoc(memberRef, {
            uid,
            displayName,
            email,
            role: 'admin',
            createdAt: serverTimestamp(),
          });
          await setDoc(doc(db, 'servants', uid), {
            name: displayName,
            phone: '',
            roleTitle: 'مسؤول الفصل',
            linkedUid: uid,
            active: true,
            createdBy: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (!cancelled) setAccessStatus('approved');
          return;
        }

        // 3. Pre-approved servant email (only for verified accounts to prevent email spoofing)
        if (email && emailVerifiedFlag) {
          const inviteSnap = await getDoc(doc(db, 'approved_emails', email));
          if (inviteSnap.exists()) {
            const inviteData = inviteSnap.data();
            const chosenName = String(inviteData.displayName || displayName).slice(0, LIMITS.NAME);
            await setDoc(memberRef, {
              uid,
              displayName: chosenName,
              email,
              role: 'servant',
              createdAt: serverTimestamp(),
            });
            await setDoc(doc(db, 'servants', uid), {
              name: chosenName,
              phone: '',
              roleTitle: 'خادم',
              linkedUid: uid,
              active: true,
              createdBy: uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            if (!cancelled) setAccessStatus('approved');
            return;
          }
        }

        // 4. Pending join request (waiting for admin approval)
        const reqSnap = await getDoc(doc(db, 'join_requests', uid));
        if (!cancelled) {
          setMyJoinRequest((prev) =>
            reqSnap.exists() ? (reqSnap.data() as JoinRequest) : prev,
          );
          setAccessStatus('pending');
        }
      } catch (err) {
        if (isQuotaExceededError(err)) {
          showToast('تم تجاوز الحد اليومي لقاعدة البيانات.', 'error');
        }
        handleFirestoreError(err, OperationType.GET, `members/${uid}`);
      }
    }

    void verifyAccess();
    return () => {
      cancelled = true;
    };
  }, [authReady, user, emailVerifiedFlag, showToast]);

  // Live listener while waiting for admin approval so the servant enters automatically once approved
  useEffect(() => {
    if (!user || accessStatus !== 'pending') return;
    const unsubMember = onSnapshot(
      doc(db, 'members', user.uid),
      (snap) => {
        if (snap.exists()) {
          setAccessStatus('approved');
          showToast('تم قبول حسابك — أهلاً بك في فصل سنة خامسة');
        }
      },
      (err) => {
        console.error('Pending member listener error:', err);
      },
    );
    const unsubReq = onSnapshot(
      doc(db, 'join_requests', user.uid),
      (snap) => {
        if (snap.exists()) {
          setMyJoinRequest(snap.data() as JoinRequest);
        }
      },
      (err) => {
        console.error('Pending request listener error:', err);
      },
    );
    return () => {
      unsubMember();
      unsubReq();
    };
  }, [user, accessStatus, showToast]);

  const uid = user?.uid ?? '';
  const approved = accessStatus === 'approved' && Boolean(uid);

  // Live Firestore subscriptions
  useEffect(() => {
    if (!approved) return;
    const unsubs: (() => void)[] = [];

    const reportListenerError = (path: string) => (err: unknown) => {
      console.error(`Listener error on ${path}:`, err);
      setDataError('حدث خطأ في قراءة البيانات من قاعدة البيانات. يرجى إعادة تحميل الصفحة أو التأكد من صلاحية الحساب.');
      if (isQuotaExceededError(err)) {
        showToast('تم تجاوز الحد اليومي لقاعدة البيانات.', 'error');
      }
    };

    unsubs.push(
      onSnapshot(
        query(collection(db, 'students'), limit(200)),
        (snap) => {
          setDataError('');
          setStudents(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) })),
          );
        },
        reportListenerError('students'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'servants'), limit(50)),
        (snap) => {
          setServants(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Servant, 'id'>) })),
          );
        },
        reportListenerError('servants'),
      ),
    );

    // Always keep current Friday attendance & current week visitation fresh for HomeView
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'attendance_records'),
          where('dateKey', '==', latestFridayKey),
          limit(200),
        ),
        (snap) => {
          setLatestFridayAttendance(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })),
          );
        },
        reportListenerError('attendance_records'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'visitation_assignments'),
          where('weekKey', '==', latestFridayKey),
          limit(200),
        ),
        (snap) => {
          setLatestWeekAssignments(
            snap.docs.map((d) => {
              const data = d.data() as VisitationAssignment;
              return { ...data, id: d.id, studentId: data.studentId || d.id };
            }),
          );
        },
        reportListenerError('visitation_assignments'),
      ),
    );

    // Group messages (recipientUid == 'all')
    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'messages'),
          where('recipientUid', '==', 'all'),
          limit(100),
        ),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          }));
          list.sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
          setGroupMessages(list);
        },
        reportListenerError('messages'),
      ),
    );

    // Private messages sent by me
    unsubs.push(
      onSnapshot(
        query(collection(db, 'messages'), where('senderUid', '==', uid), limit(100)),
        (snap) => {
          const list = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<ChatMessage, 'id'>) }))
            .filter((m) => m.recipientUid && m.recipientUid !== 'all');
          setSentPrivateMessages(list);
        },
        reportListenerError('messages'),
      ),
    );

    // Private messages received by me
    unsubs.push(
      onSnapshot(
        query(collection(db, 'messages'), where('recipientUid', '==', uid), limit(100)),
        (snap) => {
          const list = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ChatMessage, 'id'>),
          }));
          setReceivedPrivateMessages(list);
        },
        reportListenerError('messages'),
      ),
    );

    // Servant access lists (all approved servants can manage invites & see roster)
    unsubs.push(
      onSnapshot(
        query(collection(db, 'members'), limit(50)),
        (snap) => setMembers(snap.docs.map((d) => d.data() as Member)),
        reportListenerError('members'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'approved_emails'), limit(50)),
        (snap) =>
          setApprovedEmails(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ApprovedEmail, 'id'>) })),
          ),
        reportListenerError('approved_emails'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'join_requests'), limit(50)),
        (snap) => setJoinRequests(snap.docs.map((d) => d.data() as JoinRequest)),
        reportListenerError('join_requests'),
      ),
    );

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [approved, uid, latestFridayKey, showToast]);

  // Year-scoped harvest subscriptions (each year loads cleanly and completely on its own)
  useEffect(() => {
    if (!approved) return;
    const yearStart = `${selectedYear}-01-01`;
    const yearEnd = `${selectedYear}-12-31`;
    const unsubs: (() => void)[] = [];

    const reportYearError = (path: string) => (err: unknown) => {
      console.error(`Year listener error on ${path}:`, err);
      setDataError('تعذر تحميل بيانات هذه السنة حالياً. يرجى المحاولة مرة أخرى.');
      if (isQuotaExceededError(err)) {
        showToast('تم تجاوز الحد اليومي لقاعدة البيانات.', 'error');
      }
    };

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'attendance_records'),
          where('dateKey', '>=', yearStart),
          where('dateKey', '<=', yearEnd),
          orderBy('dateKey', 'desc'),
          limit(2500),
        ),
        (snap) => {
          setAttendanceRecords(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) })),
          );
        },
        reportYearError('attendance_records'),
      ),
    );

    unsubs.push(
      onSnapshot(
        query(
          collection(db, 'visitation_assignments'),
          where('weekKey', '>=', yearStart),
          where('weekKey', '<=', yearEnd),
          limit(2500),
        ),
        (snap) => {
          setAssignments(
            snap.docs.map((d) => {
              const data = d.data() as VisitationAssignment;
              return {
                ...data,
                id: d.id,
                studentId: data.studentId || d.id,
              };
            }),
          );
        },
        reportYearError('visitation_assignments'),
      ),
    );

    return () => {
      for (const fn of unsubs) fn();
    };
  }, [approved, selectedYear, showToast]);

  const privateMessages = useMemo(() => {
    const map = new Map<string, ChatMessage>();
    for (const m of sentPrivateMessages) map.set(m.id, m);
    for (const m of receivedPrivateMessages) map.set(m.id, m);
    return Array.from(map.values()).sort(
      (a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0),
    );
  }, [sentPrivateMessages, receivedPrivateMessages]);

  const selectedAttendance = useMemo(
    () => attendanceRecords.filter((r) => r.dateKey === selectedDateKey),
    [attendanceRecords, selectedDateKey],
  );

  const latestAttendanceByStudent = useMemo(() => {
    const map: Record<string, AttendanceRecord | undefined> = {};
    for (const r of attendanceRecords) {
      if (!map[r.studentId]) map[r.studentId] = r;
    }
    return map;
  }, [attendanceRecords]);

  // Auth actions
  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      setAuthError(mapAuthError(code));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailSignUp = async (name: string, email: string, password: string) => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = (name.trim() || cleanEmail.split('@')[0] || 'خادم').slice(0, LIMITS.NAME);
      await updateProfile(cred.user, { displayName: cleanName });

      // Automatically submit pending join request (no verification email sent)
      if (cleanEmail !== ADMIN_EMAIL) {
        await setDoc(doc(db, 'join_requests', cred.user.uid), {
          uid: cred.user.uid,
          displayName: cleanName,
          email: cleanEmail,
          phone: '',
          note: '',
          status: 'pending',
          createdAt: serverTimestamp(),
        });
        setMyJoinRequest({
          uid: cred.user.uid,
          displayName: cleanName,
          email: cleanEmail,
          phone: '',
          note: '',
          status: 'pending',
        });
        setAccessStatus('pending');
        showToast('تم إنشاء حسابك بنجاح — انتظر قبولك من قبل الأدمن');
      } else {
        await sendEmailVerification(cred.user);
        showToast('تم إنشاء حساب الأدمن — يرجى تأكيد البريد الإلكتروني لحماية الإدارة');
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      setAuthError(mapAuthError(code));
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('');
      } else {
        setAuthError(mapAuthError(code));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResetPassword = async (email: string): Promise<string | null> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return null;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/invalid-email') return mapAuthError(code);
      if (code === 'auth/too-many-requests') return mapAuthError(code);
      return null;
    }
  };

  const handleSaveAccountPassword = async (newPassword: string): Promise<string | null> => {
    const current = auth.currentUser;
    if (!current || !current.email) {
      return 'لا يوجد حساب مسجّل حالياً.';
    }

    const applyPassword = async () => {
      if (hasPasswordProvider) {
        await updatePassword(current, newPassword);
      } else {
        const cred = EmailAuthProvider.credential(current.email!, newPassword);
        await linkWithCredential(current, cred);
      }
    };

    try {
      await applyPassword();
      await current.reload();
      setHasPasswordProvider(
        Boolean(current.providerData?.some((p) => p.providerId === 'password')),
      );
      showToast('تم تفعيل الدخول بالإيميل وكلمة المرور بنجاح');
      return null;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/requires-recent-login' &&
        current.providerData?.some((p) => p.providerId === 'google.com')
      ) {
        try {
          await reauthenticateWithPopup(current, googleProvider);
          await applyPassword();
          await current.reload();
          setHasPasswordProvider(
            Boolean(current.providerData?.some((p) => p.providerId === 'password')),
          );
          showToast('تم تفعيل الدخول بالإيميل وكلمة المرور بنجاح');
          return null;
        } catch (reauthErr) {
          const reauthCode = (reauthErr as { code?: string })?.code ?? '';
          return mapAuthError(reauthCode);
        }
      }
      return mapAuthError(code);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
  };

  const handleCheckVerified = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setEmailVerifiedFlag(verified);
    return verified;
  };

  const handleSignOut = async () => {
    await signOut(auth);
    clearSessionState();
  };

  const handleSubmitJoinRequest = async (data: {
    displayName: string;
    phone: string;
    note: string;
  }) => {
    if (!user) return;
    const email = (user.email || '').trim().toLowerCase();
    try {
      await setDoc(doc(db, 'join_requests', user.uid), {
        uid: user.uid,
        displayName: data.displayName,
        email,
        phone: data.phone,
        note: data.note,
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setMyJoinRequest({
        uid: user.uid,
        displayName: data.displayName,
        email,
        phone: data.phone,
        note: data.note,
        status: 'pending',
      });
      showToast('تم إرسال طلب الانضمام بنجاح');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `join_requests/${user.uid}`);
    }
  };

  // Attendance actions
  const handleUpsertAttendance = async (
    studentId: string,
    updates: { meetingStatus: MeetingStatus; liturgyStatus: LiturgyStatus; note: string },
  ) => {
    if (!uid) return;
    const recordId = `${selectedDateKey}_${studentId}`;
    const existing = selectedAttendance.find((r) => r.studentId === studentId);
    const ref = doc(db, 'attendance_records', recordId);
    try {
      if (existing) {
        await updateDoc(ref, {
          meetingStatus: updates.meetingStatus,
          liturgyStatus: updates.liturgyStatus,
          note: updates.note.slice(0, LIMITS.ATTENDANCE_NOTE),
          recordedBy: uid,
          recordedByName: currentServantName,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          dateKey: selectedDateKey,
          studentId,
          meetingStatus: updates.meetingStatus,
          liturgyStatus: updates.liturgyStatus,
          note: updates.note.slice(0, LIMITS.ATTENDANCE_NOTE),
          recordedBy: uid,
          recordedByName: currentServantName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      showToast('تعذر حفظ الحضور', 'error');
      handleFirestoreError(err, OperationType.WRITE, `attendance_records/${recordId}`);
    }
  };

  const handleMarkAllPresent = async (studentIds: string[]) => {
    if (!uid || studentIds.length === 0) return;
    try {
      const batch = writeBatch(db);
      for (const stuId of studentIds) {
        const recordId = `${selectedDateKey}_${stuId}`;
        batch.set(doc(db, 'attendance_records', recordId), {
          dateKey: selectedDateKey,
          studentId: stuId,
          meetingStatus: 'present',
          liturgyStatus: 'attended',
          note: '',
          recordedBy: uid,
          recordedByName: currentServantName,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      showToast(`تم تسجيل ${studentIds.length} مخدوم حاضرين`);
    } catch (err) {
      showToast('تعذر التسجيل الجماعي', 'error');
      handleFirestoreError(err, OperationType.WRITE, 'attendance_records');
    }
  };

  // Weekly Visitation actions (Manual Multi-Select + Auto Equal Split + 4-state status with exact timestamp)
  const buildWeekLabel = (weekKey: string, weekNumber: number) =>
    `الأسبوع ${weekNumber} - ${formatArabicShortDate(weekKey)}`.slice(0, LIMITS.CYCLE_LABEL);

  const handleAssignSelected = async (
    weekKey: string,
    weekNumber: number,
    selectedStudents: Student[],
    servant: Servant,
  ) => {
    if (!uid || selectedStudents.length === 0) return;
    const cycleLabel = buildWeekLabel(weekKey, weekNumber);
    try {
      const batch = writeBatch(db);
      for (const stu of selectedStudents) {
        const expectedDocId = `${weekKey}_${stu.id}`;
        const existing = assignments.find(
          (a) =>
            a.id === expectedDocId ||
            ((a.weekKey || latestFridayKey) === weekKey && a.studentId === stu.id),
        );
        const docId = existing?.id || expectedDocId;
        const ref = doc(db, 'visitation_assignments', docId);
        if (existing) {
          batch.update(ref, {
            weekKey,
            weekNumber,
            studentName: stu.name,
            servantId: servant.id,
            servantName: servant.name,
            servantUid: servant.linkedUid || '',
            cycleLabel,
            visited: existing.visited,
            status: getEffectiveVisitationStatus(existing),
            method: existing.method,
            note: existing.note,
            visitedBy: existing.visitedBy,
            visitedByName: existing.visitedByName,
            visitedAt: existing.visitedAt,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            weekKey,
            weekNumber,
            studentId: stu.id,
            studentName: stu.name,
            servantId: servant.id,
            servantName: servant.name,
            servantUid: servant.linkedUid || '',
            cycleLabel,
            visited: false,
            status: 'pending',
            method: '',
            note: '',
            visitedBy: '',
            visitedByName: '',
            visitedAt: '',
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      showToast(`تم تعيين ${selectedStudents.length} مخدوم للخادم ${servant.name} في الأسبوع ${weekNumber}`);
    } catch (err) {
      showToast('تعذر حفظ توزيع الافتقاد', 'error');
      handleFirestoreError(err, OperationType.WRITE, 'visitation_assignments');
    }
  };

  const handleApplyEqualSplit = async (
    weekKey: string,
    weekNumber: number,
    plan: ReturnType<typeof buildEqualVisitationPlan>,
  ) => {
    if (!uid || plan.length === 0) return;
    const cycleLabel = buildWeekLabel(weekKey, weekNumber);
    try {
      const batch = writeBatch(db);
      for (const item of plan) {
        const expectedDocId = `${weekKey}_${item.studentId}`;
        const existing = assignments.find(
          (a) =>
            a.id === expectedDocId ||
            ((a.weekKey || latestFridayKey) === weekKey && a.studentId === item.studentId),
        );
        const docId = existing?.id || expectedDocId;
        const ref = doc(db, 'visitation_assignments', docId);
        if (existing) {
          batch.update(ref, {
            weekKey,
            weekNumber,
            studentName: item.studentName,
            servantId: item.servantId,
            servantName: item.servantName,
            servantUid: item.servantUid,
            cycleLabel,
            visited: false,
            status: 'pending',
            method: '',
            note: '',
            visitedBy: '',
            visitedByName: '',
            visitedAt: '',
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(ref, {
            weekKey,
            weekNumber,
            studentId: item.studentId,
            studentName: item.studentName,
            servantId: item.servantId,
            servantName: item.servantName,
            servantUid: item.servantUid,
            cycleLabel,
            visited: false,
            status: 'pending',
            method: '',
            note: '',
            visitedBy: '',
            visitedByName: '',
            visitedAt: '',
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      showToast(`تم تقسيم افتقاد الأسبوع ${weekNumber} بالتساوي على الخدام`);
    } catch (err) {
      showToast('تعذر تقسيم الافتقاد', 'error');
      handleFirestoreError(err, OperationType.WRITE, 'visitation_assignments');
    }
  };

  const handleUpdateVisitationStatus = async (
    weekKey: string,
    weekNumber: number,
    student: Student,
    existing: VisitationAssignment | undefined,
    status: VisitationStatus,
    note: string,
  ) => {
    if (!uid) return;
    const isDone = status === 'done';
    const docId = existing?.id || `${weekKey}_${student.id}`;
    const ref = doc(db, 'visitation_assignments', docId);
    const cycleLabel = buildWeekLabel(weekKey, weekNumber);

    // Preserve original visit timestamp when only editing a note without changing status
    const prevStatus = existing ? getEffectiveVisitationStatus(existing) : 'pending';
    const isSameRecordedStatus =
      Boolean(existing) && prevStatus === status && status !== 'pending' && Boolean(existing?.visitedAt);
    const visitedAtValue =
      status === 'pending'
        ? ''
        : isSameRecordedStatus
          ? existing!.visitedAt
          : new Date().toISOString();
    const visitedByValue =
      status === 'pending'
        ? ''
        : isSameRecordedStatus
          ? existing!.visitedBy
          : uid;
    const visitedByNameValue =
      status === 'pending'
        ? ''
        : isSameRecordedStatus
          ? existing!.visitedByName
          : currentServantName;

    try {
      if (existing) {
        await updateDoc(ref, {
          visited: isDone,
          status,
          method: isDone ? existing.method || 'call' : '',
          note: note.slice(0, LIMITS.NOTES),
          visitedBy: visitedByValue,
          visitedByName: visitedByNameValue,
          visitedAt: visitedAtValue,
          updatedAt: serverTimestamp(),
        });
      } else {
        const fallbackServant =
          servants.find((s) => s.linkedUid === uid) || servants.find((s) => s.active);
        if (!fallbackServant) {
          showToast('أضف خادماً أولاً لتسجيل الافتقاد', 'error');
          return;
        }
        await setDoc(ref, {
          weekKey,
          weekNumber,
          studentId: student.id,
          studentName: student.name,
          servantId: fallbackServant.id,
          servantName: fallbackServant.name,
          servantUid: fallbackServant.linkedUid || '',
          cycleLabel,
          visited: isDone,
          status,
          method: isDone ? 'call' : '',
          note: note.slice(0, LIMITS.NOTES),
          visitedBy: visitedByValue,
          visitedByName: visitedByNameValue,
          visitedAt: visitedAtValue,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      showToast('تعذر تحديث حالة الافتقاد', 'error');
      handleFirestoreError(err, OperationType.WRITE, `visitation_assignments/${docId}`);
    }
  };

  // Messaging (group & private)
  const handleSendMessage = async (
    text: string,
    topic: MessageTopic,
    recipient: { uid: string; name: string },
  ) => {
    if (!uid) return;
    try {
      await addDoc(collection(db, 'messages'), {
        senderUid: uid,
        senderName: currentServantName,
        recipientUid: recipient.uid,
        recipientName: recipient.name.slice(0, LIMITS.NAME),
        text: text.slice(0, LIMITS.MESSAGE_TEXT),
        topic,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'messages');
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    try {
      await deleteDoc(doc(db, 'messages', messageId));
      showToast('تم حذف الرسالة');
    } catch (err) {
      showToast('تعذر حذف الرسالة', 'error');
      handleFirestoreError(err, OperationType.DELETE, `messages/${messageId}`);
    }
  };

  // Students CRUD (equal permissions for all approved servants)
  const handleSaveStudent = async (
    data: { name: string; parentPhone: string; address: string; notes: string },
    editId?: string,
  ) => {
    if (!uid) return;
    try {
      if (editId) {
        await updateDoc(doc(db, 'students', editId), {
          name: data.name,
          parentPhone: data.parentPhone,
          address: data.address,
          notes: data.notes,
          updatedAt: serverTimestamp(),
        });
        const matching = assignments.filter(
          (a) => a.studentId === editId && a.studentName !== data.name,
        );
        if (matching.length > 0) {
          const batch = writeBatch(db);
          for (const oldAssign of matching) {
            const docId = oldAssign.id || oldAssign.studentId;
            batch.update(doc(db, 'visitation_assignments', docId), {
              studentName: data.name,
              servantId: oldAssign.servantId,
              servantName: oldAssign.servantName,
              servantUid: oldAssign.servantUid,
              cycleLabel: oldAssign.cycleLabel,
              visited: oldAssign.visited,
              status: getEffectiveVisitationStatus(oldAssign),
              method: oldAssign.method,
              note: oldAssign.note,
              visitedBy: oldAssign.visitedBy,
              visitedByName: oldAssign.visitedByName,
              visitedAt: oldAssign.visitedAt,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
        showToast('تم تعديل بيانات المخدوم');
      } else {
        const newId = makeClientId('stu');
        await setDoc(doc(db, 'students', newId), {
          name: data.name,
          parentPhone: data.parentPhone,
          address: data.address,
          notes: data.notes,
          active: true,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('تم إضافة المخدوم بنجاح');
      }
    } catch (err) {
      showToast('تعذر حفظ بيانات المخدوم', 'error');
      handleFirestoreError(err, OperationType.WRITE, editId ? `students/${editId}` : 'students');
    }
  };

  const handleDeleteStudent = async (studentId: string) => {
    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'students', studentId));
      const related = assignments.filter((a) => a.studentId === studentId);
      for (const a of related) {
        batch.delete(doc(db, 'visitation_assignments', a.id || a.studentId));
      }
      await batch.commit();
      showToast('تم حذف المخدوم');
    } catch (err) {
      showToast('تعذر حذف المخدوم', 'error');
      handleFirestoreError(err, OperationType.DELETE, `students/${studentId}`);
    }
  };

  // Servants CRUD (equal permissions for all approved servants)
  const handleSaveServant = async (
    data: { name: string; phone: string; roleTitle: ServantRoleTitle },
    editId?: string,
  ) => {
    if (!uid) return;
    try {
      if (editId) {
        await updateDoc(doc(db, 'servants', editId), {
          name: data.name,
          phone: data.phone,
          roleTitle: data.roleTitle,
          updatedAt: serverTimestamp(),
        });
        showToast('تم تعديل بيانات الخادم');
      } else {
        const newId = makeClientId('srv');
        await setDoc(doc(db, 'servants', newId), {
          name: data.name,
          phone: data.phone,
          roleTitle: data.roleTitle,
          linkedUid: '',
          active: true,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('تم إضافة الخادم بنجاح');
      }
    } catch (err) {
      showToast('تعذر حفظ بيانات الخادم', 'error');
      handleFirestoreError(err, OperationType.WRITE, editId ? `servants/${editId}` : 'servants');
    }
  };

  const handleDeleteServant = async (servantId: string) => {
    try {
      await deleteDoc(doc(db, 'servants', servantId));
      showToast('تم حذف الخادم');
    } catch (err) {
      showToast('تعذر حذف الخادم', 'error');
      handleFirestoreError(err, OperationType.DELETE, `servants/${servantId}`);
    }
  };

  const handleApproveEmail = async (email: string, displayName: string) => {
    if (!uid) return;
    const key = email.trim().toLowerCase();
    try {
      await setDoc(doc(db, 'approved_emails', key), {
        email: key,
        displayName: displayName.slice(0, LIMITS.NAME),
        addedBy: uid,
        createdAt: serverTimestamp(),
      });
      showToast(`تم السماح لـ ${displayName} بالدخول`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `approved_emails/${key}`);
    }
  };

  const handleRemoveApprovedEmail = async (emailKey: string) => {
    try {
      await deleteDoc(doc(db, 'approved_emails', emailKey));
      showToast('تمت إزالة البريد');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `approved_emails/${emailKey}`);
    }
  };

  const handleJoinRequestDecision = async (req: JoinRequest, approve: boolean) => {
    if (!uid || !isAdmin) return;
    try {
      if (approve) {
        const batch = writeBatch(db);
        batch.update(doc(db, 'join_requests', req.uid), { status: 'approved' });
        batch.set(doc(db, 'members', req.uid), {
          uid: req.uid,
          displayName: req.displayName,
          email: req.email,
          role: 'servant',
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'servants', req.uid), {
          name: req.displayName,
          phone: req.phone || '',
          roleTitle: 'خادم',
          linkedUid: req.uid,
          active: true,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        showToast(`تم قبول ${req.displayName} كخادم`);
      } else {
        await updateDoc(doc(db, 'join_requests', req.uid), { status: 'rejected' });
        showToast('تم رفض الطلب');
      }
    } catch (err) {
      showToast('تعذر تنفيذ الإجراء', 'error');
      handleFirestoreError(err, OperationType.WRITE, `join_requests/${req.uid}`);
    }
  };

  // Loading auth
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0e171f] text-[#f0f5f9] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#84c1e4] animate-spin" />
        <p className="text-sm text-[#9cb0be]">جاري تحميل فصل سنة خامسة...</p>
      </div>
    );
  }

  // Signed-out: Email & Password login page (+ optional Google login)
  if (!user) {
    return (
      <SignInScreen
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onGoogleSignIn={handleGoogleSignIn}
        onResetPassword={handleResetPassword}
        loading={authLoading}
        error={authError}
      />
    );
  }

  // Require email verification only for the admin account (prevents admin email spoofing)
  if (user.email?.toLowerCase() === ADMIN_EMAIL && !emailVerifiedFlag) {
    return (
      <VerifyEmailScreen
        email={user.email || ''}
        onResend={handleResendVerification}
        onCheckVerified={handleCheckVerified}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  if (accessStatus === 'checking') {
    return (
      <div className="min-h-screen bg-[#0e171f] text-[#f0f5f9] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 text-[#84c1e4] animate-spin" />
        <p className="text-sm text-[#9cb0be]">جاري التحقق من الحساب...</p>
      </div>
    );
  }

  if (accessStatus === 'pending') {
    return (
      <PendingApprovalScreen
        userEmail={user.email || ''}
        defaultName={user.displayName || ''}
        existingRequest={myJoinRequest}
        onSubmitRequest={handleSubmitJoinRequest}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const desktopNav: { id: AppTab; label: string }[] = [
    { id: 'home', label: 'الرئيسية' },
    { id: 'students', label: 'المخدومون' },
    { id: 'attendance', label: 'الجمعات' },
    { id: 'visitation', label: 'الافتقاد' },
    { id: 'stats', label: 'الإحصائيات' },
    { id: 'chat', label: 'الرسائل' },
    { id: 'servants', label: 'الخدام' },
  ];

  const mobileNav: { id: AppTab; label: string; Icon: typeof Home }[] = [
    { id: 'home', label: 'الرئيسية', Icon: Home },
    { id: 'students', label: 'المخدومون', Icon: GraduationCap },
    { id: 'attendance', label: 'الجمعات', Icon: CalendarCheck2 },
    { id: 'visitation', label: 'الافتقاد', Icon: Users },
    { id: 'chat', label: 'الرسائل', Icon: MessageSquareText },
  ];

  const pendingJoinCount = joinRequests.filter((r) => r.status === 'pending').length;

  return (
    <div className="min-h-screen bg-[#0e171f] text-[#f0f5f9] flex flex-col overflow-x-clip">
      {/* Mobile Sticky Top Header with Install Button */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3.5 h-14 bg-[#0e171f]/95 border-b border-[#273846] backdrop-blur-md">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="font-display text-sm font-bold text-[#84c1e4] truncate cursor-pointer min-w-0"
        >
          فصل سنة خامسة
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => void handleSignOut()}
            aria-label="تسجيل الخروج"
            className="min-h-[36px] min-w-[36px] rounded-xl bg-[#1c2a35] hover:bg-[#233442] text-[#9cb0be] hover:text-[#f0f5f9] flex items-center justify-center cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Desktop Top Bar */}
      <header className="hidden md:flex items-center justify-between gap-4 px-6 lg:px-10 h-16 bg-[#0e171f]/95 border-b border-[#273846] sticky top-0 z-30 backdrop-blur-md">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="font-display text-lg font-bold text-[#84c1e4] whitespace-nowrap shrink-0 cursor-pointer"
        >
          فصل سنة خامسة
        </button>

        <nav className="flex items-center gap-4 lg:gap-5" aria-label="التنقل الرئيسي">
          {desktopNav.map(({ id, label }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`text-sm font-semibold whitespace-nowrap shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#84c1e4] border-[#84c1e4]'
                    : 'text-[#9cb0be] border-transparent hover:text-[#f0f5f9]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 rounded-xl bg-[#1c2a35] hover:bg-[#233442] text-xs font-semibold text-[#f0f5f9] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>
      </header>

      <main className="flex-1 pb-20 md:pb-10">
        {dataError && (
          <div
            role="alert"
            className="max-w-5xl mx-auto px-4 sm:px-6 pt-4"
          >
            <div className="bg-[#1c2a35] border border-[#f87171]/60 text-[#f87171] rounded-2xl px-4 py-3 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{dataError}</span>
            </div>
          </div>
        )}

        {!hasPasswordProvider && user.email && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4">
            <div className="bg-[#1c2a35] border border-[#eab85b]/50 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#4c3718] text-[#eab85b] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-[#f0f5f9]">
                    فعّل الدخول بالإيميل وكلمة المرور
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#9cb0be] leading-relaxed">
                    حسابك مربوط بـ Google فقط حالياً — عيّن كلمة مرور الآن لتدخل بها مباشرة في أي وقت.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="min-h-[40px] px-4 rounded-xl bg-[#eab85b] hover:bg-[#f2c873] text-[#0e171f] text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                تعيين كلمة مرور
              </button>
            </div>
          </div>
        )}

        {activeTab !== 'home' && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 flex items-center justify-between">
            <BackButton onClick={goBack} label="رجوع للصفحة السابقة" />
          </div>
        )}

        {activeTab === 'home' && (
          <HomeView
            students={students}
            servants={servants}
            latestFridayKey={latestFridayKey}
            latestAttendance={latestFridayAttendance}
            assignments={latestWeekAssignments}
            totalMessagesCount={groupMessages.length + privateMessages.length}
            pendingJoinCount={isAdmin ? pendingJoinCount : 0}
            onNavigate={navigateTo}
            onSignOut={() => void handleSignOut()}
          />
        )}

        {activeTab === 'students' && (
          <StudentsPage
            students={students}
            attendanceRecords={attendanceRecords}
            assignments={latestWeekAssignments}
            onSaveStudent={handleSaveStudent}
            onDeleteStudent={handleDeleteStudent}
          />
        )}

        {activeTab === 'attendance' && (
          <AttendanceView
            students={students}
            selectedYear={selectedYear}
            onSelectYear={setSelectedYear}
            selectedDateKey={selectedDateKey}
            onSelectDateKey={setSelectedDateKey}
            recordsForDate={selectedAttendance}
            allRecords={attendanceRecords}
            onUpsertAttendance={handleUpsertAttendance}
            onMarkAllPresent={handleMarkAllPresent}
            onGoToStudents={() => navigateTo('students')}
          />
        )}

        {activeTab === 'visitation' && (
          <VisitationView
            students={students}
            servants={servants}
            assignments={assignments}
            latestAttendanceByStudent={latestAttendanceByStudent}
            selectedYear={selectedYear}
            onSelectYear={setSelectedYear}
            selectedWeekKey={selectedWeekKey}
            onSelectWeekKey={setSelectedWeekKey}
            currentUserUid={uid}
            onAssignSelected={handleAssignSelected}
            onApplyEqualSplit={handleApplyEqualSplit}
            onUpdateStatus={handleUpdateVisitationStatus}
            onGoToStudents={() => navigateTo('students')}
            onGoToServants={() => navigateTo('servants')}
          />
        )}

        {activeTab === 'stats' && (
          <DashboardView
            students={students}
            servants={servants}
            attendanceRecords={attendanceRecords}
            assignments={assignments}
            selectedYear={selectedYear}
            onSelectYear={setSelectedYear}
          />
        )}

        {activeTab === 'chat' && (
          <ChatView
            groupMessages={groupMessages}
            privateMessages={privateMessages}
            servants={servants}
            currentUserUid={uid}
            isAdmin={isAdmin}
            onSendMessage={handleSendMessage}
            onDeleteMessage={handleDeleteMessage}
          />
        )}

        {activeTab === 'servants' && (
          <RosterView
            servants={servants}
            assignments={latestWeekAssignments}
            members={members}
            approvedEmails={approvedEmails}
            joinRequests={joinRequests}
            isAdmin={isAdmin}
            onSaveServant={handleSaveServant}
            onDeleteServant={handleDeleteServant}
            onApproveEmail={handleApproveEmail}
            onRemoveApprovedEmail={handleRemoveApprovedEmail}
            onHandleJoinRequest={handleJoinRequestDecision}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="التنقل السفلي"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0e171f]/95 backdrop-blur-md border-t border-[#273846] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {mobileNav.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                  active ? 'text-[#84c1e4]' : 'text-[#738998]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <OfflineBanner />

      <SetPasswordModal
        open={passwordModalOpen}
        userEmail={user.email || ''}
        hasExistingPassword={hasPasswordProvider}
        onClose={() => setPasswordModalOpen(false)}
        onSave={handleSaveAccountPassword}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-16 md:top-20 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] px-4 py-2.5 rounded-2xl border shadow-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 text-center leading-snug ${
            toast.tone === 'ok'
              ? 'bg-[#1c2a35] border-[#34d399]/50 text-[#f0f5f9]'
              : 'bg-[#1c2a35] border-[#f87171]/60 text-[#f87171]'
          }`}
        >
          {toast.tone === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-[#f87171] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
