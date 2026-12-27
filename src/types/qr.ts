export type PayloadType =
  | 'url'
  | 'text'
  | 'email'
  | 'phone'
  | 'sms'
  | 'wifi'
  | 'vcard'
  | 'event';

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export type PatternStyle =
  | 'square'
  | 'rounded'
  | 'dots'
  | 'classy'
  | 'classy-rounded'
  | 'diamond';

export type EyeOuterStyle = 'square' | 'rounded' | 'circle' | 'leaf' | 'teardrop';
export type EyeInnerStyle = 'square' | 'rounded' | 'circle' | 'diamond' | 'leaf';

export type ExportFormat = 'png' | 'svg' | 'pdf';

export interface UrlFields {
  url: string;
}

export interface TextFields {
  text: string;
}

export interface EmailFields {
  to: string;
  subject: string;
  body: string;
  cc?: string;
}

export interface PhoneFields {
  phone: string;
}

export interface SmsFields {
  phone: string;
  message: string;
}

export interface WifiFields {
  ssid: string;
  password: string;
  encryption: 'WPA' | 'WEP' | 'nopass';
  hidden: boolean;
}

export interface VCardFields {
  firstName: string;
  lastName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  note: string;
}

export interface EventFields {
  title: string;
  location: string;
  start: string; // ISO local datetime: YYYY-MM-DDTHH:mm or YYYY-MM-DD
  end: string;
  allDay: boolean;
  description: string;
}

export type PayloadFieldsMap = {
  url: UrlFields;
  text: TextFields;
  email: EmailFields;
  phone: PhoneFields;
  sms: SmsFields;
  wifi: WifiFields;
  vcard: VCardFields;
  event: EventFields;
};

export interface QRStyleOptions {
  fgColor: string;
  fgColor2?: string;
  useGradient: boolean;
  gradientAngle: number;
  bgColor: string;
  transparentBg: boolean;
  eyeOuterColor?: string;
  eyeInnerColor?: string;
  patternStyle: PatternStyle;
  eyeOuterStyle: EyeOuterStyle;
  eyeInnerStyle: EyeInnerStyle;
  errorCorrectionLevel: ErrorCorrectionLevel;
  size: number;
  margin: number; // quiet zone in modules (0-10)
  logoDataUrl?: string;
  logoSizeRatio: number; // 0.12 - 0.30
  logoPadding: number; // px relative to viewBox
  logoBgTransparent: boolean;
  logoShape: 'square' | 'rounded' | 'circle';
  cornerRadius: number; // frame/bg rounding in px relative to 1000
}

export interface QRRecord {
  id: string;
  name: string;
  payloadType: PayloadType;
  fields: Record<string, string | boolean>;
  encodedContent: string;
  style: QRStyleOptions;
  folderId: string | null;
  tags: string[];
  favorite: boolean;
  createdAt: number;
  updatedAt: number;
  source?: 'studio' | 'popup' | 'context-menu' | 'bulk' | 'scanner';
}

export interface FolderRecord {
  id: string;
  name: string;
  color: string;
  createdAt: number;
}

export interface RecentItem {
  id: string;
  name: string;
  payloadType: PayloadType;
  encodedContent: string;
  fgColor: string;
  bgColor: string;
  createdAt: number;
  savedId?: string;
}

export interface PendingAction {
  type: 'generate';
  payloadType: PayloadType;
  content: string;
  name?: string;
  source: 'context-menu' | 'popup' | 'scanner';
  timestamp: number;
}

export interface StudioSettings {
  defaultExportFormat: ExportFormat;
  defaultExportSize: number;
  defaultErrorCorrection: ErrorCorrectionLevel;
  autoVerifyScan: boolean;
  defaultFolderId: string | null;
  showGridOnTransparent: boolean;
}

export interface ScannabilityIssue {
  level: 'error' | 'warning' | 'info';
  code: string;
  title: string;
  detail: string;
}

export interface ScannabilityReport {
  score: number; // 0 - 100
  status: 'excellent' | 'good' | 'caution' | 'risk';
  contrastRatio: number;
  issues: ScannabilityIssue[];
}

export const DEFAULT_STYLE: QRStyleOptions = {
  fgColor: '#1E1B24',
  fgColor2: '#6D4AFF',
  useGradient: false,
  gradientAngle: 135,
  bgColor: '#FFFFFF',
  transparentBg: false,
  patternStyle: 'rounded',
  eyeOuterStyle: 'rounded',
  eyeInnerStyle: 'rounded',
  errorCorrectionLevel: 'M',
  size: 1024,
  margin: 4,
  logoSizeRatio: 0.22,
  logoPadding: 14,
  logoBgTransparent: false,
  logoShape: 'rounded',
  cornerRadius: 0,
};

export const DEFAULT_SETTINGS: StudioSettings = {
  defaultExportFormat: 'png',
  defaultExportSize: 1024,
  defaultErrorCorrection: 'M',
  autoVerifyScan: true,
  defaultFolderId: null,
  showGridOnTransparent: true,
};

export const PRESET_THEMES: Array<{
  id: string;
  name: string;
  style: Partial<QRStyleOptions>;
}> = [
  {
    id: 'classic-ink',
    name: 'Charcoal Ink',
    style: {
      fgColor: '#1E1B24',
      bgColor: '#FFFFFF',
      useGradient: false,
      transparentBg: false,
      eyeOuterColor: undefined,
      eyeInnerColor: undefined,
      patternStyle: 'square',
      eyeOuterStyle: 'square',
      eyeInnerStyle: 'square',
    },
  },
  {
    id: 'violet-studio',
    name: 'Violet Studio',
    style: {
      fgColor: '#6D4AFF',
      fgColor2: '#1E1B24',
      bgColor: '#FAF6F0',
      useGradient: true,
      gradientAngle: 135,
      transparentBg: false,
      eyeOuterColor: '#1E1B24',
      eyeInnerColor: '#6D4AFF',
      patternStyle: 'rounded',
      eyeOuterStyle: 'rounded',
      eyeInnerStyle: 'circle',
    },
  },
  {
    id: 'mint-signal',
    name: 'Mint Signal',
    style: {
      fgColor: '#0E7A61',
      fgColor2: '#1E1B24',
      bgColor: '#F3FCF9',
      useGradient: false,
      transparentBg: false,
      eyeOuterColor: '#1E1B24',
      eyeInnerColor: '#22C59E',
      patternStyle: 'classy-rounded',
      eyeOuterStyle: 'leaf',
      eyeInnerStyle: 'rounded',
    },
  },
  {
    id: 'dot-editorial',
    name: 'Cream Dots',
    style: {
      fgColor: '#2B2735',
      bgColor: '#FAF6F0',
      useGradient: false,
      transparentBg: false,
      eyeOuterColor: '#6D4AFF',
      eyeInnerColor: '#22C59E',
      patternStyle: 'dots',
      eyeOuterStyle: 'circle',
      eyeInnerStyle: 'circle',
    },
  },
  {
    id: 'twilight',
    name: 'Twilight Mint',
    style: {
      fgColor: '#22C59E',
      fgColor2: '#A78BFA',
      bgColor: '#1E1B24',
      useGradient: true,
      gradientAngle: 45,
      transparentBg: false,
      eyeOuterColor: '#FAF6F0',
      eyeInnerColor: '#22C59E',
      patternStyle: 'rounded',
      eyeOuterStyle: 'teardrop',
      eyeInnerStyle: 'diamond',
    },
  },
];
