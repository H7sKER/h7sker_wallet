export const HHX_UNITS_PER_COIN = 100;
export const MAX_SINGLE_TX_UNITS = 1_000_000_000; // 10,000,000.00 HHX
export const DEFAULT_CARD_DAILY_LIMIT_UNITS = 5_000_000; // 50,000.00 HHX
export const MONO_HASH_SALT = 'H7SKER_MONO_V1';
export const ADMIN_EMAIL = 'eshal.shariq6410@gmail.com';

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;
export const REDEEM_CODE_REGEX = /^H7SK-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
export const CARD_NUMBER_REGEX = /^[0-9]{16}$/;
export const EXPIRY_REGEX = /^(0[1-9]|1[0-2])\/[0-9]{2}$/;
export const CVV_REGEX = /^[0-9]{3}$/;

const REDEEM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Convert integer minor units (e.g. 2550) to formatted HHX string (e.g. "25.50"). */
export function formatHHX(units: number): string {
  const safe = Number.isFinite(units) ? Math.trunc(units) : 0;
  const negative = safe < 0;
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / HHX_UNITS_PER_COIN);
  const frac = String(abs % HHX_UNITS_PER_COIN).padStart(2, '0');
  const formattedWhole = whole.toLocaleString('en-US');
  return `${negative ? '-' : ''}${formattedWhole}.${frac}`;
}

/** Convert integer minor units to rupee equivalent string (1 HHX = ₹1.00). */
export function formatINR(units: number): string {
  return `₹${formatHHX(units)}`;
}

/** Parse a user-entered decimal string (e.g. "125.5") into integer minor units. Returns null if invalid. */
export function parseAmountToUnits(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const units = Number(wholePart) * HHX_UNITS_PER_COIN + Number(fracPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(units) || units <= 0 || units > MAX_SINGLE_TX_UNITS) {
    return null;
  }
  return units;
}

/** Normalize and validate a username. Returns error string or null when valid. */
export function validateUsername(raw: string): string | null {
  const trimmed = raw.trim().replace(/^@+/, '');
  if (trimmed.length < 3) return 'Username must be at least 3 characters.';
  if (trimmed.length > 20) return 'Username must be 20 characters or fewer.';
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Use only letters, numbers, and underscores (_).';
  }
  return null;
}

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

export function getInitials(displayName: string, username = ''): string {
  const source = (displayName.trim() || username.trim() || 'HX').replace(/[^a-zA-Z0-9\s]/g, '');
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase() || 'HX';
}

