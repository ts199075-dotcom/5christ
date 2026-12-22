import type { Timestamp } from 'firebase/firestore';

export const ADMIN_EMAIL = 'ts199075@gmail.com';

export const LIMITS = {
  NAME: 100,
  EMAIL: 160,
  PHONE: 30,
  ADDRESS: 200,
  NOTES: 300,
  ATTENDANCE_NOTE: 200,
  FRIDAY_NOTE: 240,
  CYCLE_LABEL: 60,
  MESSAGE_TEXT: 1000,
  JOIN_NOTE: 200,
} as const;

export type AppTab =
  | 'home'
  | 'students'
  | 'attendance'
  | 'visitation'
  | 'chat'
  | 'servants'
  | 'stats';

export type MemberRole = 'admin' | 'servant';

export interface Member {
  uid: string;
  displayName: string;
  email: string;
  role: MemberRole;
  createdAt?: Timestamp | null;
}

export interface ApprovedEmail {
  id: string;
  email: string;
  displayName: string;
  addedBy: string;
  createdAt?: Timestamp | null;
}

export interface JoinRequest {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: Timestamp | null;
}

export type ServantRoleTitle = 'مسؤول الفصل' | 'خادم' | 'خادمة';

export interface Servant {
  id: string;
  name: string;
  phone: string;
  roleTitle: ServantRoleTitle;
  linkedUid: string;
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface Student {
  id: string;
  name: string;
  parentPhone: string;
  address: string;
  notes: string;
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export type MeetingStatus = 'present' | 'absent';
export type LiturgyStatus = 'attended' | 'missed';

export interface AttendanceRecord {
  id: string;
  dateKey: string;
  studentId: string;
  meetingStatus: MeetingStatus; // Service attendance: 9:30 AM - 11:00 AM
  liturgyStatus: LiturgyStatus; // Liturgy attendance: 7:00 AM - 9:00 AM
  note: string;
  recordedBy: string;
  recordedByName: string;
  updatedAt?: Timestamp | null;
}

export type VisitationMethod = '' | 'call' | 'home' | 'message' | 'church';
export type VisitationStatus = 'pending' | 'done' | 'no_answer' | 'busy';

export interface VisitationAssignment {
  id?: string;
  weekKey?: string;
  weekNumber?: number;
  studentId: string;
  studentName: string;
  servantId: string;
  servantName: string;
  servantUid: string;
  cycleLabel: string;
  visited: boolean;
  status?: VisitationStatus;
  method: VisitationMethod;
  note: string;
  visitedBy: string;
  visitedByName: string;
  visitedAt: string;
  updatedAt?: Timestamp | null;
}

export interface ClassSettings {
  cycleLabel: string;
  fridayNote: string;
  updatedBy: string;
  updatedAt?: Timestamp | null;
}

export type MessageTopic = 'general' | 'visitation' | 'friday' | 'prep';

export interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  recipientUid: string; // 'all' for group chat, or recipient user UID
  recipientName: string;
  text: string;
  topic: MessageTopic;
  createdAt?: Timestamp | null;
}

export const TOPIC_LABELS: Record<MessageTopic, string> = {
  general: 'عام',
  visitation: 'الافتقاد',
  friday: 'الجمعة',
  prep: 'الخدمة',
};

export const METHOD_LABELS: Record<Exclude<VisitationMethod, ''>, string> = {
  call: 'مكالمة',
  home: 'زيارة منزلية',
  message: 'رسالة',
  church: 'في الكنيسة',
};

export const VISITATION_STATUS_LABELS: Record<VisitationStatus, string> = {
  pending: 'لم يتم',
  done: 'تم الافتقاد',
  no_answer: 'لم يرد',
  busy: 'مشغول',
};

export function getEffectiveVisitationStatus(a: VisitationAssignment): VisitationStatus {
  if (a.status) return a.status;
  return a.visited ? 'done' : 'pending';
}

export const FRIDAY_SCHEDULE = {
  liturgy: 'من 7:00 ص إلى 9:00 ص',
  service: 'من 9:30 ص إلى 11:00 ص',
} as const;
