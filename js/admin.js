import { auth, db, isFirebaseConfigured } from './firebase-client.js';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-auth.js';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
} from 'https://www.gstatic.com/firebasejs/11.1.0/firebase-firestore.js';
import {
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
  FALLBACK_SETTINGS,
} from './fallback-data.js';

const state = {
  categories: [],
  products: [],
  settings: null,
};

const els = {
  configWarning: document.getElementById('config-warning'),
  loginView: document.getElementById('login-view'),
  dashboardView: document.getElementById('dashboard-view'),
  loginForm: document.getElementById('login-form'),
  loginEmail: document.getElementById('login-email'),
  loginPassword: document.getElementById('login-password'),
  loginError: document.getElementById('login-error'),
  logoutBtn: document.getElementById('logout-btn'),
  toast: document.getElementById('toast'),

  seedBanner: document.getElementById('seed-banner'),
  seedBtn: document.getElementById('seed-btn'),

  quickPixAmount: document.getElementById('quick-pix-amount'),
  quickPixDesc: document.getElementById('quick-pix-desc'),
  quickPixUrl: document.getElementById('quick-pix-url'),
  copyQuickPixBtn: document.getElementById('copy-quick-pix-btn'),
  openQuickPixBtn: document.getElementById('open-quick-pix-btn'),

  adminCategoryFilter: document.getElementById('admin-category-filter'),
  adminSearch: document.getElementById('admin-search'),
  adminProductsList: document.getElementById('admin-products-list'),
  newProductBtn: document.getElementById('new-product-btn'),

  categoryForm: document.getElementById('category-form'),
  catName: document.getElementById('cat-name'),
  catSubtitle: document.getElementById('cat-subtitle'),
  adminCategoriesList: document.getElementById('admin-categories-list'),

  settingsForm: document.getElementById('settings-form'),
  setStoreName: document.getElementById('set-store-name'),
  setStoreSubtitle: document.getElementById('set-store-subtitle'),
  setContactName: document.getElementById('set-contact-name'),
  setWhatsapp: document.getElementById('set-whatsapp'),
  setCreamCheese: document.getElementById('set-cream-cheese'),
  setLactosePercent: document.getElementById('set-lactose-percent'),
  setPixKey: document.getElementById('set-pix-key'),
  setPixName: document.getElementById('set-pix-name'),
  setPixCity: document.getElementById('set-pix-city'),

  productModal: document.getElementById('product-modal'),
  productModalTitle: document.getElementById('product-modal-title'),
  closeProductModal: document.getElementById('close-product-modal'),
  cancelProductModal: document.getElementById('cancel-product-modal'),
  productForm: document.getElementById('product-form'),
  prodId: document.getElementById('prod-id'),
  prodCategory: document.getElementById('prod-category'),
  prodCode: document.getElementById('prod-code'),
  prodTag: document.getElementById('prod-tag'),
  prodName: document.getElementById('prod-name'),
  prodDesc: document.getElementById('prod-desc'),
  prodPrice: document.getElementById('prod-price'),
  prodOrder: document.getElementById('prod-order'),
  prodAvailable: document.getElementById('prod-available'),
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

let toastTimer;
function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('is-hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.add('is-hidden'), 3000);
}

async function loadAllData() {
  const [catSnap, prodSnap, setSnap] = await Promise.all([
    getDocs(collection(db, 'categories')),
    getDocs(collection(db, 'products')),
    getDoc(doc(db, 'settings', 'store')),
  ]);

  state.categories = catSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));

  state.products = prodSnap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      const orderDiff = Number(a.sort_order || 0) - Number(b.sort_order || 0);
      if (orderDiff !== 0) return orderDiff;
      return String(a.code || '').localeCompare(String(b.code || ''));
    });

  state.settings = setSnap.exists() ? setSnap.data() : { ...FALLBACK_SETTINGS };

  els.seedBanner.classList.toggle(
    'is-hidden',
    state.categories.length > 0 || state.products.length > 0
  );

  renderCategories();
  renderProducts();
  renderSettings();
  updateQuickPixLink();
}