/** Compute Luhn check digit for a 15-digit numeric string. */
export function computeLuhnCheckDigit(partialDigits: string): string {
  let sum = 0;
  let shouldDouble = true;
  for (let i = partialDigits.length - 1; i >= 0; i--) {
    let digit = Number(partialDigits[i]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  return String((10 - (sum % 10)) % 10);
}

/** Validate a 16-digit card number using the Luhn checksum. */
export function isValidLuhn(cardNumber: string): boolean {
  const clean = cardNumber.replace(/\D/g, '');
  if (!CARD_NUMBER_REGEX.test(clean)) return false;
  return computeLuhnCheckDigit(clean.slice(0, 15)) === clean[15];
}

/** Random cryptographic integer in [0, max). Falls back safely if needed. */
function secureRandomInt(max: number): number {
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

/** Generate a real-format Luhn-valid 16-digit H7SKER Mono virtual card number (BIN 4756). */
export function generateMonoCardNumber(): string {
  let body = '4756';
  for (let i = 0; i < 11; i++) {
    body += String(secureRandomInt(10));
  }
  return body + computeLuhnCheckDigit(body);
}

export function generateCardExpiry(yearsAhead = 4, now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = String((now.getFullYear() + yearsAhead) % 100).padStart(2, '0');
  return `${month}/${year}`;
}

export function generateCardCVV(): string {
  return String(100 + secureRandomInt(900));
}

export function formatCardNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 16);
  return digits.replace(/(.{4})/g, '$1 ').trim();
}

export function maskCardNumber(cardNumber: string): string {
  const digits = cardNumber.replace(/\D/g, '');
  if (digits.length < 4) return '•••• •••• •••• ••••';
  return `•••• •••• •••• ${digits.slice(-4)}`;
}

export function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

export function isCardExpired(expiry: string, now = new Date()): boolean {
  if (!EXPIRY_REGEX.test(expiry)) return true;
  const [mmStr, yyStr] = expiry.split('/');
  const mm = Number(mmStr);
  const yy = 2000 + Number(yyStr);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return yy < currentYear || (yy === currentYear && mm < currentMonth);
}

/** Generate a unique Play Store-style redeem code: H7SK-XXXX-XXXX-XXXX */
export function generateRedeemCode(): string {
  const block = () => {
    let out = '';
    for (let i = 0; i < 4; i++) {
      out += REDEEM_ALPHABET[secureRandomInt(REDEEM_ALPHABET.length)];
    }
    return out;
  };
  return `H7SK-${block()}-${block()}-${block()}`;
}

/** Auto-format or extract a redeem code (H7SK-XXXX-XXXX-XXXX) even from pasted text with spaces/words. */
export function formatRedeemCodeInput(raw: string): string {
  const upper = raw.toUpperCase();
  const match = upper.match(/H7SK[\s\-_]*([A-Z0-9]{4})[\s\-_]*([A-Z0-9]{4})[\s\-_]*([A-Z0-9]{4})/);
  if (match) {
    return `H7SK-${match[1]}-${match[2]}-${match[3]}`;
  }
  const cleaned = upper.replace(/[^A-Z0-9]/g, '').slice(0, 16);
  const parts: string[] = [];
  for (let i = 0; i < cleaned.length; i += 4) {
    parts.push(cleaned.slice(i, i + 4));
  }
  return parts.join('-');
}

export function isValidRedeemCode(raw: string): boolean {
  return REDEEM_CODE_REGEX.test(formatRedeemCodeInput(raw));
}

export interface ParsedQRPayment {
  username: string;
  amount?: string;
  note?: string;
  wallet?: 'coin' | 'legal';
}

/** Parse H7SKER payment QR payloads: h7sker://pay/@user?amount=10&note=Hi or plain @user. */
export function parseQRPaymentPayload(raw: string): ParsedQRPayment | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^h7sker:\/\//i.test(trimmed)) {
    try {
      const normalized = trimmed.replace(/^h7sker:\/\//i, 'https://');
      const url = new URL(normalized);
      const rawUser = (url.pathname || url.hostname || '')
        .replace(/^\/+/, '')
        .replace(/^pay\/+/i, '')
        .replace(/^@+/, '')
        .split('/')[0];
      const cleaned = normalizeUsername(rawUser);
      if (validateUsername(cleaned)) return null;
      const amount = url.searchParams.get('amount') ?? undefined;
      const note = url.searchParams.get('note') ?? undefined;
      const walletParam = url.searchParams.get('wallet');
      const wallet = walletParam === 'legal' ? 'legal' : walletParam === 'coin' ? 'coin' : undefined;
      return {
        username: cleaned,
        amount: amount && /^\d+(\.\d{1,2})?$/.test(amount) ? amount : undefined,
        note: note ? note.slice(0, 140) : undefined,
        wallet,
      };
    } catch {
      // Fallback below
    }
  }

  const handleMatch = trimmed.match(/@([a-zA-Z0-9_]{3,20})/);
  const candidate = handleMatch ? handleMatch[1] : normalizeUsername(trimmed);
  if (validateUsername(candidate)) return null;
  return { username: candidate };
}

