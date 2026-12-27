import { db, isFirebaseConfigured } from './firebase-client.js';
import {
  collection,
  doc,
  getDoc,
  getDocs,
} from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js';
import {
  FALLBACK_SETTINGS,
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
} from './fallback-data.js';
import { generatePixPayload } from './pix.js';

const state = {
  settings: { ...FALLBACK_SETTINGS },
  categories: [],
  products: [],
  activeCategoryId: null,
  activeTag: 'all',
  search: '',
  cart: [],
};

const els = {
  storeName: document.getElementById('store-name'),
  storeSubtitle: document.getElementById('store-subtitle'),
  contactDisplay: document.getElementById('contact-display'),
  headerWaLink: document.getElementById('header-whatsapp-link'),
  addonCreamCheese: document.getElementById('addon-cream-cheese'),
  addonLactoseFree: document.getElementById('addon-lactose-free'),
  categoryTabs: document.getElementById('category-tabs'),
  activeCategoryName: document.getElementById('active-category-name'),
  activeCategorySubtitle: document.getElementById('active-category-subtitle'),
  searchInput: document.getElementById('search-input'),
  filterBtns: document.querySelectorAll('.filter-btn'),
  menuList: document.getElementById('menu-list'),
  cartBar: document.getElementById('cart-bar'),
  cartCount: document.getElementById('cart-count'),
  cartTotal: document.getElementById('cart-total'),
  openCartBtn: document.getElementById('open-cart-btn'),
  cartModal: document.getElementById('cart-modal'),
  closeCartBtn: document.getElementById('close-cart-btn'),
  cartItems: document.getElementById('cart-items'),
  customerName: document.getElementById('customer-name'),
  orderNotes: document.getElementById('order-notes'),
  modalTotal: document.getElementById('modal-total'),
  clearCartBtn: document.getElementById('clear-cart-btn'),
  sendWhatsappBtn: document.getElementById('send-whatsapp-btn'),
  pixBox: document.getElementById('pix-box'),
  copyPixCodeBtn: document.getElementById('copy-pix-code-btn'),
  copyPixKeyBtn: document.getElementById('copy-pix-key-btn'),
  openPixPageLink: document.getElementById('open-pix-page-link'),
  pixFeedback: document.getElementById('pix-feedback'),
};

function escapeHtml(text = '') {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatBRL(value) {
  return Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatPhoneDisplay(waNumber) {
  const digits = String(waNumber || '').replace(/\D/g, '');
  const local = digits.startsWith('55') ? digits.slice(2) : digits;
  if (local.length === 11) {
    return `${local.slice(0, 2)} ${local.slice(2, 7)}-${local.slice(7)}`;
  }
  return local || waNumber;
}

function calculateUnitPrice(basePrice, withCreamCheese, isLactoseFree) {
  let price = Number(basePrice);
  if (withCreamCheese) {
    price += Number(state.settings.cream_cheese_price || 0);
  }
  if (isLactoseFree) {
    const pct = Number(state.settings.lactose_free_percent || 0) / 100;
    price = price * (1 + pct);
  }
  return Number(price.toFixed(2));
}

function applyFallback() {
  state.settings = { ...FALLBACK_SETTINGS };
  state.categories = [...FALLBACK_CATEGORIES];
  state.products = [...FALLBACK_PRODUCTS];
  state.activeCategoryId = state.categories[0]?.id || null;
}

async function loadData() {
  if (!isFirebaseConfigured()) {
    applyFallback();
    return;
  }

  try {
    const [settingsSnap, categoriesSnap, productsSnap] = await Promise.all([
      getDoc(doc(db, 'settings', 'store')),
      getDocs(collection(db, 'categories')),
      getDocs(collection(db, 'products')),
    ]);

    if (settingsSnap.exists()) {
      state.settings = { ...FALLBACK_SETTINGS, ...settingsSnap.data() };
    }

    const categories = categoriesSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((c) => c.is_active !== false)
      .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));

    const products = productsSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => {
        const orderDiff = Number(a.sort_order || 0) - Number(b.sort_order || 0);
        if (orderDiff !== 0) return orderDiff;
        return String(a.code || '').localeCompare(String(b.code || ''));
      });

    if (!categories.length && !products.length) {
      applyFallback();
      return;
    }

    state.categories = categories;
    state.products = products;
    state.activeCategoryId = state.categories[0]?.id || null;
  } catch (err) {
    console.error('Erro ao carregar dados do Firebase:', err);
    applyFallback();
  }
}

