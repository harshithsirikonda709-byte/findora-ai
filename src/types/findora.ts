export type AppRoute =
  | 'landing'
  | 'selection'
  | 'lost-report'
  | 'found-report'
  | 'ai-matches'
  | 'match-details'
  | 'verification'
  | 'recovery'
  | 'dashboard'
  | 'notifications';

export type ExperiencePhase = 'closed' | 'activating' | 'deploying' | 'open';
export type WorkflowMode = 'lost' | 'found' | 'match' | null;

export interface AuthUser {
  id: string;
  email: string;
  displayName: string;
  contactMode: string;
  role: string;
  isDemo: boolean;
  createdAt: string;
}

export interface ScenarioPanelData {
  id: string;
  tabTitle: string;
  subtitle: string;
  statusLabel: string;
  imageSrc: string;
  imageAlt: string;
  locked: boolean;
  side: 'left' | 'right';
  rotateY: number;
  scale: number;
  depth: number;
  offsetYClass: string;
  floatY: number[];
  floatDuration: number;
  zIndexClass: string;
  workflow?: WorkflowMode;
  targetRoute: AppRoute;
}

export interface MatchSignal {
  label: string;
  value: number;
  note: string;
}

export interface AIMatchRecord {
  id: string;
  rank: string;
  title: string;
  confidence: string;
  confidenceNum: number;
  visualSim: string;
  descSim: string;
  proximity: string;
  timeCompat: string;
  spatialVector: string;
  temporalDelta: string;
  lostImg: string;
  foundImg: string;
  lostCaseCode: string;
  foundCaseCode?: string;
  lostSummary: string;
  foundSummary: string;
  signals: MatchSignal[];
  explanation?: string;
  engineMode?: 'gemini' | 'deterministic_baseline';
  isAiConfirmed?: boolean;
  isDemo?: boolean;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'RECOVERED';
  verificationId?: string;
  verificationScore?: number;
  verificationFeedback?: string;
  recoveryId?: string;
  recoveryStatus?: string;
  handoffCode: string;
  pickupPoint: string;
  aiGenerated?: boolean;
}

export interface ItemReport {
  id: string;
  type: 'lost' | 'found';
  isOwner?: boolean;
  itemName: string;
  category: string;
  brand?: string;
  description: string;
  date: string;
  time: string;
  location: string;
  characteristics?: string;
  distinctiveAttributes?: string;
  custodyStatus?: string;
  contactPref: string;
  status?: string;
  photos: string[];
  isDemo?: boolean;
  createdAt: string;
}

export type DashboardCategory =
  | 'ACTIVE INVESTIGATIONS'
  | 'MY LOST ITEMS'
  | 'MY FOUND ITEMS'
  | 'POTENTIAL MATCHES'
  | 'VERIFICATION REQUESTS'
  | 'RECOVERY HISTORY'
  | 'PROFILE SETTINGS';

export interface DashboardCaseItem {
  id: string;
  matchId?: string;
  category: Exclude<DashboardCategory, 'ACTIVE INVESTIGATIONS' | 'PROFILE SETTINGS'>;
  title: string;
  status: string;
  location: string;
  img: string;
  targetRoute: AppRoute;
  cta: string;
  isDemo?: boolean;
}

export type NotificationType =
  | 'MATCH ALERT'
  | 'VERIFICATION REQUEST'
  | 'INVESTIGATION UPDATE'
  | 'RECOVERY UPDATE';

export interface NotificationAlert {
  id: string;
  type: NotificationType;
  title: string;
  detail: string;
  time: string;
  unread: boolean;
  targetRoute: AppRoute;
  matchId?: string;
  cta: string;
}

export interface UserProfileSettings {
  displayName: string;
  contactMode: string;
  email?: string;
  isDemo?: boolean;
}
