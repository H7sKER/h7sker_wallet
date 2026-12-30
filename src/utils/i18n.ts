export type AppLanguage = 'en' | 'ur' | 'hi' | 'ar' | 'ur-Latn';

export interface LanguageMeta {
  code: AppLanguage;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGE_LIST: LanguageMeta[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', shortLabel: 'EN', dir: 'ltr' },
  { code: 'ur-Latn', label: 'Roman Urdu', nativeLabel: 'Roman Urdu', shortLabel: 'RU', dir: 'ltr' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو', shortLabel: 'UR', dir: 'rtl' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', shortLabel: 'HI', dir: 'ltr' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية', shortLabel: 'AR', dir: 'rtl' },
];

export const LANGUAGE_STORAGE_KEY = 'h7sker_lang';

export function getLanguageMeta(lang: AppLanguage): LanguageMeta {
  return LANGUAGE_LIST.find((l) => l.code === lang) ?? LANGUAGE_LIST[0];
}

export function loadSavedLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) as AppLanguage | null;
    if (saved && LANGUAGE_LIST.some((l) => l.code === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

export function applyLanguageToDocument(lang: AppLanguage): void {
  if (typeof document === 'undefined') return;
  const meta = getLanguageMeta(lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = meta.dir;
}

export interface TranslationStrings {
  // Common
  signIn: string;
  connecting: string;
  signingIn: string;
  continueWithGoogle: string;
  signOut: string;
  close: string;
  save: string;
  update: string;
  remove: string;
  enable: string;
  on: string;
  off: string;
  active: string;
  disabled: string;
  all: string;
  retry: string;
  loading: string;
  locked: string;
  frozen: string;
  // Navigation
  navWallet: string;
  navSend: string;
  navReceive: string;
  navCard: string;
  navLedger: string;
  navAdmin: string;
  settings: string;
  lockWallet: string;
  alerts: string;
  // Page Titles
  pageCoinWallet: string;
  pageLegalWallet: string;
  pageSend: string;
  pageReceive: string;
  pageMonoCard: string;
  pageLedger: string;
  pageAdmin: string;
  // Auth Screen
  heroNavCoin: string;
  heroNavLegal: string;
  heroNavCard: string;
  heroNavSecurity: string;
  heroTagline1: string;
  heroTagline2: string;
  heroTitleLine1: string;
  heroTitleLine2: string;
  metricStart: string;
  metricLegal: string;
  metricMono: string;
  previewWallet: string;
  previewCard: string;
  previewRedeem: string;
  previewRedeemTitle: string;
  featureDualTitle: string;
  featureMonoTitle: string;
  featureSecurityTitle: string;
  // Onboarding
  claimHandle: string;
  openingBalance: string;
  displayName: string;
  displayNamePlaceholder: string;
  usernameLabel: string;
  usernamePlaceholder: string;
  activateWallet: string;
  creating: string;
  displayNameRequired: string;
  accountLoadErrorTitle: string;
  accountLoadErrorBody: string;
  // Overview
  coinWallet: string;
  legalWallet: string;
  hhxCoinBalance: string;
  received: string;
  sent: string;
  contacts: string;
  wallets: string;
  activity: string;
  noTransactions: string;
  actionSend: string;
  actionReceive: string;
  actionRedeem: string;
  actionConvert: string;
  actionQr: string;
  actionSettings: string;
  convertedIn: string;
  hhxSwapped: string;
  convertBtn: string;
  fiatLedger: string;
  settingsCreate: string;
  redeem: string;
  convert: string;
  // Settings
  settingsLanguage: string;
  settingsLegalWallet: string;
  notCreated: string;
  createLegalWallet: string;
  switchCurrency: string;
  fingerprintLock: string;
  sensorReady: string;
  deviceSensor: string;
  lockNow: string;
  securityPin: string;
  setPin: string;
  newPin: string;
  lockOnOpen: string;
  soundHaptics: string;
  haptics: string;
  testSound: string;
  displayCurrency: string;
  privacyMode: string;
  downloadZip: string;
  packingZip: string;
  exportCsv: string;
  // Lock Screen
  touchToUnlock: string;
  scanning: string;
  unlock: string;
  pinPlaceholder: string;
  incorrectPin: string;
  biometricCancelled: string;
  verificationFailed: string;
}

const en: TranslationStrings = {
  signIn: 'Sign in',
  connecting: 'Connecting...',
  signingIn: 'Signing in...',
  continueWithGoogle: 'Continue with Google',
  signOut: 'Sign out',
  close: 'Close',
  save: 'Save',
  update: 'Update',
  remove: 'Remove',
  enable: 'Enable',
  on: 'On',
  off: 'Off',
  active: 'Active',
  disabled: 'Disabled',
  all: 'All',
  retry: 'Try again',
  loading: 'Loading...',
  locked: 'Locked',
  frozen: 'Frozen',
  navWallet: 'Wallet',
  navSend: 'Send',
  navReceive: 'Receive',
  navCard: 'Mono',
  navLedger: 'Ledger',
  navAdmin: 'Admin',
  settings: 'Settings',
  lockWallet: 'Lock wallet',
  alerts: 'Alerts',
  pageCoinWallet: 'Coin Wallet',
  pageLegalWallet: 'Legal',
  pageSend: 'Send',
  pageReceive: 'Receive',
  pageMonoCard: 'Mono Card',
  pageLedger: 'Ledger',
  pageAdmin: 'Admin',
  heroNavCoin: 'Coin',
  heroNavLegal: 'Legal',
  heroNavCard: 'Mono Card',
  heroNavSecurity: 'Security',
  heroTagline1: 'HHX Coin',
  heroTagline2: 'Biometric',
  heroTitleLine1: 'One Wallet.',
  heroTitleLine2: 'Two Ledgers.',
  metricStart: 'Start',
  metricLegal: 'Legal',
  metricMono: 'Mono',
  previewWallet: 'Wallet',
  previewCard: 'Mono Card',
  previewRedeem: 'Redeem',
  previewRedeemTitle: 'Redeem HHX',
  featureDualTitle: 'Coin & Legal Wallets',
  featureMonoTitle: 'Mono Virtual Card',
  featureSecurityTitle: 'Biometric & PIN Lock',
  claimHandle: 'Claim @handle',
  openingBalance: 'Opening',
  displayName: 'Display name',
  displayNamePlaceholder: 'Name',
  usernameLabel: 'Username',
  usernamePlaceholder: 'handle',
  activateWallet: 'Activate H7SKER',
  creating: 'Creating...',
  displayNameRequired: 'Display name required.',
  accountLoadErrorTitle: 'Unable to load your wallet',
  accountLoadErrorBody: 'Check your connection and Firebase setup, then retry.',
  coinWallet: 'Coin Wallet',
  legalWallet: 'Legal Wallet',
  hhxCoinBalance: 'HHX Coin Balance',
  received: 'Received',
  sent: 'Sent',
  contacts: 'Contacts',
  wallets: 'Wallets',
  activity: 'Activity',
  noTransactions: 'No transactions',
  actionSend: 'Send',
  actionReceive: 'Receive',
  actionRedeem: 'Redeem',
  actionConvert: 'Convert',
  actionQr: 'QR',
  actionSettings: 'Settings',
  convertedIn: 'Converted In',
  hhxSwapped: 'HHX Swapped',
  convertBtn: 'Convert HHX',
  fiatLedger: 'Fiat ledger',
  settingsCreate: 'Settings → Create',
  redeem: 'Redeem',
  convert: 'Convert',
  settingsLanguage: 'Language',
  settingsLegalWallet: 'Legal Wallet',
  notCreated: 'Not created',
  createLegalWallet: 'Create Legal Wallet',
  switchCurrency: 'Switch to',
  fingerprintLock: 'Fingerprint Lock',
  sensorReady: 'Sensor Ready',
  deviceSensor: 'Device Sensor',
  lockNow: 'Lock Now',
  securityPin: '4-Digit PIN',
  setPin: 'Set PIN',
  newPin: 'New PIN',
  lockOnOpen: 'Lock on Open',
  soundHaptics: 'Sound & Haptics',
  haptics: 'Haptics',
  testSound: 'Test Sound',
  displayCurrency: 'Display Currency',
  privacyMode: 'Privacy Mode',
  downloadZip: 'Download H7SKER APK Project (.zip)',
  packingZip: 'Packing ZIP...',
  exportCsv: 'Export Ledger CSV',
  touchToUnlock: 'Touch to unlock',
  scanning: 'Scanning...',
  unlock: 'Unlock',
  pinPlaceholder: '4-digit PIN',
  incorrectPin: 'Incorrect PIN.',
  biometricCancelled: 'Biometric cancelled.',
  verificationFailed: 'Verification failed.',
};

const urLatn: TranslationStrings = {
  signIn: 'Sign in karein',
  connecting: 'Connect ho raha...',
  signingIn: 'Sign in ho raha...',
  continueWithGoogle: 'Google se Continue karein',
  signOut: 'Log out',
  close: 'Band karein',
  save: 'Save karein',
  update: 'Update karein',
  remove: 'Hata dein',
  enable: 'On karein',
  on: 'On',
  off: 'Off',
  active: 'Active',
  disabled: 'Band',
  all: 'Sab',
  retry: 'Dobara koshish karein',
  loading: 'Load ho raha...',
  locked: 'Lock hai',
  frozen: 'Freeze hai',
  navWallet: 'Wallet',
  navSend: 'Bhejein',
  navReceive: 'Receive',
  navCard: 'Mono',
  navLedger: 'History',
  navAdmin: 'Admin',
  settings: 'Settings',
  lockWallet: 'Wallet lock karein',
  alerts: 'Alerts',
  pageCoinWallet: 'Coin Wallet',
  pageLegalWallet: 'Legal',
  pageSend: 'Paise Bhejein',
  pageReceive: 'Paise Receive',
  pageMonoCard: 'Mono Card',
  pageLedger: 'Hisab / Ledger',
  pageAdmin: 'Admin Panel',
  heroNavCoin: 'Coin',
  heroNavLegal: 'Legal',
  heroNavCard: 'Mono Card',
  heroNavSecurity: 'Security',
  heroTagline1: 'HHX Coin',
  heroTagline2: 'Fingerprint',
  heroTitleLine1: 'Ek Wallet.',
  heroTitleLine2: 'Do Ledgers.',
  metricStart: 'Shuru',
  metricLegal: 'Legal',
  metricMono: 'Mono',
  previewWallet: 'Wallet',
  previewCard: 'Mono Card',
  previewRedeem: 'Redeem',
  previewRedeemTitle: 'HHX Redeem karein',
  featureDualTitle: 'Coin aur Legal Wallets',
  featureMonoTitle: 'Mono Virtual Card',
  featureSecurityTitle: 'Fingerprint aur PIN Lock',
  claimHandle: '@handle banayein',
  openingBalance: 'Shuruati Balance',
  displayName: 'Aapka Naam',
  displayNamePlaceholder: 'Naam likhein',
  usernameLabel: 'Username',
  usernamePlaceholder: 'handle',
  activateWallet: 'H7SKER Activate karein',
  creating: 'Ban raha hai...',
  displayNameRequired: 'Naam likhna zaroori hai.',
  accountLoadErrorTitle: 'Wallet load nahi ho saka',
  accountLoadErrorBody: 'Internet aur Firebase setup check kar ke dobara koshish karein.',
  coinWallet: 'Coin Wallet',
  legalWallet: 'Legal Wallet',
  hhxCoinBalance: 'HHX Coin Balance',
  received: 'Aaye (Received)',
  sent: 'Bheje (Sent)',
  contacts: 'Contacts',
  wallets: 'Wallets',
  activity: 'Taza Activity',
  noTransactions: 'Koi transaction nahi',
  actionSend: 'Bhejein',
  actionReceive: 'Receive',
  actionRedeem: 'Redeem',
  actionConvert: 'Convert',
  actionQr: 'QR',
  actionSettings: 'Settings',
  convertedIn: 'Convert Hua',
  hhxSwapped: 'HHX Badle',
  convertBtn: 'HHX Convert karein',
  fiatLedger: 'Fiat ledger',
  settingsCreate: 'Settings → Banayein',
  redeem: 'Redeem',
  convert: 'Convert',
  settingsLanguage: 'Zaban (Language)',
  settingsLegalWallet: 'Legal Wallet',
  notCreated: 'Abhi nahi bana',
  createLegalWallet: 'Legal Wallet Banayein',
  switchCurrency: 'Badlein:',
  fingerprintLock: 'Fingerprint Lock',
  sensorReady: 'Sensor Tayyar hai',
  deviceSensor: 'Device Sensor',
  lockNow: 'Abhi Lock karein',
  securityPin: '4-Digit PIN',
  setPin: 'PIN Lagayein',
  newPin: 'Naya PIN',
  lockOnOpen: 'Kholne par Lock',
  soundHaptics: 'Sound aur Vibration',
  haptics: 'Vibration',
  testSound: 'Sound Check',
  displayCurrency: 'Currency Dikhayein',
  privacyMode: 'Balance Chhupayein',
  downloadZip: 'H7SKER APK Project Download (.zip)',
  packingZip: 'ZIP ban raha hai...',
  exportCsv: 'History CSV Export karein',
  touchToUnlock: 'Unlock ke liye finger lagayein',
  scanning: 'Scan ho raha...',
  unlock: 'Unlock karein',
  pinPlaceholder: '4-digit PIN',
  incorrectPin: 'Ghalat PIN.',
  biometricCancelled: 'Fingerprint cancel ho gaya.',
  verificationFailed: 'Verification fail ho gayi.',
};

const ur: TranslationStrings = {
  signIn: 'سائن ان',
  connecting: 'منسلک ہو رہا ہے...',
  signingIn: 'سائن ان ہو رہا ہے...',
  continueWithGoogle: 'گوگل کے ساتھ جاری رکھیں',
  signOut: 'سائن آؤٹ',
  close: 'بند کریں',
  save: 'محفوظ کریں',
  update: 'اپ ڈیٹ',
  remove: 'ہٹائیں',
  enable: 'فعال کریں',
  on: 'آن',
  off: 'آف',
  active: 'فعال',
  disabled: 'بند',
  all: 'سب',
  retry: 'دوبارہ کوشش کریں',
  loading: 'لوڈ ہو رہا ہے...',
  locked: 'لاک ہے',
  frozen: 'منجمد',
  navWallet: 'والیٹ',
  navSend: 'بھیجیں',
  navReceive: 'وصول',
  navCard: 'مونو',
  navLedger: 'لیجر',
  navAdmin: 'ایڈمن',
  settings: 'سیٹنگز',
  lockWallet: 'والیٹ لاک کریں',
  alerts: 'اطلاعات',
  pageCoinWallet: 'کوائن والیٹ',
  pageLegalWallet: 'لیگل',
  pageSend: 'بھیجیں',
  pageReceive: 'وصول کریں',
  pageMonoCard: 'مونو کارڈ',
  pageLedger: 'لین دین',
  pageAdmin: 'ایڈمن',
  heroNavCoin: 'کوائن',
  heroNavLegal: 'لیگل',
  heroNavCard: 'مونو کارڈ',
  heroNavSecurity: 'سیکیورٹی',
  heroTagline1: 'HHX کوائن',
  heroTagline2: 'بایومیٹرک',
  heroTitleLine1: 'ایک والیٹ۔',
  heroTitleLine2: 'دو لیجر۔',
  metricStart: 'آغاز',
  metricLegal: 'لیگل',
  metricMono: 'مونو',
  previewWallet: 'والیٹ',
  previewCard: 'مونو کارڈ',
  previewRedeem: 'ریڈیم',
  previewRedeemTitle: 'HHX ریڈیم کریں',
  featureDualTitle: 'کوائن اور لیگل والیٹس',
  featureMonoTitle: 'مونو ورچوئل کارڈ',
  featureSecurityTitle: 'فنگر پرنٹ اور پن لاک',
  claimHandle: '@handle بنائیں',
  openingBalance: 'ابتدائی بیلنس',
  displayName: 'نام',
  displayNamePlaceholder: 'اپنا نام لکھیں',
  usernameLabel: 'یوزر نیم',
  usernamePlaceholder: 'handle',
  activateWallet: 'H7SKER فعال کریں',
  creating: 'بن رہا ہے...',
  displayNameRequired: 'نام لکھنا ضروری ہے۔',
  accountLoadErrorTitle: 'والیٹ لوڈ نہیں ہو سکا',
  accountLoadErrorBody: 'انٹرنیٹ اور فائر بیس سیٹ اپ چیک کر کے دوبارہ کوشش کریں۔',
  coinWallet: 'کوائن والیٹ',
  legalWallet: 'لیگل والیٹ',
  hhxCoinBalance: 'HHX کوائن بیلنس',
  received: 'موصولہ',
  sent: 'بھیجے گئے',
  contacts: 'روابط',
  wallets: 'والیٹس',
  activity: 'سرگرمی',
  noTransactions: 'کوئی لین دین نہیں',
  actionSend: 'بھیجیں',
  actionReceive: 'وصول',
  actionRedeem: 'ریڈیم',
  actionConvert: 'تبدیل',
  actionQr: 'QR',
  actionSettings: 'سیٹنگز',
  convertedIn: 'تبدیل شدہ رقم',
  hhxSwapped: 'تبدیل شدہ HHX',
  convertBtn: 'HHX تبدیل کریں',
  fiatLedger: 'فیاٹ لیجر',
  settingsCreate: 'سیٹنگز ← بنائیں',
  redeem: 'ریڈیم',
  convert: 'تبدیل',
  settingsLanguage: 'زبان (Language)',
  settingsLegalWallet: 'لیگل والیٹ',
  notCreated: 'ابھی نہیں بنا',
  createLegalWallet: 'لیگل والیٹ بنائیں',
  switchCurrency: 'تبدیل کریں:',
  fingerprintLock: 'فنگر پرنٹ لاک',
  sensorReady: 'سینسر تیار ہے',
  deviceSensor: 'ڈیوائس سینسر',
  lockNow: 'ابھی لاک کریں',
  securityPin: '4 ہندسوں کا پن',
  setPin: 'پن سیٹ کریں',
  newPin: 'نیا پن',
  lockOnOpen: 'کھولنے پر لاک',
  soundHaptics: 'آواز اور وائبریشن',
  haptics: 'وائبریشن',
  testSound: 'آواز ٹیسٹ',
  displayCurrency: 'کرنسی دکھائیں',
  privacyMode: 'پرائیویسی موڈ',
  downloadZip: 'H7SKER APK پروجیکٹ ڈاؤن لوڈ (.zip)',
  packingZip: 'ZIP بن رہا ہے...',
  exportCsv: 'لیجر CSV ایکسپورٹ کریں',
  touchToUnlock: 'کھولنے کے لیے انگلی لگائیں',
  scanning: 'اسکین ہو رہا ہے...',
  unlock: 'کھولیں',
  pinPlaceholder: '4 ہندسوں کا پن',
  incorrectPin: 'غلط پن۔',
  biometricCancelled: 'بایومیٹرک منسوخ ہو گیا۔',
  verificationFailed: 'تصدیق ناکام ہو گئی۔',
};

const hi: TranslationStrings = {
  signIn: 'साइन इन',
  connecting: 'कनेक्ट हो रहा है...',
  signingIn: 'साइन इन हो रहा है...',
  continueWithGoogle: 'Google से जारी रखें',
  signOut: 'साइन आउट',
  close: 'बंद करें',
  save: 'सेव करें',
  update: 'अपडेट',
  remove: 'हटाएँ',
  enable: 'चालू करें',
  on: 'चालू',
  off: 'बंद',
  active: 'सक्रिय',
  disabled: 'बंद',
  all: 'सभी',
  retry: 'फिर से कोशिश करें',
  loading: 'लोड हो रहा है...',
  locked: 'लॉक है',
  frozen: 'फ़्रीज़',
  navWallet: 'वॉलेट',
  navSend: 'भेजें',
  navReceive: 'प्राप्त',
  navCard: 'मोनो',
  navLedger: 'खाता',
  navAdmin: 'एडमिन',
  settings: 'सेटिंग्स',
  lockWallet: 'वॉलेट लॉक करें',
  alerts: 'अलर्ट',
  pageCoinWallet: 'कॉइन वॉलेट',
  pageLegalWallet: 'लीगल',
  pageSend: 'भेजें',
  pageReceive: 'प्राप्त करें',
  pageMonoCard: 'मोनो कार्ड',
  pageLedger: 'लेजर',
  pageAdmin: 'एडमिन',
  heroNavCoin: 'कॉइन',
  heroNavLegal: 'लीगल',
  heroNavCard: 'मोनो कार्ड',
  heroNavSecurity: 'सुरक्षा',
  heroTagline1: 'HHX कॉइन',
  heroTagline2: 'बायोमेट्रिक',
  heroTitleLine1: 'एक वॉलेट।',
  heroTitleLine2: 'दो लेजर।',
  metricStart: 'शुरुआत',
  metricLegal: 'लीगल',
  metricMono: 'मोनो',
  previewWallet: 'वॉलेट',
  previewCard: 'मोनो कार्ड',
  previewRedeem: 'रिडीम',
  previewRedeemTitle: 'HHX रिडीम करें',
  featureDualTitle: 'कॉइन और लीगल वॉलेट',
  featureMonoTitle: 'मोनो वर्चुअल कार्ड',
  featureSecurityTitle: 'फिंगरप्रिंट और पिन लॉक',
  claimHandle: '@handle चुनें',
  openingBalance: 'प्रारंभिक बैलेंस',
  displayName: 'पूरा नाम',
  displayNamePlaceholder: 'नाम लिखें',
  usernameLabel: 'यूज़रनेम',
  usernamePlaceholder: 'handle',
  activateWallet: 'H7SKER चालू करें',
  creating: 'बन रहा है...',
  displayNameRequired: 'नाम आवश्यक है।',
  accountLoadErrorTitle: 'वॉलेट लोड नहीं हो सका',
  accountLoadErrorBody: 'कनेक्शन और Firebase सेटअप जाँचकर फिर से कोशिश करें।',
  coinWallet: 'कॉइन वॉलेट',
  legalWallet: 'लीगल वॉलेट',
  hhxCoinBalance: 'HHX कॉइन बैलेंस',
  received: 'प्राप्त',
  sent: 'भेजा गया',
  contacts: 'संपर्क',
  wallets: 'वॉलेट',
  activity: 'गतिविधि',
  noTransactions: 'कोई लेनदेन नहीं',
  actionSend: 'भेजें',
  actionReceive: 'प्राप्त',
  actionRedeem: 'रिडीम',
  actionConvert: 'कन्वर्ट',
  actionQr: 'QR',
  actionSettings: 'सेटिंग्स',
  convertedIn: 'कन्वर्ट हुई राशि',
  hhxSwapped: 'HHX बदले गए',
  convertBtn: 'HHX कन्वर्ट करें',
  fiatLedger: 'फिएट लेजर',
  settingsCreate: 'सेटिंग्स → बनाएँ',
  redeem: 'रिडीम',
  convert: 'कन्वर्ट',
  settingsLanguage: 'भाषा (Language)',
  settingsLegalWallet: 'लीगल वॉलेट',
  notCreated: 'अभी नहीं बना',
  createLegalWallet: 'लीगल वॉलेट बनाएँ',
  switchCurrency: 'बदलें:',
  fingerprintLock: 'फिंगरप्रिंट लॉक',
  sensorReady: 'सेंसर तैयार है',
  deviceSensor: 'डिवाइस सेंसर',
  lockNow: 'अभी लॉक करें',
  securityPin: '4 अंकों का पिन',
  setPin: 'पिन सेट करें',
  newPin: 'नया पिन',
  lockOnOpen: 'खोलने पर लॉक',
  soundHaptics: 'ध्वनि और कंपन',
  haptics: 'कंपन',
  testSound: 'ध्वनि जाँच',
  displayCurrency: 'मुद्रा दिखाएँ',
  privacyMode: 'प्राइवेसी मोड',
  downloadZip: 'H7SKER APK प्रोजेक्ट डाउनलोड (.zip)',
  packingZip: 'ZIP बन रहा है...',
  exportCsv: 'लेजर CSV एक्सपोर्ट करें',
  touchToUnlock: 'अनलॉक करने के लिए छूएँ',
  scanning: 'स्कैन हो रहा है...',
  unlock: 'अनलॉक',
  pinPlaceholder: '4 अंकों का पिन',
  incorrectPin: 'गलत पिन।',
  biometricCancelled: 'बायोमेट्रिक रद्द हो गया।',
  verificationFailed: 'सत्यापन विफल रहा।',
};

const ar: TranslationStrings = {
  signIn: 'تسجيل الدخول',
  connecting: 'جارٍ الاتصال...',
  signingIn: 'جارٍ تسجيل الدخول...',
  continueWithGoogle: 'المتابعة باستخدام Google',
  signOut: 'تسجيل الخروج',
  close: 'إغلاق',
  save: 'حفظ',
  update: 'تحديث',
  remove: 'إزالة',
  enable: 'تفعيل',
  on: 'تشغيل',
  off: 'إيقاف',
  active: 'نشط',
  disabled: 'معطّل',
  all: 'الكل',
  retry: 'حاول مرة أخرى',
  loading: 'جارٍ التحميل...',
  locked: 'مقفول',
  frozen: 'مجمّد',
  navWallet: 'المحفظة',
  navSend: 'إرسال',
  navReceive: 'استلام',
  navCard: 'مونو',
  navLedger: 'السجل',
  navAdmin: 'الإدارة',
  settings: 'الإعدادات',
  lockWallet: 'قفل المحفظة',
  alerts: 'التنبيهات',
  pageCoinWallet: 'محفظة العملة',
  pageLegalWallet: 'القانونية',
  pageSend: 'إرسال',
  pageReceive: 'استلام',
  pageMonoCard: 'بطاقة مونو',
  pageLedger: 'السجل',
  pageAdmin: 'الإدارة',
  heroNavCoin: 'العملة',
  heroNavLegal: 'القانونية',
  heroNavCard: 'بطاقة مونو',
  heroNavSecurity: 'الأمان',
  heroTagline1: 'عملة HHX',
  heroTagline2: 'البصمة',
  heroTitleLine1: 'محفظة واحدة.',
  heroTitleLine2: 'سجلان.',
  metricStart: 'البداية',
  metricLegal: 'القانونية',
  metricMono: 'مونو',
  previewWallet: 'المحفظة',
  previewCard: 'بطاقة مونو',
  previewRedeem: 'استرداد',
  previewRedeemTitle: 'استرداد HHX',
  featureDualTitle: 'محافظ العملة والقانونية',
  featureMonoTitle: 'بطاقة مونو الافتراضية',
  featureSecurityTitle: 'قفل البصمة والرمز',
  claimHandle: 'احجز @handle',
  openingBalance: 'الرصيد الافتتاحي',
  displayName: 'الاسم',
  displayNamePlaceholder: 'أدخل اسمك',
  usernameLabel: 'اسم المستخدم',
  usernamePlaceholder: 'handle',
  activateWallet: 'تفعيل H7SKER',
  creating: 'جارٍ الإنشاء...',
  displayNameRequired: 'الاسم مطلوب.',
  accountLoadErrorTitle: 'تعذّر تحميل المحفظة',
  accountLoadErrorBody: 'تحقق من الاتصال وإعداد Firebase ثم أعد المحاولة.',
  coinWallet: 'محفظة العملة',
  legalWallet: 'المحفظة القانونية',
  hhxCoinBalance: 'رصيد HHX',
  received: 'المستلم',
  sent: 'المرسل',
  contacts: 'جهات الاتصال',
  wallets: 'المحافظ',
  activity: 'النشاط',
  noTransactions: 'لا توجد معاملات',
  actionSend: 'إرسال',
  actionReceive: 'استلام',
  actionRedeem: 'استرداد',
  actionConvert: 'تحويل',
  actionQr: 'QR',
  actionSettings: 'الإعدادات',
  convertedIn: 'المحول إليه',
  hhxSwapped: 'HHX المحول',
  convertBtn: 'تحويل HHX',
  fiatLedger: 'سجل العملات',
  settingsCreate: 'الإعدادات ← إنشاء',
  redeem: 'استرداد',
  convert: 'تحويل',
  settingsLanguage: 'اللغة (Language)',
  settingsLegalWallet: 'المحفظة القانونية',
  notCreated: 'غير منشأة',
  createLegalWallet: 'إنشاء محفظة قانونية',
  switchCurrency: 'تبديل إلى',
  fingerprintLock: 'قفل البصمة',
  sensorReady: 'المستشعر جاهز',
  deviceSensor: 'مستشعر الجهاز',
  lockNow: 'قفل الآن',
  securityPin: 'رمز من 4 أرقام',
  setPin: 'تعيين الرمز',
  newPin: 'رمز جديد',
  lockOnOpen: 'القفل عند الفتح',
  soundHaptics: 'الصوت والاهتزاز',
  haptics: 'الاهتزاز',
  testSound: 'تجربة الصوت',
  displayCurrency: 'عملة العرض',
  privacyMode: 'وضع الخصوصية',
  downloadZip: 'تحميل مشروع H7SKER APK (.zip)',
  packingZip: 'جارٍ الضغط...',
  exportCsv: 'تصدير السجل CSV',
  touchToUnlock: 'المس لفتح القفل',
  scanning: 'جارٍ المسح...',
  unlock: 'فتح القفل',
  pinPlaceholder: 'رمز من 4 أرقام',
  incorrectPin: 'رمز غير صحيح.',
  biometricCancelled: 'تم إلغاء البصمة.',
  verificationFailed: 'فشل التحقق.',
};

const DICTIONARY: Record<AppLanguage, TranslationStrings> = {
  en,
  'ur-Latn': urLatn,
  ur,
  hi,
  ar,
};

export function getTranslations(lang: AppLanguage): TranslationStrings {
  return DICTIONARY[lang] ?? en;
}
