/**
 * Gera payload oficial Pix Copia e Cola (BR Code / EMV QRCPS-MPM)
 * sem necessidade de backend ou API externa.
 */

function tlv(id, value) {
  const len = String(value.length).padStart(2, '0');
  return `${id}${len}${value}`;
}

function normalizeAscii(text, maxLen) {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

function crc16ccitt(payload) {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function generatePixPayload({
  key,
  merchantName = 'QUINTAL DA CIDADE',
  merchantCity = 'FORTALEZA',
  amount = 0,
  txid = '***',
}) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey) return '';

  const name = normalizeAscii(merchantName, 25) || 'RECEBEDOR';
  const city = normalizeAscii(merchantCity, 15) || 'BRASIL';
  const safeTxid = String(txid || '***').replace(/[^a-zA-Z0-9*]/g, '').slice(0, 25) || '***';

  const merchantAccount = tlv(
    '26',
    tlv('00', 'br.gov.bcb.pix') + tlv('01', cleanKey)
  );

  const numericAmount = Number(amount || 0);
  const amountField = numericAmount > 0 ? tlv('54', numericAmount.toFixed(2)) : '';

  const payloadWithoutCrc =
    tlv('00', '01') +
    merchantAccount +
    tlv('52', '0000') +
    tlv('53', '986') +
    amountField +
    tlv('58', 'BR') +
    tlv('59', name) +
    tlv('60', city) +
    tlv('62', tlv('05', safeTxid)) +
    '6304';

  return payloadWithoutCrc + crc16ccitt(payloadWithoutCrc);
}