function renderHeaderAndSettings() {
  const s = state.settings;
  const wa = String(s.whatsapp_number || '').replace(/\D/g, '');
  els.storeName.textContent = s.store_name;
  els.storeSubtitle.textContent = s.store_subtitle;

  if (wa) {
    const label = s.contact_name
      ? `${s.contact_name} (${formatPhoneDisplay(wa)})`
      : formatPhoneDisplay(wa);
    els.contactDisplay.textContent = label;
    els.headerWaLink.href = `https://wa.me/${wa}`;
    els.headerWaLink.classList.remove('is-hidden');
  } else {
    els.headerWaLink.classList.add('is-hidden');
  }

  els.addonCreamCheese.textContent = `+ ${formatBRL(s.cream_cheese_price)}`;
  els.addonLactoseFree.textContent = `+ ${Number(s.lactose_free_percent)}%`;
}

function renderCategoryTabs() {
  if (state.categories.length <= 1) {
    els.categoryTabs.innerHTML = '';
  } else {
    els.categoryTabs.innerHTML = state.categories
      .map(
        (cat) => `
          <button
            type="button"
            class="cat-tab ${cat.id === state.activeCategoryId ? 'is-active' : ''}"
            data-category-id="${escapeHtml(cat.id)}"
          >
            ${escapeHtml(cat.name)}
          </button>
        `
      )
      .join('');
  }

  const activeCat = state.categories.find((c) => c.id === state.activeCategoryId);
  if (activeCat) {
    els.activeCategoryName.textContent = activeCat.name;
    els.activeCategorySubtitle.textContent = activeCat.subtitle || '';
  }
}