function updateQuickPixLink() {
  const url = new URL('pix.html', window.location.href);
  const amount = Number(els.quickPixAmount.value || 0);
  const desc = els.quickPixDesc.value.trim();

  if (amount > 0) {
    url.searchParams.set('valor', amount.toFixed(2));
  }
  if (desc) {
    url.searchParams.set('desc', desc);
  }

  const finalUrl = url.toString();
  els.quickPixUrl.value = finalUrl;
  els.openQuickPixBtn.href = finalUrl;
}

function renderCategories() {
  const catOptions = state.categories
    .map((c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)}</option>`)
    .join('');

  const previousFilter = els.adminCategoryFilter.value;
  els.adminCategoryFilter.innerHTML = `<option value="all">Todas as categorias</option>${catOptions}`;
  if (previousFilter) els.adminCategoryFilter.value = previousFilter;

  els.prodCategory.innerHTML = catOptions;

  els.adminCategoriesList.innerHTML = state.categories
    .map(
      (cat) => `
        <div class="admin-item">
          <div class="admin-item-info">
            <strong>${escapeHtml(cat.name)}</strong>
            <small>${escapeHtml(cat.subtitle || 'Sem subtítulo')}</small>
          </div>
          <div class="admin-item-actions">
            <button
              type="button"
              class="status-btn ${cat.is_active !== false ? 'is-on' : 'is-off'}"
              data-action="toggle-cat"
              data-id="${escapeHtml(cat.id)}"
              data-active="${cat.is_active !== false}"
            >
              ${cat.is_active !== false ? 'Ativa' : 'Oculta'}
            </button>
          </div>
        </div>
      `
    )
    .join('');
}

function renderProducts() {
  const catId = els.adminCategoryFilter.value;
  const query = els.adminSearch.value.trim().toLowerCase();

  const filtered = state.products.filter((p) => {
    if (catId && catId !== 'all' && p.category_id !== catId) return false;
    if (query) {
      const text = `${p.code} ${p.name} ${p.description}`.toLowerCase();
      if (!text.includes(query)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    els.adminProductsList.innerHTML = '<p class="muted">Nenhum produto encontrado.</p>';
    return;
  }

  els.adminProductsList.innerHTML = filtered
    .map(
      (p) => `
        <div class="admin-item">
          <div class="admin-item-info">
            <strong>${p.code ? `${escapeHtml(p.code)} — ` : ''}${escapeHtml(p.name)} (${formatBRL(p.price)})</strong>
            <small>${escapeHtml(p.description || '')}</small>
          </div>
          <div class="admin-item-actions">
            <button
              type="button"
              class="status-btn ${p.is_available ? 'is-on' : 'is-off'}"
              data-action="toggle-prod"
              data-id="${escapeHtml(p.id)}"
              data-available="${p.is_available}"
            >
              ${p.is_available ? 'Disponível' : 'Esgotado'}
            </button>
            <button type="button" class="btn-secondary" data-action="edit-prod" data-id="${escapeHtml(p.id)}">
              Editar
            </button>
            <button type="button" class="btn-danger-outline" data-action="delete-prod" data-id="${escapeHtml(p.id)}">
              Excluir
            </button>
          </div>
        </div>
      `
    )
    .join('');
}

function renderSettings() {
  if (!state.settings) return;
  const s = state.settings;
  els.setStoreName.value = s.store_name || '';
  els.setStoreSubtitle.value = s.store_subtitle || '';
  els.setContactName.value = s.contact_name || '';
  els.setWhatsapp.value = s.whatsapp_number || '';
  els.setCreamCheese.value = Number(s.cream_cheese_price ?? 12);
  els.setLactosePercent.value = Number(s.lactose_free_percent ?? 35);
  els.setPixKey.value = s.pix_key || '';
  els.setPixName.value = s.pix_merchant_name || 'QUINTAL DA CIDADE';
  els.setPixCity.value = s.pix_merchant_city || 'FORTALEZA';
}

function openProductModal(product = null) {
  if (!state.categories.length) {
    showToast('Crie ou importe uma categoria primeiro.');
    return;
  }

  if (product) {
    els.productModalTitle.textContent = `Editar: ${product.name}`;
    els.prodId.value = product.id;
    els.prodCategory.value = product.category_id;
    els.prodCode.value = product.code || '';
    els.prodTag.value = product.tag || '';
    els.prodName.value = product.name || '';
    els.prodDesc.value = product.description || '';
    els.prodPrice.value = Number(product.price || 0);
    els.prodOrder.value = Number(product.sort_order || 0);
    els.prodAvailable.checked = Boolean(product.is_available);
  } else {
    els.productModalTitle.textContent = 'Novo Produto';
    els.productForm.reset();
    els.prodId.value = '';
    els.prodAvailable.checked = true;
    els.prodOrder.value = state.products.length + 1;
    if (els.adminCategoryFilter.value !== 'all') {
      els.prodCategory.value = els.adminCategoryFilter.value;
    }
  }
  els.productModal.classList.remove('is-hidden');
}

function closeProductModal() {
  els.productModal.classList.add('is-hidden');
}

function showDashboard(isLoggedIn) {
  els.loginView.classList.toggle('is-hidden', isLoggedIn);
  els.dashboardView.classList.toggle('is-hidden', !isLoggedIn);
}

async function seedInitialData() {
  els.seedBtn.disabled = true;
  els.seedBtn.textContent = 'Importando...';
  try {
    const batch = writeBatch(db);

    batch.set(doc(db, 'settings', 'store'), {
      ...FALLBACK_SETTINGS,
      updated_at: new Date().toISOString(),
    });

    const cat = FALLBACK_CATEGORIES[0];
    batch.set(doc(db, 'categories', cat.id), {
      name: cat.name,
      subtitle: cat.subtitle,
      sort_order: cat.sort_order,
      is_active: true,
    });

    FALLBACK_PRODUCTS.forEach((p) => {
      const ref = doc(collection(db, 'products'));
      batch.set(ref, {
        category_id: cat.id,
        code: p.code,
        name: p.name,
        description: p.description,
        price: p.price,
        tag: p.tag,
        is_available: p.is_available,
        sort_order: p.sort_order,
        updated_at: new Date().toISOString(),
      });
    });

    await batch.commit();
    showToast('Cardápio inicial importado com sucesso!');
    await loadAllData();
  } catch (err) {
    console.error(err);
    showToast('Erro ao importar dados iniciais.');
  } finally {
    els.seedBtn.disabled = false;
    els.seedBtn.textContent = 'Importar Cardápio Inicial (18 Pães)';
  }
}

function bindEvents() {
  els.loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    els.loginError.textContent = '';

    if (!isFirebaseConfigured()) {
      els.loginError.textContent = 'Configure o Firebase em js/firebase-client.js primeiro.';
      return;
    }

    try {
      await signInWithEmailAndPassword(
        auth,
        els.loginEmail.value.trim(),
        els.loginPassword.value
      );
    } catch {
      els.loginError.textContent = 'E-mail ou senha inválidos.';
    }
  });

  els.logoutBtn.addEventListener('click', async () => {
    await signOut(auth);
  });

  els.seedBtn.addEventListener('click', seedInitialData);

  els.quickPixAmount.addEventListener('input', updateQuickPixLink);
  els.quickPixDesc.addEventListener('input', updateQuickPixLink);
  els.copyQuickPixBtn.addEventListener('click', async () => {
    updateQuickPixLink();
    const link = els.quickPixUrl.value;
    try {
      await navigator.clipboard.writeText(link);
      showToast('Link do Pix copiado!');
    } catch {
      prompt('Copie o link do Pix:', link);
    }
  });

  els.adminCategoryFilter.addEventListener('change', renderProducts);
  els.adminSearch.addEventListener('input', renderProducts);

  els.newProductBtn.addEventListener('click', () => openProductModal(null));
  els.closeProductModal.addEventListener('click', closeProductModal);
  els.cancelProductModal.addEventListener('click', closeProductModal);

  els.adminProductsList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;

    if (action === 'toggle-prod') {
      const nextState = btn.dataset.available !== 'true';
      try {
        await updateDoc(doc(db, 'products', id), {
          is_available: nextState,
          updated_at: new Date().toISOString(),
        });
        showToast(nextState ? 'Marcado como disponível!' : 'Marcado como esgotado!');
        await loadAllData();
      } catch {
        showToast('Erro ao atualizar status.');
      }
    }

    if (action === 'edit-prod') {
      const prod = state.products.find((p) => p.id === id);
      if (prod) openProductModal(prod);
    }

    if (action === 'delete-prod') {
      const prod = state.products.find((p) => p.id === id);
      if (!confirm(`Tem certeza que deseja excluir "${prod?.name}"?`)) return;
      try {
        await deleteDoc(doc(db, 'products', id));
        showToast('Produto excluído.');
        await loadAllData();
      } catch {
        showToast('Erro ao excluir produto.');
      }
    }
  });

  els.productForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = els.prodId.value;
    const payload = {
      category_id: els.prodCategory.value,
      code: els.prodCode.value.trim(),
      tag: els.prodTag.value,
      name: els.prodName.value.trim(),
      description: els.prodDesc.value.trim(),
      price: Number(els.prodPrice.value),
      sort_order: Number(els.prodOrder.value || 0),
      is_available: els.prodAvailable.checked,
      updated_at: new Date().toISOString(),
    };

    try {
      if (id) {
        await updateDoc(doc(db, 'products', id), payload);
      } else {
        await addDoc(collection(db, 'products'), payload);
      }
      closeProductModal();
      showToast(id ? 'Produto atualizado!' : 'Produto adicionado!');
      await loadAllData();
    } catch {
      showToast('Erro ao salvar produto.');
    }
  });

  els.categoryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      name: els.catName.value.trim(),
      subtitle: els.catSubtitle.value.trim(),
      sort_order: state.categories.length + 1,
      is_active: true,
    };

    try {
      await addDoc(collection(db, 'categories'), payload);
      els.categoryForm.reset();
      showToast('Categoria adicionada!');
      await loadAllData();
    } catch {
      showToast('Erro ao criar categoria.');
    }
  });

  els.adminCategoriesList.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action="toggle-cat"]');
    if (!btn) return;
    const nextState = btn.dataset.active !== 'true';
    try {
      await updateDoc(doc(db, 'categories', btn.dataset.id), {
        is_active: nextState,
      });
      showToast('Categoria atualizada!');
      await loadAllData();
    } catch {
      showToast('Erro ao atualizar categoria.');
    }
  });

  els.settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      store_name: els.setStoreName.value.trim(),
      store_subtitle: els.setStoreSubtitle.value.trim(),
      contact_name: els.setContactName.value.trim(),
      whatsapp_number: els.setWhatsapp.value.replace(/\D/g, ''),
      cream_cheese_price: Number(els.setCreamCheese.value),
      lactose_free_percent: Number(els.setLactosePercent.value),
      pix_key: els.setPixKey.value.trim(),
      pix_merchant_name: els.setPixName.value.trim() || 'QUINTAL DA CIDADE',
      pix_merchant_city: els.setPixCity.value.trim() || 'FORTALEZA',
      updated_at: new Date().toISOString(),
    };

    try {
      await setDoc(doc(db, 'settings', 'store'), payload, { merge: true });
      showToast('Configurações salvas!');
      await loadAllData();
    } catch {
      showToast('Erro ao salvar configurações.');
    }
  });
}

function init() {
  bindEvents();

  if (!isFirebaseConfigured()) {
    els.configWarning.classList.remove('is-hidden');
    showDashboard(false);
    return;
  }

  onAuthStateChanged(auth, async (user) => {
    if (user) {
      showDashboard(true);
      await loadAllData();
    } else {
      showDashboard(false);
    }
  });
}

init();