/** Deterministic unique transaction / notification ID (strictly ^[a-zA-Z0-9_-]+$). */
export function generateDocId(prefix: string): string {
  const randBytes = new Uint8Array(6);
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(randBytes);
  } else {
    for (let i = 0; i < randBytes.length; i++) {
      randBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(randBytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${Date.now().toString(36)}_${hex}`;
}

/** Salted SHA-256 hash of Mono card credentials so plaintext CVV is never exposed in public lookups. */
export async function computeMonoAuthHash(
  cardNumber: string,
  expiry: string,
  cvv: string
): Promise<string> {
  const cleanCard = cardNumber.replace(/\D/g, '');
  const cleanExpiry = expiry.trim();
  const cleanCvv = cvv.trim();
  const payload = `${cleanCard}:${cleanExpiry}:${cleanCvv}:${MONO_HASH_SALT}`;
  const encoded = new TextEncoder().encode(payload);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Validate peer-to-peer transfer inputs before touching Firestore. */
export function validateTransferInput(params: {
  senderUid: string;
  recipientUid: string | null;
  balanceUnits: number;
  amountRaw: string;
}): { ok: true; amountUnits: number } | { ok: false; error: string } {
  if (!params.recipientUid) {
    return { ok: false, error: 'Search and select a valid recipient username.' };
  }
  if (params.recipientUid === params.senderUid) {
    return { ok: false, error: 'You cannot send HHX to your own wallet.' };
  }
  const amountUnits = parseAmountToUnits(params.amountRaw);
  if (amountUnits === null) {
    return { ok: false, error: 'Enter a valid HHX amount (up to 2 decimal places).' };
  }
  if (amountUnits > params.balanceUnits) {
    return {
      ok: false,
      error: `Insufficient balance. Available: Ħ ${formatHHX(params.balanceUnits)} HHX.`,
    };
  }
  return { ok: true, amountUnits };
}

/** Validate Mono card charge inputs before touching Firestore. */
export function validateMonoChargeInput(params: {
  cardNumberRaw: string;
  expiryRaw: string;
  cvvRaw: string;
  amountRaw: string;
  ownCardNumber?: string | null;
}):
  | { ok: true; cardNumber: string; expiry: string; cvv: string; amountUnits: number }
  | { ok: false; error: string } {
  const cardNumber = params.cardNumberRaw.replace(/\D/g, '');
  if (!CARD_NUMBER_REGEX.test(cardNumber) || !isValidLuhn(cardNumber)) {
    return { ok: false, error: 'Enter a valid 16-digit Mono card number.' };
  }
  if (params.ownCardNumber && cardNumber === params.ownCardNumber) {
    return { ok: false, error: 'Use another user’s Mono card to add HHX to your wallet.' };
  }
  const expiry = params.expiryRaw.trim();
  if (!EXPIRY_REGEX.test(expiry)) {
    return { ok: false, error: 'Enter expiry in MM/YY format.' };
  }
  if (isCardExpired(expiry)) {
    return { ok: false, error: 'This Mono card has expired.' };
  }
  const cvv = params.cvvRaw.trim();
  if (!CVV_REGEX.test(cvv)) {
    return { ok: false, error: 'Enter the 3-digit CVV security code.' };
  }
  const amountUnits = parseAmountToUnits(params.amountRaw);
  if (amountUnits === null) {
    return { ok: false, error: 'Enter a valid HHX amount to load.' };
  }
  return { ok: true, cardNumber, expiry, cvv, amountUnits };
}

/** Human-friendly relative timestamp formatter for transactions and notifications. */
export function formatTimestamp(value: Date | { toDate?: () => Date } | null | undefined): string {
  if (!value) return 'Just now';
  const date = typeof (value as { toDate?: () => Date }).toDate === 'function'
    ? (value as { toDate: () => Date }).toDate()
    : value instanceof Date
      ? value
      : new Date();
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Calculate quick-percentage amount string from balance (rounded down to integer units). */
export function computePercentAmountString(balanceUnits: number, percent: number): string {
  if (balanceUnits <= 0 || percent <= 0) return '0.00';
  const units = Math.floor((balanceUnits * percent) / 100);
  return (units / HHX_UNITS_PER_COIN).toFixed(2);
}

export type DisplayCurrency =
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

export const HHX_TO_USD_RATE = 0.78;
export const HHX_TO_USD_CENTS = 78;

export interface LegalCurrencyMeta {
  code: DisplayCurrency;
  symbol: string;
  name: string;
  flag: string;
  fxRateX100: number; // reference units per 1.00 USD multiplied by 100 (matches firestore.rules)
  decimals: 0 | 2;
}

export const LEGAL_CURRENCIES: Record<DisplayCurrency, LegalCurrencyMeta> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', flag: 'US', fxRateX100: 100, decimals: 2 },
  PKR: { code: 'PKR', symbol: '₨', name: 'Pakistani Rupee', flag: 'PK', fxRateX100: 27850, decimals: 2 },
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', flag: 'IN', fxRateX100: 8350, decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', flag: 'EU', fxRateX100: 92, decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', flag: 'GB', fxRateX100: 79, decimals: 2 },
  AED: { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', flag: 'AE', fxRateX100: 367, decimals: 2 },
  SAR: { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', flag: 'SA', fxRateX100: 375, decimals: 2 },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', flag: 'CA', fxRateX100: 137, decimals: 2 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', flag: 'AU', fxRateX100: 152, decimals: 2 },
  JPY: { code: 'JPY', symbol: '¥', name: 'Japanese Yen', flag: 'JP', fxRateX100: 15400, decimals: 0 },
};

export const LEGAL_CURRENCY_LIST: LegalCurrencyMeta[] = Object.values(LEGAL_CURRENCIES);

/** Exact integer conversion matching Firestore Rules: floor((hhxUnits * 78 * fxRateX100) / 10000). */
export function convertHHXToLegalMinor(hhxUnits: number, currency: DisplayCurrency): number {
  const safeUnits = Number.isFinite(hhxUnits) && hhxUnits > 0 ? Math.trunc(hhxUnits) : 0;
  const meta = LEGAL_CURRENCIES[currency];
  return Math.floor((safeUnits * HHX_TO_USD_CENTS * meta.fxRateX100) / 10000);
}

/** Compute an exact Legal Wallet debit + HHX credit pair that satisfies Firestore's isExactConversionDelta rule. */
export function computeLegalTransferPair(
  desiredLegalMinor: number,
  maxLegalBalanceMinor: number,
  currency: DisplayCurrency
): { hhxUnits: number; exactLegalMinor: number } | null {
  if (!Number.isFinite(desiredLegalMinor) || desiredLegalMinor <= 0) return null;
  const meta = LEGAL_CURRENCIES[currency];
  const denom = HHX_TO_USD_CENTS * meta.fxRateX100;
  if (denom <= 0) return null;

  let hhxUnits = Math.floor((Math.trunc(desiredLegalMinor) * 10000) / denom);
  if (hhxUnits <= 0) {
    hhxUnits = 1;
  }
  let exactLegalMinor = convertHHXToLegalMinor(hhxUnits, currency);
  // Step up once if floor undershot and stays within balance
  if (exactLegalMinor < desiredLegalMinor) {
    const upUnits = hhxUnits + 1;
    const upLegal = convertHHXToLegalMinor(upUnits, currency);
    if (upLegal <= maxLegalBalanceMinor && upLegal <= desiredLegalMinor) {
      hhxUnits = upUnits;
      exactLegalMinor = upLegal;
    }
  }
  // Ensure we never exceed available balance
  while (hhxUnits > 0 && exactLegalMinor > maxLegalBalanceMinor) {
    hhxUnits -= 1;
    exactLegalMinor = convertHHXToLegalMinor(hhxUnits, currency);
  }
  if (hhxUnits <= 0 || exactLegalMinor <= 0 || exactLegalMinor > maxLegalBalanceMinor) {
    return null;
  }
  return { hhxUnits, exactLegalMinor };
}

/** Value of exactly 1.00 HHX Coin in a target Legal currency. */
export function getOneHHXRate(currency: DisplayCurrency): number {
  const meta = LEGAL_CURRENCIES[currency];
  return (HHX_TO_USD_CENTS * meta.fxRateX100) / 10000;
}

/** Format Legal Wallet minor units (100 = 1.00 unit) for display. */
export function formatLegalAmount(minorUnits: number, currency: DisplayCurrency): string {
  const safe = Number.isFinite(minorUnits) ? Math.trunc(minorUnits) : 0;
  const meta = LEGAL_CURRENCIES[currency];
  const value = safe / 100;
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: meta.decimals,
    maximumFractionDigits: meta.decimals,
  });
  return `${meta.symbol}${formatted}`;
}

export const CURRENCY_META: Record<DisplayCurrency, { symbol: string; label: string; ratePerHHX: number }> = {
  USD: { symbol: '$', label: 'USD', ratePerHHX: getOneHHXRate('USD') },
  PKR: { symbol: '₨', label: 'PKR', ratePerHHX: getOneHHXRate('PKR') },
  INR: { symbol: '₹', label: 'INR', ratePerHHX: getOneHHXRate('INR') },
  EUR: { symbol: '€', label: 'EUR', ratePerHHX: getOneHHXRate('EUR') },
  GBP: { symbol: '£', label: 'GBP', ratePerHHX: getOneHHXRate('GBP') },
  AED: { symbol: 'د.إ', label: 'AED', ratePerHHX: getOneHHXRate('AED') },
  SAR: { symbol: '﷼', label: 'SAR', ratePerHHX: getOneHHXRate('SAR') },
  CAD: { symbol: 'C$', label: 'CAD', ratePerHHX: getOneHHXRate('CAD') },
  AUD: { symbol: 'A$', label: 'AUD', ratePerHHX: getOneHHXRate('AUD') },
  JPY: { symbol: '¥', label: 'JPY', ratePerHHX: getOneHHXRate('JPY') },
};

/** Validate HHX -> Legal Wallet conversion inputs before atomic Firestore write. */
export function validateConversionInput(params: {
  balanceUnits: number;
  amountRaw: string;
  currency: DisplayCurrency;
}): { ok: true; amountUnits: number; legalDeltaMinor: number } | { ok: false; error: string } {
  const amountUnits = parseAmountToUnits(params.amountRaw);
  if (amountUnits === null) {
    return { ok: false, error: 'Enter a valid HHX amount.' };
  }
  if (amountUnits > params.balanceUnits) {
    return { ok: false, error: `Insufficient balance: Ħ ${formatHHX(params.balanceUnits)}` };
  }
  const legalDeltaMinor = convertHHXToLegalMinor(amountUnits, params.currency);
  if (legalDeltaMinor <= 0) {
    return { ok: false, error: 'Amount too small to convert.' };
  }
  return { ok: true, amountUnits, legalDeltaMinor };
}

export function formatFiat(units: number, currency: DisplayCurrency): string {
  const safe = Number.isFinite(units) ? Math.trunc(units) : 0;
  const meta = CURRENCY_META[currency];
  const converted = (safe / HHX_UNITS_PER_COIN) * meta.ratePerHHX;
  const formatted = converted.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${meta.symbol}${formatted}`;
}

export const PIN_REGEX = /^[0-9]{4}$/;

export function isValidPin(pin: string): boolean {
  return PIN_REGEX.test(pin.trim());
}

/** Hash a 4-digit security PIN with salted SHA-256 so plaintext PIN is never stored locally. */
export async function hashSecurityPin(pin: string, uid: string): Promise<string> {
  const payload = `H7SKER_PIN_V1:${uid}:${pin.trim()}`;
  const encoded = new TextEncoder().encode(payload);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface LedgerPointLike {
  txId: string;
  senderUid: string;
  recipientUid: string;
  amountUnits: number;
  createdAt: Date | { toMillis?: () => number; toDate?: () => Date } | null | undefined;
}

export interface BalanceSeriesPoint {
  label: string;
  balanceUnits: number;
}

function getTxMillis(val: LedgerPointLike['createdAt']): number {
  if (!val) return Date.now();
  if (val instanceof Date) return val.getTime();
  if (typeof val.toMillis === 'function') return val.toMillis();
  if (typeof val.toDate === 'function') return val.toDate().getTime();
  return Date.now();
}

/** Derive a real chronological HHX balance curve from actual user transactions (no synthetic data). */
export function buildBalanceSeries(
  transactions: LedgerPointLike[],
  currentUid: string,
  currentBalanceUnits: number,
  windowDays: 7 | 30 | 365 = 30
): BalanceSeriesPoint[] {
  const nowMs = Date.now();
  const cutoffMs = nowMs - windowDays * 86_400_000;

  const sortedDesc = [...transactions].sort((a, b) => getTxMillis(b.createdAt) - getTxMillis(a.createdAt));

  let running = currentBalanceUnits;
  const points: { ms: number; balanceUnits: number }[] = [{ ms: nowMs, balanceUnits: running }];

  for (const tx of sortedDesc) {
    const ms = getTxMillis(tx.createdAt);
    if (ms < cutoffMs) break;
    const delta = tx.recipientUid === currentUid ? tx.amountUnits : -tx.amountUnits;
    running = Math.max(0, running - delta);
    points.push({ ms, balanceUnits: running });
  }

  // If no transactions in window, show flat current baseline with 2 clean anchor points
  if (points.length === 1) {
    return [
      { label: `${windowDays === 365 ? 'Start' : `${windowDays}d ago`}`, balanceUnits: currentBalanceUnits },
      { label: 'Now', balanceUnits: currentBalanceUnits },
    ];
  }

  points.reverse();
  return points.map((p, idx) => {
    const d = new Date(p.ms);
    const label =
      idx === points.length - 1
        ? 'Now'
        : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { label, balanceUnits: p.balanceUnits };
  });
}

export interface RecentContact {
  uid: string;
  username: string;
  initials: string;
  lastAmountUnits: number;
}

/** Extract up to 8 unique recent transfer counterparties from real transactions for Quick Send. */
export function extractRecentContacts(
  transactions: Array<{
    type: string;
    senderUid: string;
    senderUsername: string;
    recipientUid: string;
    recipientUsername: string;
    amountUnits: number;
  }>,
  currentUid: string
): RecentContact[] {
  const seen = new Set<string>();
  const contacts: RecentContact[] = [];

  for (const tx of transactions) {
    if (tx.type !== 'transfer') continue;
    const isIncoming = tx.recipientUid === currentUid;
    const otherUid = isIncoming ? tx.senderUid : tx.recipientUid;
    const otherUsername = isIncoming ? tx.senderUsername : tx.recipientUsername;
    if (!otherUid || otherUid === currentUid || otherUid === 'system_redeem' || seen.has(otherUid)) {
      continue;
    }
    seen.add(otherUid);
    contacts.push({
      uid: otherUid,
      username: otherUsername,
      initials: getInitials(otherUsername, otherUsername),
      lastAmountUnits: tx.amountUnits,
    });
    if (contacts.length >= 8) break;
  }

  return contacts;
}

function escapeCSV(field: string): string {
  if (/[",\n\r]/.test(field)) {
    return `"${field.replace(/"/g, '""')}"`;
  }
  return field;
}

/** Serialize real transaction history into an RFC-4180 CSV string for user export. */
export function serializeTransactionsCSV(
  transactions: Array<{
    txId: string;
    type: string;
    senderUsername: string;
    recipientUid: string;
    recipientUsername: string;
    amountUnits: number;
    note: string;
    redeemCode: string;
    cardLast4: string;
    createdAt: Date | { toDate?: () => Date } | null | undefined;
  }>,
  currentUid: string
): string {
  const header = ['Tx ID', 'Direction', 'Type', 'From', 'To', 'Amount (HHX)', 'Note', 'Code/Card', 'Date'].join(',');
  const rows = transactions.map((tx) => {
    const isIncoming = tx.recipientUid === currentUid;
    const date =
      tx.createdAt && typeof (tx.createdAt as { toDate?: () => Date }).toDate === 'function'
        ? (tx.createdAt as { toDate: () => Date }).toDate().toISOString()
        : tx.createdAt instanceof Date
          ? tx.createdAt.toISOString()
          : '';
    return [
      escapeCSV(tx.txId),
      isIncoming ? 'IN' : 'OUT',
      escapeCSV(tx.type),
      escapeCSV(`@${tx.senderUsername}`),
      escapeCSV(`@${tx.recipientUsername}`),
      `${isIncoming ? '+' : '-'}${formatHHX(tx.amountUnits)}`,
      escapeCSV(tx.note),
      escapeCSV(tx.redeemCode || (tx.cardLast4 ? `MONO-${tx.cardLast4}` : '')),
      escapeCSV(date),
    ].join(',');
  });
  return [header, ...rows].join('\n');
}

