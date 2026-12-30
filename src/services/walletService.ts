import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  LegalCurrency,
  LegalWalletDoc,
  MonoCardDoc,
  PrivateMonoCardDoc,
  PublicProfileDoc,
  RedeemCodeDoc,
  TransactionDoc,
  UserDoc,
  WalletDoc,
} from '../types/wallet';
import {
  ADMIN_EMAIL,
  computeLegalTransferPair,
  computeMonoAuthHash,
  convertHHXToLegalMinor,
  DEFAULT_CARD_DAILY_LIMIT_UNITS,
  formatHHX,
  formatLegalAmount,
  formatRedeemCodeInput,
  generateCardCVV,
  generateCardExpiry,
  generateDocId,
  generateMonoCardNumber,
  generateRedeemCode,
  getInitials,
  isValidRedeemCode,
  normalizeUsername,
  validateUsername,
} from '../utils/walletLogic';

/** Check whether the current user has admin privileges (email match + verified, or admins/{uid} doc). */
export async function checkIsAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified) return false;
  if (email && email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

/** Complete initial onboarding: reserves unique username, creates user/profile/wallet (STRICTLY 0.00 HHX), and issues virtual Mono card. */
export async function createWalletAccount(params: {
  uid: string;
  email: string;
  displayName: string;
  rawUsername: string;
}): Promise<{
  user: UserDoc;
  wallet: WalletDoc;
  privateCard: PrivateMonoCardDoc;
}> {
  const cleanUsername = normalizeUsername(params.rawUsername);
  const usernameErr = validateUsername(cleanUsername);
  if (usernameErr) {
    throw new Error(usernameErr);
  }
  const usernameLower = cleanUsername.toLowerCase();
  const displayName = params.displayName.trim().slice(0, 60) || cleanUsername;
  const initials = getInitials(displayName, cleanUsername);

  // Generate unique Luhn-valid Mono virtual card
  const cardNumber = generateMonoCardNumber();
  const expiry = generateCardExpiry(4);
  const cvv = generateCardCVV();
  const authHash = await computeMonoAuthHash(cardNumber, expiry, cvv);

  const userRef = doc(db, 'users', params.uid);
  const profileRef = doc(db, 'public_profiles', params.uid);
  const usernameRef = doc(db, 'usernames', usernameLower);
  const walletRef = doc(db, 'wallets', params.uid);
  const monoCardRef = doc(db, 'mono_cards', cardNumber);
  const privateCardRef = doc(db, 'users', params.uid, 'private_cards', cardNumber);

  try {
    await runTransaction(db, async (tx) => {
      const existingUsername = await tx.get(usernameRef);
      if (existingUsername.exists()) {
        throw new Error(`@${cleanUsername} is already taken. Try another username.`);
      }
      const existingCard = await tx.get(monoCardRef);
      if (existingCard.exists()) {
        throw new Error('Could not assign a unique Mono card. Please submit again.');
      }

      const now = serverTimestamp();
      tx.set(usernameRef, {
        uid: params.uid,
        username: cleanUsername,
        usernameLower,
        displayName,
        initials,
        createdAt: now,
      });

      tx.set(userRef, {
        uid: params.uid,
        email: params.email,
        displayName,
        username: cleanUsername,
        usernameLower,
        primaryCardNumber: cardNumber,
        createdAt: now,
        updatedAt: now,
      });

      tx.set(profileRef, {
        uid: params.uid,
        username: cleanUsername,
        usernameLower,
        displayName,
        initials,
        createdAt: now,
        updatedAt: now,
      });

      // STRICTLY 0.00 HHX (0 integer units) starting balance
      tx.set(walletRef, {
        uid: params.uid,
        username: cleanUsername,
        balanceUnits: 0,
        totalSentUnits: 0,
        totalReceivedUnits: 0,
        lastTxId: '',
        createdAt: now,
        updatedAt: now,
      });

      tx.set(monoCardRef, {
        cardNumber,
        uid: params.uid,
        holderUsername: cleanUsername,
        holderInitials: initials,
        authHash,
        frozen: false,
        dailyLimitUnits: DEFAULT_CARD_DAILY_LIMIT_UNITS,
        createdAt: now,
        updatedAt: now,
      });

      tx.set(privateCardRef, {
        cardNumber,
        uid: params.uid,
        holderName: displayName,
        expiry,
        cvv,
        frozen: false,
        dailyLimitUnits: DEFAULT_CARD_DAILY_LIMIT_UNITS,
        createdAt: now,
        updatedAt: now,
      });
    });

    const [userSnap, walletSnap, cardSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(walletRef),
      getDoc(privateCardRef),
    ]);

    return {
      user: userSnap.data() as UserDoc,
      wallet: walletSnap.data() as WalletDoc,
      privateCard: cardSnap.data() as PrivateMonoCardDoc,
    };
  } catch (err) {
    if (err instanceof Error && (err.message.includes('already taken') || err.message.includes('Username') || err.message.includes('Mono card'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'users/' + params.uid);
  }
}

/** Search public non-PII user profiles by username prefix. */
export async function searchUsersByUsername(
  queryRaw: string,
  excludeUid: string
): Promise<PublicProfileDoc[]> {
  const prefix = normalizeUsername(queryRaw).toLowerCase();
  try {
    const colRef = collection(db, 'public_profiles');
    const q = query(
      colRef,
      where('usernameLower', '>=', prefix),
      where('usernameLower', '<=', `${prefix}\uf8ff`),
      limit(10)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as PublicProfileDoc)
      .filter((p) => p.uid !== excludeUid);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'public_profiles');
  }
}

/** Exact username lookup used after scanning a QR code from another phone. */
export async function lookupUserByExactUsername(
  rawUsername: string
): Promise<PublicProfileDoc | null> {
  const clean = normalizeUsername(rawUsername);
  if (validateUsername(clean)) return null;
  try {
    const lockSnap = await getDoc(doc(db, 'usernames', clean.toLowerCase()));
    if (!lockSnap.exists()) return null;
    const lock = lockSnap.data() as {
      uid: string;
      username: string;
      usernameLower: string;
      displayName: string;
      initials: string;
      createdAt: Timestamp;
    };
    return {
      uid: lock.uid,
      username: lock.username,
      usernameLower: lock.usernameLower,
      displayName: lock.displayName,
      initials: lock.initials,
      createdAt: lock.createdAt,
      updatedAt: lock.createdAt,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'usernames/' + clean.toLowerCase());
  }
}

/** Fetch user's sent + received transactions (merged & sorted newest first). */
export async function fetchUserTransactions(uid: string): Promise<TransactionDoc[]> {
  try {
    const txCol = collection(db, 'transactions');
    const [sentSnap, recvSnap] = await Promise.all([
      getDocs(query(txCol, where('senderUid', '==', uid), limit(50))),
      getDocs(query(txCol, where('recipientUid', '==', uid), limit(50))),
    ]);

    const map = new Map<string, TransactionDoc>();
    for (const d of sentSnap.docs) {
      const data = d.data() as TransactionDoc;
      map.set(data.txId, data);
    }
    for (const d of recvSnap.docs) {
      const data = d.data() as TransactionDoc;
      map.set(data.txId, data);
    }

    return Array.from(map.values()).sort((a, b) => {
      const at = (a.createdAt as Timestamp | null)?.toMillis?.() ?? 0;
      const bt = (b.createdAt as Timestamp | null)?.toMillis?.() ?? 0;
      return bt - at;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'transactions');
  }
}

/** Atomic peer-to-peer HHX transfer by recipient UID, creating ledger tx + recipient real-time banner notification. */
export async function sendHHXTransfer(params: {
  senderUid: string;
  senderUsername: string;
  recipientUid: string;
  recipientUsername: string;
  amountUnits: number;
  note: string;
}): Promise<{ txId: string }> {
  const txId = generateDocId('tx');
  const notifId = generateDocId('ntf');
  const cleanNote = params.note.trim().slice(0, 160);

  const senderWalletRef = doc(db, 'wallets', params.senderUid);
  const recipientWalletRef = doc(db, 'wallets', params.recipientUid);
  const txRef = doc(db, 'transactions', txId);
  const notifRef = doc(db, 'notifications', notifId);

  try {
    await runTransaction(db, async (tx) => {
      const [senderSnap, recipientSnap] = await Promise.all([
        tx.get(senderWalletRef),
        tx.get(recipientWalletRef),
      ]);

      if (!senderSnap.exists()) throw new Error('Your wallet could not be loaded.');
      if (!recipientSnap.exists()) throw new Error('Recipient wallet not found.');

      const senderWallet = senderSnap.data() as WalletDoc;
      const recipientWallet = recipientSnap.data() as WalletDoc;

      if (senderWallet.balanceUnits < params.amountUnits) {
        throw new Error(`Insufficient balance. Available: Ħ ${formatHHX(senderWallet.balanceUnits)} HHX.`);
      }

      const now = serverTimestamp();

      tx.update(senderWalletRef, {
        balanceUnits: senderWallet.balanceUnits - params.amountUnits,
        totalSentUnits: senderWallet.totalSentUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.update(recipientWalletRef, {
        balanceUnits: recipientWallet.balanceUnits + params.amountUnits,
        totalReceivedUnits: recipientWallet.totalReceivedUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: 'transfer',
        senderUid: params.senderUid,
        senderUsername: params.senderUsername,
        recipientUid: params.recipientUid,
        recipientUsername: recipientWallet.username || params.recipientUsername,
        amountUnits: params.amountUnits,
        note: cleanNote,
        redeemCode: '',
        cardLast4: '',
        createdAt: now,
      });

      tx.set(notifRef, {
        notifId,
        recipientUid: params.recipientUid,
        type: 'received',
        title: `Received Ħ ${formatHHX(params.amountUnits)} HHX`,
        message: cleanNote
          ? `@${params.senderUsername} sent you HHX · "${cleanNote}"`
          : `@${params.senderUsername} sent Ħ ${formatHHX(params.amountUnits)} HHX to your wallet.`,
        amountUnits: params.amountUnits,
        counterpartyUsername: params.senderUsername,
        txId,
        read: false,
        createdAt: now,
      });
    });

    return { txId };
  } catch (err) {
    if (err instanceof Error && (err.message.includes('Insufficient') || err.message.includes('not found'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'transactions/' + txId);
  }
}

/** Preview a Play Store-style redeem voucher before confirming claim. */
export async function previewRedeemCode(rawCode: string): Promise<RedeemCodeDoc> {
  const code = formatRedeemCodeInput(rawCode);
  if (!isValidRedeemCode(code)) {
    throw new Error('Enter a valid code formatted as H7SK-XXXX-XXXX-XXXX.');
  }
  try {
    const snap = await getDoc(doc(db, 'redeem_codes', code));
    if (!snap.exists()) {
      throw new Error('This redeem code does not exist. Double-check the characters and try again.');
    }
    const data = snap.data() as RedeemCodeDoc;
    if (data.status === 'redeemed') {
      throw new Error('This code has already been redeemed.');
    }
    if (data.status === 'revoked') {
      throw new Error('This code has been revoked by an administrator.');
    }
    return data;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('valid code') ||
        err.message.includes('does not exist') ||
        err.message.includes('already been redeemed') ||
        err.message.includes('revoked'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.GET, 'redeem_codes/' + code);
  }
}

/** Play Store-style Redeem Code redemption (atomic active -> redeemed + credit wallet + notification). */
export async function redeemHHXCode(params: {
  uid: string;
  username: string;
  rawCode: string;
}): Promise<{ txId: string; amountUnits: number; code: string }> {
  const code = formatRedeemCodeInput(params.rawCode);
  if (!isValidRedeemCode(code)) {
    throw new Error('Enter a valid code formatted as H7SK-XXXX-XXXX-XXXX.');
  }

  const txId = generateDocId('tx');
  const notifId = generateDocId('ntf');
  const codeRef = doc(db, 'redeem_codes', code);
  const walletRef = doc(db, 'wallets', params.uid);
  const txRef = doc(db, 'transactions', txId);
  const notifRef = doc(db, 'notifications', notifId);

  try {
    let creditedUnits = 0;

    await runTransaction(db, async (tx) => {
      const [codeSnap, walletSnap] = await Promise.all([
        tx.get(codeRef),
        tx.get(walletRef),
      ]);

      if (!codeSnap.exists()) {
        throw new Error('This redeem code does not exist. Check for typos and try again.');
      }
      if (!walletSnap.exists()) {
        throw new Error('Wallet account not found.');
      }

      const codeDoc = codeSnap.data() as RedeemCodeDoc;
      if (codeDoc.status === 'redeemed') {
        throw new Error('This redeem code has already been used.');
      }
      if (codeDoc.status === 'revoked') {
        throw new Error('This redeem code has been revoked by an administrator.');
      }

      const wallet = walletSnap.data() as WalletDoc;
      creditedUnits = codeDoc.amountUnits;
      const now = serverTimestamp();

      tx.update(codeRef, {
        status: 'redeemed',
        redeemedByUid: params.uid,
        redeemedByUsername: params.username,
        updatedAt: now,
      });

      tx.update(walletRef, {
        balanceUnits: wallet.balanceUnits + creditedUnits,
        totalReceivedUnits: wallet.totalReceivedUnits + creditedUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: 'redeem',
        senderUid: 'system_redeem',
        senderUsername: 'H7SKER_VOUCHER',
        recipientUid: params.uid,
        recipientUsername: params.username,
        amountUnits: creditedUnits,
        note: codeDoc.note || 'Redeem code credit',
        redeemCode: code,
        cardLast4: '',
        createdAt: now,
      });

      tx.set(notifRef, {
        notifId,
        recipientUid: params.uid,
        type: 'redeem',
        title: `Redeemed Ħ ${formatHHX(creditedUnits)} HHX`,
        message: `Voucher ${code} added to your wallet balance.`,
        amountUnits: creditedUnits,
        counterpartyUsername: 'H7SKER_VOUCHER',
        txId,
        read: false,
        createdAt: now,
      });
    });

    return { txId, amountUnits: creditedUnits, code };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('does not exist') ||
        err.message.includes('already been used') ||
        err.message.includes('revoked') ||
        err.message.includes('valid code'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'redeem_codes/' + code);
  }
}

/** Charge another user's virtual Mono card atomically using SHA-256 hash proof. */
export async function chargeMonoCard(params: {
  chargerUid: string;
  chargerUsername: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
  amountUnits: number;
  note: string;
}): Promise<{ txId: string; cardOwnerUsername: string; cardLast4: string }> {
  const txId = generateDocId('tx');
  const receiverNotifId = generateDocId('ntf');
  const ownerNotifId = generateDocId('ntf');
  const authHash = await computeMonoAuthHash(params.cardNumber, params.expiry, params.cvv);
  const cardLast4 = params.cardNumber.slice(-4);
  const cleanNote = params.note.trim().slice(0, 160);

  const cardRef = doc(db, 'mono_cards', params.cardNumber);
  const authRef = doc(db, 'mono_authorizations', txId);
  const chargerWalletRef = doc(db, 'wallets', params.chargerUid);
  const txRef = doc(db, 'transactions', txId);
  const receiverNotifRef = doc(db, 'notifications', receiverNotifId);
  const ownerNotifRef = doc(db, 'notifications', ownerNotifId);

  try {
    let ownerUsername = '';

    await runTransaction(db, async (tx) => {
      const cardSnap = await tx.get(cardRef);
      if (!cardSnap.exists()) {
        throw new Error('Mono card not found. Verify the 16-digit card number.');
      }
      const card = cardSnap.data() as MonoCardDoc;
      if (card.uid === params.chargerUid) {
        throw new Error('You cannot load HHX from your own Mono card.');
      }
      if (card.frozen) {
        throw new Error('This Mono card is currently frozen by its owner.');
      }
      if (card.authHash !== authHash) {
        throw new Error('Invalid expiry date or CVV code for this Mono card.');
      }
      if (params.amountUnits > card.dailyLimitUnits) {
        throw new Error(`Amount exceeds this card’s limit of Ħ ${formatHHX(card.dailyLimitUnits)} HHX.`);
      }

      const ownerWalletRef = doc(db, 'wallets', card.uid);
      const [ownerWalletSnap, chargerWalletSnap] = await Promise.all([
        tx.get(ownerWalletRef),
        tx.get(chargerWalletRef),
      ]);

      if (!ownerWalletSnap.exists() || !chargerWalletSnap.exists()) {
        throw new Error('Linked wallet could not be verified.');
      }

      const ownerWallet = ownerWalletSnap.data() as WalletDoc;
      const chargerWallet = chargerWalletSnap.data() as WalletDoc;

      if (ownerWallet.balanceUnits < params.amountUnits) {
        throw new Error('This Mono card has insufficient HHX balance to complete the payment.');
      }

      ownerUsername = card.holderUsername;
      const now = serverTimestamp();

      // Write-only authorization proof validated by Firestore security rules
      tx.set(authRef, {
        txId,
        cardNumber: params.cardNumber,
        authHash,
        chargerUid: params.chargerUid,
        amountUnits: params.amountUnits,
        createdAt: now,
      });

      tx.update(ownerWalletRef, {
        balanceUnits: ownerWallet.balanceUnits - params.amountUnits,
        totalSentUnits: ownerWallet.totalSentUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.update(chargerWalletRef, {
        balanceUnits: chargerWallet.balanceUnits + params.amountUnits,
        totalReceivedUnits: chargerWallet.totalReceivedUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: 'mono_charge',
        senderUid: card.uid,
        senderUsername: card.holderUsername,
        recipientUid: params.chargerUid,
        recipientUsername: params.chargerUsername,
        amountUnits: params.amountUnits,
        note: cleanNote || `Mono Card ••${cardLast4}`,
        redeemCode: '',
        cardLast4,
        createdAt: now,
      });

      tx.set(receiverNotifRef, {
        notifId: receiverNotifId,
        recipientUid: params.chargerUid,
        type: 'mono_received',
        title: `Loaded Ħ ${formatHHX(params.amountUnits)} HHX`,
        message: `Mono card ••${cardLast4} (@${card.holderUsername}) funded your wallet.`,
        amountUnits: params.amountUnits,
        counterpartyUsername: card.holderUsername,
        txId,
        read: false,
        createdAt: now,
      });

      tx.set(ownerNotifRef, {
        notifId: ownerNotifId,
        recipientUid: card.uid,
        type: 'mono_charged',
        title: `Mono Card Charged Ħ ${formatHHX(params.amountUnits)}`,
        message: `@${params.chargerUsername} pulled Ħ ${formatHHX(params.amountUnits)} HHX via card ••${cardLast4}.`,
        amountUnits: params.amountUnits,
        counterpartyUsername: params.chargerUsername,
        txId,
        read: false,
        createdAt: now,
      });
    });

    return { txId, cardOwnerUsername: ownerUsername, cardLast4 };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Mono card') ||
        err.message.includes('frozen') ||
        err.message.includes('Invalid expiry') ||
        err.message.includes('limit') ||
        err.message.includes('insufficient'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'mono_authorizations/' + txId);
  }
}

/** Freeze or unfreeze the owner's Mono virtual card. */
export async function toggleMonoCardFreeze(
  uid: string,
  cardNumber: string,
  frozen: boolean
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'mono_cards', cardNumber), { frozen, updatedAt: now });
    batch.update(doc(db, 'users', uid, 'private_cards', cardNumber), { frozen, updatedAt: now });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'mono_cards/' + cardNumber);
  }
}

/** Regenerate a fresh 3-digit CVV for the owner's Mono virtual card (invalidates old CVV instantly). */
export async function regenerateMonoCardCVV(
  uid: string,
  cardNumber: string,
  expiry: string
): Promise<string> {
  const newCvv = generateCardCVV();
  const newHash = await computeMonoAuthHash(cardNumber, expiry, newCvv);
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'mono_cards', cardNumber), { authHash: newHash, updatedAt: now });
    batch.update(doc(db, 'users', uid, 'private_cards', cardNumber), { cvv: newCvv, updatedAt: now });
    await batch.commit();
    return newCvv;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'mono_cards/' + cardNumber);
  }
}

