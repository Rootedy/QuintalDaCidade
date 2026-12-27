import QRCode from 'https://esm.sh/qrcode@1.5.4';
import { db, isFirebaseConfigured } from './firebase-client.js';
import { doc, getDoc } from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js';
import { FALLBACK_SETTINGS } from './fallback-data.js';
import { generatePixPayload } from './pix.js';

const state = {
  settings: { ...FALLBACK_SETTINGS },
};

const els = {
  storeName: document.getElementById('pix-store-name'),
  storeSubtitle: document.getElementById('pix-store-subtitle'),
  pixMissing: document.getElementById('pix-missing'),
  pixContent: document.getElementById('pix-content'),
  amountInput: document.getElementById('pix-amount-input'),
  orderDesc: document.getElementById('pix-order-desc'),
  qrCanvas: document.getElementById('pix-qr-canvas'),
  copyCodeBtn: document.getElementById('copy-code-btn'),
  copyKeyBtn: document.getElementById('copy-key-btn'),
  pixKeyPreview: document.getElementById('pix-key-preview'),
  copyFeedback: document.getElementById('copy-feedback'),
  codeText: document.getElementById('pix-code-text'),
};

async function loadSettings() {
  if (!isFirebaseConfigured()) return;
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (snap.exists()) {
      state.settings = { ...FALLBACK_SETTINGS, ...snap.data() };
    }
  } catch (err) {
    console.error('Erro ao carregar configurações:', err);
  }
}

function readQueryParams() {
  const params = new URLSearchParams(window.location.search);
  const rawAmount = params.get('valor') || params.get('v');
  const desc = params.get('desc');

  if (rawAmount && !Number.isNaN(Number(rawAmount)) && Number(rawAmount) > 0) {
    els.amountInput.value = Number(rawAmount).toFixed(2);
  }
  if (desc) {
    els.orderDesc.textContent = desc;
  }
}

async function renderPix() {
  const s = state.settings;
  els.storeName.textContent = s.store_name || 'Quintal da Cidade';
  els.storeSubtitle.textContent = `${s.store_subtitle || 'Pizza & Pão Recheado'} • Pão do Vô`;

  const key = String(s.pix_key || '').trim();
  if (!key) {
    els.pixMissing.classList.remove('is-hidden');
    els.pixContent.classList.add('is-hidden');
    return;
  }

  els.pixMissing.classList.add('is-hidden');
  els.pixContent.classList.remove('is-hidden');
  els.pixKeyPreview.textContent = key;

  const amount = Number(els.amountInput.value || 0);
  const payload = generatePixPayload({
    key,
    merchantName: s.pix_merchant_name || s.store_name,
    merchantCity: s.pix_merchant_city || 'FORTALEZA',
    amount,
  });

  els.codeText.value = payload;

  try {
    await QRCode.toCanvas(els.qrCanvas, payload, {
      width: 220,
      margin: 1,
      color: {
        dark: '#141414',
        light: '#ffffff',
      },
    });
  } catch (err) {
    console.error('Erro ao gerar QR Code:', err);
  }
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    els.copyFeedback.textContent = `${label} copiado! Cole no app do seu banco.`;
  } catch {
    prompt(`Copie o ${label}:`, text);
  }
}

function bindEvents() {
  els.amountInput.addEventListener('input', () => {
    els.copyFeedback.textContent = '';
    renderPix();
  });

  els.copyCodeBtn.addEventListener('click', () => {
    if (els.codeText.value) {
      copyText(els.codeText.value, 'Pix Copia e Cola');
    }
  });

  els.copyKeyBtn.addEventListener('click', () => {
    const key = String(state.settings.pix_key || '').trim();
    if (key) {
      copyText(key, 'Chave Pix');
    }
  });
}

async function init() {
  readQueryParams();
  bindEvents();
  await loadSettings();
  await renderPix();
}

init();