function renderProducts() {
  const query = state.search.trim().toLowerCase();

  const filtered = state.products.filter((item) => {
    if (state.activeCategoryId && item.category_id !== state.activeCategoryId) {
      return false;
    }
    if (state.activeTag !== 'all' && item.tag !== state.activeTag) {
      return false;
    }
    if (query) {
      const hay = `${item.code} ${item.name} ${item.description}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    els.menuList.innerHTML = '<div class="empty-state">Nenhum sabor encontrado para essa busca.</div>';
    return;
  }

  els.menuList.innerHTML = filtered
    .map((item) => {
      const unavailable = !item.is_available;
      return `
        <article class="product-card ${unavailable ? 'is-unavailable' : ''}" data-product-id="${escapeHtml(item.id)}">
          <div>
            <div class="product-top">
              <div>
                ${item.code ? `<span class="product-code">${escapeHtml(item.code)}</span>` : ''}
                <h3 class="product-title">${escapeHtml(item.name)}</h3>
              </div>
              ${item.tag ? `<span class="product-tag">${escapeHtml(item.tag)}</span>` : ''}
            </div>
            ${item.description ? `<p class="product-desc">${escapeHtml(item.description)}</p>` : ''}
          </div>

          ${
            !unavailable
              ? `
            <div class="product-options">
              <label class="option-check">
                <input type="checkbox" class="opt-cream" />
                <span>+ Cream Cheese (${formatBRL(state.settings.cream_cheese_price)})</span>
              </label>
              <label class="option-check">
                <input type="checkbox" class="opt-lactose" />
                <span>Sem Lactose (+${Number(state.settings.lactose_free_percent)}%)</span>
              </label>
            </div>
          `
              : ''
          }

          <div class="product-bottom">
            <strong class="product-price" data-base-price="${Number(item.price)}">${formatBRL(item.price)}</strong>
            <button
              type="button"
              class="btn-add"
              ${unavailable ? 'disabled' : ''}
            >
              ${unavailable ? 'Esgotado' : '+ Adicionar'}
            </button>
          </div>
        </article>
      `;
    })
    .join('');
}

function addToCart(productId, withCreamCheese, isLactoseFree) {
  const product = state.products.find((p) => p.id === productId);
  if (!product || !product.is_available) return;

  const key = `${product.id}|${withCreamCheese ? 1 : 0}|${isLactoseFree ? 1 : 0}`;
  const unitPrice = calculateUnitPrice(product.price, withCreamCheese, isLactoseFree);

  const existing = state.cart.find((c) => c.key === key);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({
      key,
      product,
      withCreamCheese,
      isLactoseFree,
      unitPrice,
      qty: 1,
    });
  }

  updateCartUI();
}

function updateCartUI() {
  const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
  const totalValue = state.cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);

  els.cartCount.textContent = `${totalQty} ${totalQty === 1 ? 'item' : 'itens'}`;
  els.cartTotal.textContent = formatBRL(totalValue);
  els.modalTotal.textContent = formatBRL(totalValue);
  els.cartBar.classList.toggle('is-hidden', totalQty === 0);

  if (!state.cart.length) {
    els.cartItems.innerHTML = '<p class="empty-state">Sua encomenda está vazia.</p>';
  } else {
    els.cartItems.innerHTML = state.cart
      .map((item) => {
        const extras = [];
        if (item.withCreamCheese) extras.push('Com Cream Cheese');
        if (item.isLactoseFree) extras.push('Sem Lactose');
        return `
          <div class="cart-item">
            <div class="cart-item-info">
              <strong>${item.product.code ? `${escapeHtml(item.product.code)} - ` : ''}${escapeHtml(item.product.name)}</strong>
              <small>${extras.length ? extras.join(' • ') : 'Padrão'} • ${formatBRL(item.unitPrice)} cada</small>
            </div>
            <div class="cart-qty">
              <button type="button" class="qty-btn" data-action="dec" data-key="${escapeHtml(item.key)}">-</button>
              <strong>${item.qty}</strong>
              <button type="button" class="qty-btn" data-action="inc" data-key="${escapeHtml(item.key)}">+</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  updateWhatsappLink(totalValue);
  updatePixBox(totalValue);
}

function updatePixBox(totalValue) {
  const hasPix = Boolean(String(state.settings.pix_key || '').trim());
  els.pixBox.classList.toggle('is-hidden', !hasPix || state.cart.length === 0);
  els.pixFeedback.textContent = '';
  if (hasPix) {
    els.copyPixCodeBtn.dataset.amount = String(totalValue.toFixed(2));
    els.openPixPageLink.href = `pix.html?valor=${totalValue.toFixed(2)}`;
  }
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    els.pixFeedback.textContent = `${label} copiado! Cole no app do seu banco.`;
  } catch {
    prompt(`Copie o ${label}:`, text);
  }
}

function updateWhatsappLink(totalValue) {
  const wa = String(state.settings.whatsapp_number || '').replace(/\D/g, '');
  if (!wa) {
    els.sendWhatsappBtn.href = '#';
    els.sendWhatsappBtn.textContent = 'WhatsApp não configurado';
    els.sendWhatsappBtn.classList.add('is-disabled');
    return;
  }

  els.sendWhatsappBtn.textContent = 'Enviar Pedido no WhatsApp';
  els.sendWhatsappBtn.classList.remove('is-disabled');

  const customer = els.customerName.value.trim();
  const notes = els.orderNotes.value.trim();
  const greeting = state.settings.contact_name
    ? `Olá, ${state.settings.contact_name}!`
    : 'Olá!';

  const lines = [
    `${greeting} Gostaria de fazer uma encomenda (${state.settings.store_name}):`,
    '',
  ];

  state.cart.forEach((item) => {
    const extras = [];
    if (item.withCreamCheese) extras.push('+ Cream Cheese');
    if (item.isLactoseFree) extras.push('Sem Lactose');
    const extrasText = extras.length ? ` (${extras.join(', ')})` : '';
    const codeText = item.product.code ? `${item.product.code} - ` : '';
    lines.push(`• ${item.qty}x ${codeText}${item.product.name}${extrasText} — ${formatBRL(item.unitPrice * item.qty)}`);
  });

  lines.push('');
  lines.push(`*Total estimado:* ${formatBRL(totalValue)}`);
  if (customer) lines.push(`*Cliente:* ${customer}`);
  if (notes) lines.push(`*Observações:* ${notes}`);

  const text = encodeURIComponent(lines.join('\n'));
  els.sendWhatsappBtn.href = `https://wa.me/${wa}?text=${text}`;
}

function bindEvents() {
  els.categoryTabs.addEventListener('click', (e) => {
    const btn = e.target.closest('.cat-tab');
    if (!btn) return;
    state.activeCategoryId = btn.dataset.categoryId;
    renderCategoryTabs();
    renderProducts();
  });

  els.searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    renderProducts();
  });

  els.filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      els.filterBtns.forEach((b) => b.classList.remove('is-active'));
      btn.classList.add('is-active');
      state.activeTag = btn.dataset.tag;
      renderProducts();
    });
  });

  els.menuList.addEventListener('change', (e) => {
    if (!e.target.matches('.opt-cream, .opt-lactose')) return;
    const card = e.target.closest('.product-card');
    const priceEl = card.querySelector('.product-price');
    const basePrice = Number(priceEl.dataset.basePrice);
    const cream = card.querySelector('.opt-cream')?.checked || false;
    const lactose = card.querySelector('.opt-lactose')?.checked || false;
    priceEl.textContent = formatBRL(calculateUnitPrice(basePrice, cream, lactose));
  });

  els.menuList.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-add');
    if (!btn || btn.disabled) return;
    const card = btn.closest('.product-card');
    const cream = card.querySelector('.opt-cream')?.checked || false;
    const lactose = card.querySelector('.opt-lactose')?.checked || false;
    addToCart(card.dataset.productId, cream, lactose);
  });

  els.openCartBtn.addEventListener('click', () => {
    els.cartModal.classList.remove('is-hidden');
  });

  els.closeCartBtn.addEventListener('click', () => {
    els.cartModal.classList.add('is-hidden');
  });

  els.cartModal.addEventListener('click', (e) => {
    if (e.target === els.cartModal) {
      els.cartModal.classList.add('is-hidden');
    }
  });

  els.cartItems.addEventListener('click', (e) => {
    const btn = e.target.closest('.qty-btn');
    if (!btn) return;
    const item = state.cart.find((c) => c.key === btn.dataset.key);
    if (!item) return;

    if (btn.dataset.action === 'inc') {
      item.qty += 1;
    } else {
      item.qty -= 1;
      if (item.qty <= 0) {
        state.cart = state.cart.filter((c) => c.key !== item.key);
      }
    }
    updateCartUI();
  });

  els.clearCartBtn.addEventListener('click', () => {
    state.cart = [];
    updateCartUI();
    els.cartModal.classList.add('is-hidden');
  });

  els.customerName.addEventListener('input', () => {
    const totalValue = state.cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    updateWhatsappLink(totalValue);
  });

  els.orderNotes.addEventListener('input', () => {
    const totalValue = state.cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
    updateWhatsappLink(totalValue);
  });

  els.copyPixCodeBtn.addEventListener('click', () => {
    const amount = Number(els.copyPixCodeBtn.dataset.amount || 0);
    const payload = generatePixPayload({
      key: state.settings.pix_key,
      merchantName: state.settings.pix_merchant_name || state.settings.store_name,
      merchantCity: state.settings.pix_merchant_city || 'FORTALEZA',
      amount,
    });
    if (payload) copyText(payload, 'Pix Copia e Cola');
  });

  els.copyPixKeyBtn.addEventListener('click', () => {
    const key = String(state.settings.pix_key || '').trim();
    if (key) copyText(key, 'Chave Pix');
  });
}

async function init() {
  bindEvents();
  await loadData();
  renderHeaderAndSettings();
  renderCategoryTabs();
  renderProducts();
  updateCartUI();
}

init();