/** Update per-transaction spending limit on the owner's Mono virtual card. */
export async function updateMonoCardLimit(
  uid: string,
  cardNumber: string,
  dailyLimitUnits: number
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'mono_cards', cardNumber), { dailyLimitUnits, updatedAt: now });
    batch.update(doc(db, 'users', uid, 'private_cards', cardNumber), { dailyLimitUnits, updatedAt: now });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'mono_cards/' + cardNumber);
  }
}

export async function markNotificationRead(notifId: string): Promise<void> {
  try {
    const ref = doc(db, 'notifications', notifId);
    const batch = writeBatch(db);
    batch.update(ref, { read: true });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications/' + notifId);
  }
}

export async function markAllNotificationsRead(notifIds: string[]): Promise<void> {
  if (notifIds.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of notifIds) {
      batch.update(doc(db, 'notifications', id), { read: true });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'notifications');
  }
}

// ======================= LEGAL WALLET & CONVERSION =======================

/** Create the user's optional Legal Fiat Wallet strictly at 0.00 balance in the chosen currency. */
export async function createLegalWallet(
  uid: string,
  currency: LegalCurrency
): Promise<LegalWalletDoc> {
  const ref = doc(db, 'legal_wallets', uid);
  try {
    await runTransaction(db, async (tx) => {
      const existing = await tx.get(ref);
      if (existing.exists()) {
        throw new Error('Legal wallet already exists.');
      }
      const now = serverTimestamp();
      tx.set(ref, {
        uid,
        currency,
        balanceMinor: 0,
        totalConvertedInMinor: 0,
        totalHHXConvertedUnits: 0,
        lastTxId: '',
        createdAt: now,
        updatedAt: now,
      });
    });
    const snap = await getDoc(ref);
    return snap.data() as LegalWalletDoc;
  } catch (err) {
    if (err instanceof Error && err.message.includes('already exists')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'legal_wallets/' + uid);
  }
}

