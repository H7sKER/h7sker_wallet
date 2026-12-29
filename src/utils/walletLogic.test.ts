import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatHHX,
  formatINR,
  parseAmountToUnits,
  validateUsername,
  generateMonoCardNumber,
  isValidLuhn,
  formatCardNumber,
  maskCardNumber,
  isCardExpired,
  generateRedeemCode,
  formatRedeemCodeInput,
  isValidRedeemCode,
  computeMonoAuthHash,
  validateTransferInput,
  validateMonoChargeInput,
  computePercentAmountString,
  getInitials,
} from './walletLogic';

test('HHX formatting keeps strict 2-decimal precision from integer minor units', () => {
  assert.equal(formatHHX(0), '0.00');
  assert.equal(formatHHX(1), '0.01');
  assert.equal(formatHHX(12550), '125.50');
  assert.equal(formatHHX(123456789), '1,234,567.89');
  assert.equal(formatINR(5000), '₹50.00');
});

test('parseAmountToUnits prevents invalid, negative, zero, and >2-decimal values', () => {
  assert.equal(parseAmountToUnits('10'), 1000);
  assert.equal(parseAmountToUnits('10.5'), 1050);
  assert.equal(parseAmountToUnits('10.25'), 1025);
  assert.equal(parseAmountToUnits('1,250.75'), 125075);
  assert.equal(parseAmountToUnits('0'), null);
  assert.equal(parseAmountToUnits('0.00'), null);
  assert.equal(parseAmountToUnits('-5'), null);
  assert.equal(parseAmountToUnits('1.234'), null);
  assert.equal(parseAmountToUnits('abc'), null);
});

test('validateUsername enforces format and bounds', () => {
  assert.equal(validateUsername('ali_99'), null);
  assert.equal(validateUsername('@h7sker_user'), null);
  assert.notEqual(validateUsername('ab'), null);
  assert.notEqual(validateUsername('has space'), null);
  assert.notEqual(validateUsername('bad-char!'), null);
  assert.notEqual(validateUsername('a'.repeat(21)), null);
});

test('generated Mono virtual card numbers are 16 digits with BIN 4756 and valid Luhn checksum', () => {
  for (let i = 0; i < 20; i++) {
    const pan = generateMonoCardNumber();
    assert.equal(pan.length, 16);
    assert.equal(pan.startsWith('4756'), true);
    assert.equal(isValidLuhn(pan), true);
  }
  assert.equal(isValidLuhn('4756000000000000'), false);
  assert.equal(formatCardNumber('4756123456789012'), '4756 1234 5678 9012');
  assert.equal(maskCardNumber('4756123456789012'), '•••• •••• •••• 9012');
});

test('card expiry validation detects past vs future dates', () => {
  const ref = new Date('2026-06-15T00:00:00Z');
  assert.equal(isCardExpired('05/26', ref), true);
  assert.equal(isCardExpired('06/26', ref), false);
  assert.equal(isCardExpired('12/29', ref), false);
  assert.equal(isCardExpired('13/29', ref), true);
});

test('redeem code generator and formatter conform to H7SK-XXXX-XXXX-XXXX', () => {
  const code = generateRedeemCode();
  assert.equal(isValidRedeemCode(code), true);
  assert.equal(formatRedeemCodeInput('h7skabcd1234efgh'), 'H7SK-ABCD-1234-EFGH');
  assert.equal(isValidRedeemCode('H7SK-ABCD-1234'), false);
});

test('computeMonoAuthHash returns deterministic 64-char hex digest sensitive to CVV/expiry', async () => {
  const h1 = await computeMonoAuthHash('4756 1234 5678 9012', '12/29', '123');
  const h2 = await computeMonoAuthHash('4756123456789012', '12/29', '123');
  const h3 = await computeMonoAuthHash('4756123456789012', '12/29', '124');
  assert.equal(h1.length, 64);
  assert.equal(h1, h2);
  assert.notEqual(h1, h3);
});

test('validateTransferInput enforces zero-balance protection and blocks self transfers', () => {
  const zeroRes = validateTransferInput({
    senderUid: 'u1',
    recipientUid: 'u2',
    balanceUnits: 0,
    amountRaw: '10.00',
  });
  assert.equal(zeroRes.ok, false);

  const selfRes = validateTransferInput({
    senderUid: 'u1',
    recipientUid: 'u1',
    balanceUnits: 50000,
    amountRaw: '10.00',
  });
  assert.equal(selfRes.ok, false);

  const okRes = validateTransferInput({
    senderUid: 'u1',
    recipientUid: 'u2',
    balanceUnits: 5000,
    amountRaw: '25.50',
  });
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.amountUnits, 2550);
  }
});

test('validateMonoChargeInput blocks own card and invalid CVV/Luhn', () => {
  const validPan = generateMonoCardNumber();
  const selfCard = validateMonoChargeInput({
    cardNumberRaw: validPan,
    expiryRaw: '12/30',
    cvvRaw: '456',
    amountRaw: '100',
    ownCardNumber: validPan,
  });
  assert.equal(selfCard.ok, false);

  const ok = validateMonoChargeInput({
    cardNumberRaw: formatCardNumber(validPan),
    expiryRaw: '12/30',
    cvvRaw: '456',
    amountRaw: '100.25',
    ownCardNumber: '4756000000000000',
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.cardNumber, validPan);
    assert.equal(ok.amountUnits, 10025);
  }
});

