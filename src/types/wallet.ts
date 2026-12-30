import type { Timestamp } from 'firebase/firestore';

export type TransactionType =
  | 'transfer'
  | 'redeem'
  | 'mono_charge'
  | 'mono_pay'
  | 'convert'
  | 'legal_transfer'
  | 'admin_credit'
  | 'admin_debit';

export type NotificationType =
  | 'received'
  | 'redeem'
  | 'mono_received'
  | 'mono_charged'
  | 'converted'
  | 'admin_credit'
  | 'admin_debit';

export type RedeemCodeStatus = 'active' | 'redeemed' | 'revoked';

export type LegalCurrency =
  | 'USD'
  | 'PKR'
  | 'INR'
  | 'EUR'
  | 'GBP'
  | 'AED'
  | 'SAR'
  | 'CAD'
  | 'AUD'
  | 'JPY';

export type ActiveWalletMode = 'coin' | 'legal';

export type SoundTheme = 'studio' | 'minimal' | 'classic';

export interface UserDoc {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  usernameLower: string;
  primaryCardNumber: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PublicProfileDoc {
  uid: string;
  username: string;
  usernameLower: string;
  displayName: string;
  initials: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface WalletDoc {
  uid: string;
  username: string;
  balanceUnits: number; // integer minor units: 100 = 1.00 HHX
  totalSentUnits: number;
  totalReceivedUnits: number;
  lastTxId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface LegalWalletDoc {
  uid: string;
  currency: LegalCurrency;
  balanceMinor: number; // integer minor units: 100 = 1.00 currency unit
  totalConvertedInMinor: number;
  totalHHXConvertedUnits: number;
  lastTxId: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface MonoCardDoc {
  cardNumber: string;
  uid: string;
  holderUsername: string;
  holderInitials: string;
  authHash: string;
  frozen: boolean;
  dailyLimitUnits: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PrivateMonoCardDoc {
  cardNumber: string;
  uid: string;
  holderName: string;
  expiry: string;
  cvv: string;
  frozen: boolean;
  dailyLimitUnits: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface TransactionDoc {
  txId: string;
  type: TransactionType;
  senderUid: string;
  senderUsername: string;
  recipientUid: string;
  recipientUsername: string;
  amountUnits: number;
  note: string;
  redeemCode: string;
  cardLast4: string;
  createdAt: Timestamp;
}

export interface NotificationDoc {
  notifId: string;
  recipientUid: string;
  type: NotificationType;
  title: string;
  message: string;
  amountUnits: number;
  counterpartyUsername: string;
  txId: string;
  read: boolean;
  createdAt: Timestamp;
}

export interface RedeemCodeDoc {
  code: string;
  amountUnits: number;
  note: string;
  status: RedeemCodeStatus;
  createdByUid: string;
  redeemedByUid: string;
  redeemedByUsername: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export type AppView =
  | 'overview'
  | 'send'
  | 'receive'
  | 'card'
  | 'history'
  | 'admin';

export interface WalletSession {
  user: UserDoc;
  wallet: WalletDoc;
  legalWallet: LegalWalletDoc | null;
  privateCard: PrivateMonoCardDoc | null;
  isAdmin: boolean;
}