/** Change Legal Wallet currency (allowed by Firestore rules strictly while balanceMinor == 0). */
export async function updateLegalWalletCurrency(
  uid: string,
  currency: LegalCurrency
): Promise<void> {
  const ref = doc(db, 'legal_wallets', uid);
  try {
    const batch = writeBatch(db);
    batch.update(ref, { currency, updatedAt: serverTimestamp() });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'legal_wallets/' + uid);
  }
}

/** Atomic HHX Coin -> Legal Wallet conversion at exact 1 HHX = $0.78 USD reference rate. */
export async function convertHHXToLegal(params: {
  uid: string;
  username: string;
  amountUnits: number;
  currency: LegalCurrency;
}): Promise<{ txId: string; legalDeltaMinor: number; currency: LegalCurrency }> {
  const txId = generateDocId('tx');
  const notifId = generateDocId('ntf');
  const walletRef = doc(db, 'wallets', params.uid);
  const legalRef = doc(db, 'legal_wallets', params.uid);
  const txRef = doc(db, 'transactions', txId);
  const notifRef = doc(db, 'notifications', notifId);

  try {
    let creditedMinor = 0;

    await runTransaction(db, async (tx) => {
      const [walletSnap, legalSnap] = await Promise.all([
        tx.get(walletRef),
        tx.get(legalRef),
      ]);

      if (!walletSnap.exists()) throw new Error('Coin wallet not found.');
      if (!legalSnap.exists()) throw new Error('Create a Legal Wallet in Settings first.');

      const wallet = walletSnap.data() as WalletDoc;
      const legal = legalSnap.data() as LegalWalletDoc;

      if (wallet.balanceUnits < params.amountUnits) {
        throw new Error(`Insufficient balance: Ħ ${formatHHX(wallet.balanceUnits)}`);
      }

      creditedMinor = convertHHXToLegalMinor(params.amountUnits, legal.currency);
      if (creditedMinor <= 0) {
        throw new Error('Amount too small to convert.');
      }

      const now = serverTimestamp();

      tx.update(walletRef, {
        balanceUnits: wallet.balanceUnits - params.amountUnits,
        totalSentUnits: wallet.totalSentUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.update(legalRef, {
        balanceMinor: legal.balanceMinor + creditedMinor,
        totalConvertedInMinor: legal.totalConvertedInMinor + creditedMinor,
        totalHHXConvertedUnits: legal.totalHHXConvertedUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: 'convert',
        senderUid: params.uid,
        senderUsername: params.username,
        recipientUid: params.uid,
        recipientUsername: `${legal.currency}_LEGAL`,
        amountUnits: params.amountUnits,
        note: `Converted to ${formatLegalAmount(creditedMinor, legal.currency)} ${legal.currency}`,
        redeemCode: '',
        cardLast4: '',
        createdAt: now,
      });

      tx.set(notifRef, {
        notifId,
        recipientUid: params.uid,
        type: 'converted',
        title: `Converted ${formatLegalAmount(creditedMinor, legal.currency)}`,
        message: `Ħ ${formatHHX(params.amountUnits)} HHX → ${formatLegalAmount(creditedMinor, legal.currency)} ${legal.currency}`,
        amountUnits: params.amountUnits,
        counterpartyUsername: legal.currency,
        txId,
        read: false,
        createdAt: now,
      });
    });

    return { txId, legalDeltaMinor: creditedMinor, currency: params.currency };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient') ||
        err.message.includes('Legal Wallet') ||
        err.message.includes('too small') ||
        err.message.includes('not found'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'legal_wallets/' + params.uid);
  }
}

/** Atomic transfer FROM the sender's Legal Wallet TO a recipient's HHX Coin Wallet at exact FX rate. */
export async function sendLegalWalletTransfer(params: {
  senderUid: string;
  senderUsername: string;
  recipientUid: string;
  recipientUsername: string;
  desiredLegalMinor: number;
  note: string;
}): Promise<{ txId: string; legalDebitedMinor: number; hhxCreditedUnits: number; currency: LegalCurrency }> {
  const txId = generateDocId('tx');
  const notifId = generateDocId('ntf');
  const cleanNote = params.note.trim().slice(0, 120);

  const senderLegalRef = doc(db, 'legal_wallets', params.senderUid);
  const recipientWalletRef = doc(db, 'wallets', params.recipientUid);
  const txRef = doc(db, 'transactions', txId);
  const notifRef = doc(db, 'notifications', notifId);

  try {
    let legalDebitedMinor = 0;
    let hhxCreditedUnits = 0;
    let currency: LegalCurrency = 'USD';

    await runTransaction(db, async (tx) => {
      const [legalSnap, recipientSnap] = await Promise.all([
        tx.get(senderLegalRef),
        tx.get(recipientWalletRef),
      ]);

      if (!legalSnap.exists()) throw new Error('Create a Legal Wallet in Settings first.');
      if (!recipientSnap.exists()) throw new Error('Recipient wallet not found.');

      const legal = legalSnap.data() as LegalWalletDoc;
      const recipientWallet = recipientSnap.data() as WalletDoc;
      currency = legal.currency;

      const pair = computeLegalTransferPair(params.desiredLegalMinor, legal.balanceMinor, legal.currency);
      if (!pair) {
        throw new Error(`Insufficient ${legal.currency} Legal Wallet balance.`);
      }

      legalDebitedMinor = pair.exactLegalMinor;
      hhxCreditedUnits = pair.hhxUnits;
      const now = serverTimestamp();

      tx.update(senderLegalRef, {
        balanceMinor: legal.balanceMinor - legalDebitedMinor,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.update(recipientWalletRef, {
        balanceUnits: recipientWallet.balanceUnits + hhxCreditedUnits,
        totalReceivedUnits: recipientWallet.totalReceivedUnits + hhxCreditedUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      const formattedFiat = formatLegalAmount(legalDebitedMinor, legal.currency);

      tx.set(txRef, {
        txId,
        type: 'legal_transfer',
        senderUid: params.senderUid,
        senderUsername: params.senderUsername,
        recipientUid: params.recipientUid,
        recipientUsername: recipientWallet.username || params.recipientUsername,
        amountUnits: hhxCreditedUnits,
        note: cleanNote
          ? `[${legal.currency} ${formattedFiat}] ${cleanNote}`.slice(0, 160)
          : `Paid from Legal Wallet (${formattedFiat} ${legal.currency})`,
        redeemCode: '',
        cardLast4: '',
        createdAt: now,
      });

      tx.set(notifRef, {
        notifId,
        recipientUid: params.recipientUid,
        type: 'received',
        title: `Received Ħ ${formatHHX(hhxCreditedUnits)} HHX`,
        message: `@${params.senderUsername} paid you ${formattedFiat} ${legal.currency} via Legal Wallet.`,
        amountUnits: hhxCreditedUnits,
        counterpartyUsername: params.senderUsername,
        txId,
        read: false,
        createdAt: now,
      });
    });

    return { txId, legalDebitedMinor, hhxCreditedUnits, currency };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Insufficient') ||
        err.message.includes('Legal Wallet') ||
        err.message.includes('not found'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'transactions/' + txId);
  }
}

/** Atomic push payment using the sender's own H7SKER Mono virtual card (verified via SHA-256 hash proof). */
export async function payWithOwnMonoCard(params: {
  senderUid: string;
  senderUsername: string;
  recipientUid: string;
  recipientUsername: string;
  cardNumber: string;
  expiry: string;
  cvv: string;
  amountUnits: number;
  note: string;
}): Promise<{ txId: string; cardLast4: string }> {
  const txId = generateDocId('tx');
  const notifId = generateDocId('ntf');
  const cleanNote = params.note.trim().slice(0, 140);
  const cardLast4 = params.cardNumber.slice(-4);
  const authHash = await computeMonoAuthHash(params.cardNumber, params.expiry, params.cvv);

  const cardRef = doc(db, 'mono_cards', params.cardNumber);
  const authRef = doc(db, 'mono_authorizations', txId);
  const senderWalletRef = doc(db, 'wallets', params.senderUid);
  const recipientWalletRef = doc(db, 'wallets', params.recipientUid);
  const txRef = doc(db, 'transactions', txId);
  const notifRef = doc(db, 'notifications', notifId);

  try {
    await runTransaction(db, async (tx) => {
      const [cardSnap, senderSnap, recipientSnap] = await Promise.all([
        tx.get(cardRef),
        tx.get(senderWalletRef),
        tx.get(recipientWalletRef),
      ]);

      if (!cardSnap.exists()) throw new Error('Your Mono card could not be found.');
      const card = cardSnap.data() as MonoCardDoc;
      if (card.uid !== params.senderUid) {
        throw new Error('Selected Mono card does not belong to this account.');
      }
      if (card.frozen) {
        throw new Error('Your Mono card is frozen. Unfreeze it in Mono tab to pay.');
      }
      if (card.authHash !== authHash) {
        throw new Error('Incorrect CVV or expiry for your Mono card.');
      }
      if (params.amountUnits > card.dailyLimitUnits) {
        throw new Error(`Amount exceeds your Mono card limit of Ħ ${formatHHX(card.dailyLimitUnits)} HHX.`);
      }
      if (!senderSnap.exists()) throw new Error('Your wallet could not be loaded.');
      if (!recipientSnap.exists()) throw new Error('Recipient wallet not found.');

      const senderWallet = senderSnap.data() as WalletDoc;
      const recipientWallet = recipientSnap.data() as WalletDoc;

      if (senderWallet.balanceUnits < params.amountUnits) {
        throw new Error(`Insufficient balance. Available: Ħ ${formatHHX(senderWallet.balanceUnits)} HHX.`);
      }

      const now = serverTimestamp();

      tx.set(authRef, {
        txId,
        cardNumber: params.cardNumber,
        authHash,
        chargerUid: params.senderUid,
        amountUnits: params.amountUnits,
        createdAt: now,
      });

      tx.update(senderWalletRef, {
        balanceUnits: senderWallet.balanceUnits - params.amountUnits,
        totalSentUnits: senderWallet.totalSentUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.update(recipientWalletRef, {
        balanceUnits: recipientWallet.balanceUnits + params.amountUnits,
        totalReceivedUnits: recipientWallet.totalReceivedUnits + params.amountUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: 'mono_pay',
        senderUid: params.senderUid,
        senderUsername: params.senderUsername,
        recipientUid: params.recipientUid,
        recipientUsername: recipientWallet.username || params.recipientUsername,
        amountUnits: params.amountUnits,
        note: cleanNote || `Paid via Mono Card ••${cardLast4}`,
        redeemCode: '',
        cardLast4,
        createdAt: now,
      });

      tx.set(notifRef, {
        notifId,
        recipientUid: params.recipientUid,
        type: 'mono_received',
        title: `Paid Ħ ${formatHHX(params.amountUnits)} HHX`,
        message: `@${params.senderUsername} paid you using H7SKER Mono ••${cardLast4}.`,
        amountUnits: params.amountUnits,
        counterpartyUsername: params.senderUsername,
        txId,
        read: false,
        createdAt: now,
      });
    });

    return { txId, cardLast4 };
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes('Mono card') ||
        err.message.includes('frozen') ||
        err.message.includes('Incorrect CVV') ||
        err.message.includes('limit') ||
        err.message.includes('Insufficient') ||
        err.message.includes('not found'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'mono_authorizations/' + txId);
  }
}

// ======================= ADMIN OPERATIONS =======================

export async function adminLoadDashboardData(): Promise<{
  users: UserDoc[];
  wallets: WalletDoc[];
  cards: MonoCardDoc[];
  codes: RedeemCodeDoc[];
  transactions: TransactionDoc[];
}> {
  try {
    const [usersSnap, walletsSnap, cardsSnap, codesSnap, txSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'wallets'), limit(100))),
      getDocs(query(collection(db, 'mono_cards'), limit(100))),
      getDocs(query(collection(db, 'redeem_codes'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(80))),
    ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserDoc),
      wallets: walletsSnap.docs.map((d) => d.data() as WalletDoc),
      cards: cardsSnap.docs.map((d) => d.data() as MonoCardDoc),
      codes: codesSnap.docs.map((d) => d.data() as RedeemCodeDoc),
      transactions: txSnap.docs.map((d) => d.data() as TransactionDoc),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
  }
}

export async function adminGenerateRedeemCodes(params: {
  adminUid: string;
  amountUnits: number;
  count: number;
  note: string;
}): Promise<string[]> {
  const safeCount = Math.max(1, Math.min(10, Math.floor(params.count)));
  const note = params.note.trim().slice(0, 120);
  const generated: string[] = [];

  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();

    for (let i = 0; i < safeCount; i++) {
      let code = generateRedeemCode();
      while (generated.includes(code)) {
        code = generateRedeemCode();
      }
      generated.push(code);

      batch.set(doc(db, 'redeem_codes', code), {
        code,
        amountUnits: params.amountUnits,
        note,
        status: 'active',
        createdByUid: params.adminUid,
        redeemedByUid: '',
        redeemedByUsername: '',
        createdAt: now,
        updatedAt: now,
      });
    }

    await batch.commit();
    return generated;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'redeem_codes');
  }
}

export async function adminRevokeRedeemCode(code: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'redeem_codes', code), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'redeem_codes/' + code);
  }
}

export async function adminAdjustUserWallet(params: {
  adminUid: string;
  adminUsername: string;
  targetUid: string;
  direction: 'credit' | 'debit';
  amountUnits: number;
  reason: string;
}): Promise<string> {
  const txId = generateDocId('tx');
  const notifId = generateDocId('ntf');
  const reason = params.reason.trim().slice(0, 160) || (params.direction === 'credit' ? 'Admin deposit' : 'Admin debit');

  const walletRef = doc(db, 'wallets', params.targetUid);
  const txRef = doc(db, 'transactions', txId);
  const notifRef = doc(db, 'notifications', notifId);

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(walletRef);
      if (!snap.exists()) throw new Error('Target wallet not found.');
      const wallet = snap.data() as WalletDoc;

      if (params.direction === 'debit' && wallet.balanceUnits < params.amountUnits) {
        throw new Error(`User only has Ħ ${formatHHX(wallet.balanceUnits)} HHX available.`);
      }

      const now = serverTimestamp();
      const isCredit = params.direction === 'credit';

      tx.update(walletRef, {
        balanceUnits: isCredit
          ? wallet.balanceUnits + params.amountUnits
          : wallet.balanceUnits - params.amountUnits,
        totalReceivedUnits: isCredit
          ? wallet.totalReceivedUnits + params.amountUnits
          : wallet.totalReceivedUnits,
        totalSentUnits: !isCredit
          ? wallet.totalSentUnits + params.amountUnits
          : wallet.totalSentUnits,
        lastTxId: txId,
        updatedAt: now,
      });

      tx.set(txRef, {
        txId,
        type: isCredit ? 'admin_credit' : 'admin_debit',
        senderUid: isCredit ? params.adminUid : params.targetUid,
        senderUsername: isCredit ? params.adminUsername : wallet.username,
        recipientUid: isCredit ? params.targetUid : params.adminUid,
        recipientUsername: isCredit ? wallet.username : params.adminUsername,
        amountUnits: params.amountUnits,
        note: reason,
        redeemCode: '',
        cardLast4: '',
        createdAt: now,
      });

      tx.set(notifRef, {
        notifId,
        recipientUid: params.targetUid,
        type: isCredit ? 'admin_credit' : 'admin_debit',
        title: isCredit
          ? `Credited Ħ ${formatHHX(params.amountUnits)} HHX`
          : `Debited Ħ ${formatHHX(params.amountUnits)} HHX`,
        message: `Admin adjustment · ${reason}`,
        amountUnits: params.amountUnits,
        counterpartyUsername: params.adminUsername,
        txId,
        read: false,
        createdAt: now,
      });
    });

    return txId;
  } catch (err) {
    if (err instanceof Error && (err.message.includes('only has') || err.message.includes('not found'))) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, 'wallets/' + params.targetUid);
  }
}

export async function adminToggleUserCardFreeze(
  targetUid: string,
  cardNumber: string,
  frozen: boolean
): Promise<void> {
  try {
    const batch = writeBatch(db);
    const now = serverTimestamp();
    batch.update(doc(db, 'mono_cards', cardNumber), { frozen, updatedAt: now });
    batch.update(doc(db, 'users', targetUid, 'private_cards', cardNumber), { frozen, updatedAt: now });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'mono_cards/' + cardNumber);
  }
}