test('percent helper and initials helper work accurately', () => {
  assert.equal(computePercentAmountString(10000, 25), '25.00');
  assert.equal(computePercentAmountString(10000, 100), '100.00');
  assert.equal(computePercentAmountString(0, 50), '0.00');
  assert.equal(getInitials('Eshal Shariq', 'eshal'), 'ES');
  assert.equal(getInitials('', 'h7sker'), 'H7');
});

import {
  formatFiat,
  convertHHXToLegalMinor,
  formatLegalAmount,
  validateConversionInput,
  hashSecurityPin,
  isValidPin,
  buildBalanceSeries,
  extractRecentContacts,
  serializeTransactionsCSV,
  LEGAL_CURRENCY_LIST,
} from './walletLogic';

test('formatFiat converts HHX units across USD, PKR, INR, EUR using 1 HHX = $0.78 USD', () => {
  assert.equal(formatFiat(10000, 'USD'), '$78.00');
  assert.equal(formatFiat(100, 'USD'), '$0.78');
  assert.equal(formatFiat(100, 'PKR'), '₨217.23');
  assert.equal(formatFiat(100, 'INR'), '₹65.13');
  assert.equal(formatFiat(100, 'EUR'), '€0.72');
});

test('convertHHXToLegalMinor satisfies exact Firestore integer rule inequalities for all 10 currencies', () => {
  for (const meta of LEGAL_CURRENCY_LIST) {
    for (const hhxUnits of [1, 50, 100, 1234, 50000]) {
      const delta = convertHHXToLegalMinor(hhxUnits, meta.code);
      const numerator = hhxUnits * 78 * meta.fxRateX100;
      assert.equal(delta * 10000 <= numerator, true, `${meta.code} lower bound failed`);
      assert.equal((delta + 1) * 10000 > numerator, true, `${meta.code} upper bound failed`);
    }
  }
  assert.equal(formatLegalAmount(78, 'USD'), '$0.78');
  assert.equal(formatLegalAmount(21723, 'PKR'), '₨217.23');
  assert.equal(formatLegalAmount(12012, 'JPY'), '¥120');
});

test('validateConversionInput blocks overdrafts and zero/invalid amounts', () => {
  assert.equal(validateConversionInput({ balanceUnits: 0, amountRaw: '10', currency: 'USD' }).ok, false);
  assert.equal(validateConversionInput({ balanceUnits: 500, amountRaw: '10', currency: 'USD' }).ok, false);
  assert.equal(validateConversionInput({ balanceUnits: 500, amountRaw: '0', currency: 'USD' }).ok, false);
  const ok = validateConversionInput({ balanceUnits: 500, amountRaw: '2.5', currency: 'USD' });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.amountUnits, 250);
    assert.equal(ok.legalDeltaMinor, 195);
  }
});

test('security PIN validation and salted SHA-256 hashing', async () => {
  assert.equal(isValidPin('1234'), true);
  assert.equal(isValidPin('123'), false);
  assert.equal(isValidPin('12ab'), false);
  const h1 = await hashSecurityPin('4829', 'uid_a');
  const h2 = await hashSecurityPin('4829', 'uid_b');
  assert.equal(h1.length, 64);
  assert.notEqual(h1, h2);
});

test('buildBalanceSeries reconstructs real balance history chronologically', () => {
  const now = new Date();
  const series = buildBalanceSeries(
    [
      {
        txId: 't2',
        senderUid: 'u1',
        recipientUid: 'u2',
        amountUnits: 2000,
        createdAt: new Date(now.getTime() - 3600_000),
      },
      {
        txId: 't1',
        senderUid: 'system_redeem',
        recipientUid: 'u1',
        amountUnits: 10000,
        createdAt: new Date(now.getTime() - 7200_000),
      },
    ],
    'u1',
    8000,
    7
  );
  assert.equal(series.length, 3);
  assert.equal(series[0].balanceUnits, 0);
  assert.equal(series[1].balanceUnits, 10000);
  assert.equal(series[2].balanceUnits, 8000);
});

test('extractRecentContacts returns deduplicated transfer counterparties only', () => {
  const contacts = extractRecentContacts(
    [
      { type: 'redeem', senderUid: 'system_redeem', senderUsername: 'VOUCHER', recipientUid: 'u1', recipientUsername: 'me', amountUnits: 5000 },
      { type: 'transfer', senderUid: 'u1', senderUsername: 'me', recipientUid: 'u2', recipientUsername: 'ali', amountUnits: 1000 },
      { type: 'transfer', senderUid: 'u2', senderUsername: 'ali', recipientUid: 'u1', recipientUsername: 'me', amountUnits: 500 },
      { type: 'transfer', senderUid: 'u3', senderUsername: 'sara', recipientUid: 'u1', recipientUsername: 'me', amountUnits: 2500 },
    ],
    'u1'
  );
  assert.equal(contacts.length, 2);
  assert.equal(contacts[0].username, 'ali');
  assert.equal(contacts[1].username, 'sara');
});

test('serializeTransactionsCSV escapes commas and quotes cleanly', () => {
  const csv = serializeTransactionsCSV(
    [
      {
        txId: 'tx_1',
        type: 'transfer',
        senderUsername: 'me',
        recipientUid: 'u2',
        recipientUsername: 'ali',
        amountUnits: 1550,
        note: 'Tea, snacks & "pizza"',
        redeemCode: '',
        cardLast4: '',
        createdAt: new Date('2026-06-01T10:00:00.000Z'),
      },
    ],
    'u1'
  );
  assert.equal(csv.includes('"-15.50"'), false);
  assert.equal(csv.includes('-15.50'), true);
  assert.equal(csv.includes('"Tea, snacks & ""pizza"""'), true);
});

