/* ==========================================================================
   AuraCommerce - Main Application Logic
   ========================================================================== */

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  let icon = 'fa-info-circle';
  if (type === 'success') icon = 'fa-check-circle';
  if (type === 'error') icon = 'fa-exclamation-triangle';

  toast.innerHTML = `<i class="fas ${icon}"></i> <span>${escapeHtml(message)}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(20px)';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

class App {
  constructor() {
    this.cart = JSON.parse(localStorage.getItem('auracommerce_cart') || '[]');
    this.currentCategory = 'All';
    this.searchQuery = '';
    this.currentSort = 'default';
    this.products = [];

    this.init();
  }

  async init() {
    this.handleSessionMessages();
    this.updateUserUI();
    this.updateCartBadge();
    await this.fetchCategories();
    await this.fetchProducts();
    this.bindEvents();
  }

  handleSessionMessages() {
    const params = new URLSearchParams(window.location.search);
    const reason = params.get('reason');
    if (reason === 'session_expired') {
      setTimeout(() => showToast('Your session expired. Please log in again.', 'error'), 500);
      // Clean URL
      window.history.replaceState({}, '', window.location.pathname);
    }
  }

  updateUserUI() {
    const user = ApiClient.getUser();
    const authBtn = document.getElementById('btn-auth');
    const adminBtn = document.getElementById('btn-admin');
    const accountBtn = document.getElementById('btn-account');

    if (user) {
      if (authBtn) authBtn.style.display = 'none';
      if (accountBtn) {
        accountBtn.style.display = 'inline-flex';
        accountBtn.innerHTML = `<i class="fas fa-user"></i> <span>${escapeHtml(user.name.split(' ')[0])}</span>`;
      }

      if (user.role === 'admin') {
        if (adminBtn) adminBtn.style.display = 'inline-flex';
      } else {
        if (adminBtn) adminBtn.style.display = 'none';
      }
    } else {
      if (authBtn) authBtn.style.display = 'inline-flex';
      if (accountBtn) accountBtn.style.display = 'none';
      if (adminBtn) adminBtn.style.display = 'none';
    }
  }

  updateProductCount(count) {
    const el = document.getElementById('product-count');
    if (el) el.textContent = count;
  }

  async fetchCategories() {
    try {
      const categories = await ApiClient.getCategories();
      const container = document.getElementById('categories-tabs');
      if (!container) return;

      container.innerHTML = categories.map(cat => `
        <button class="tab-btn ${cat === this.currentCategory ? 'active' : ''}" data-category="${cat}">
          ${cat}
        </button>
      `).join('');

      container.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
          e.target.classList.add('active');
          this.currentCategory = e.target.dataset.category;
          this.fetchProducts();
        });
      });
    } catch (err) {
      console.error('Error fetching categories:', err);
    }
  }

  async fetchProducts() {
    const grid = document.getElementById('product-grid');
    if (!grid) return;

    grid.innerHTML = `
      <div style="grid-column: 1/-1; text-align:center; padding:60px 0; color:var(--text-muted);">
        <i class="fas fa-circle-notch fa-spin fa-2x" style="color:var(--primary); margin-bottom:12px;"></i>
        <p>Loading catalog products...</p>
      </div>
    `;

    try {
      this.products = await ApiClient.getProducts({
        category: this.currentCategory,
        search: this.searchQuery,
        sort: this.currentSort
      });

      this.renderProducts();
      this.updateProductCount(this.products.length);
    } catch (err) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align:center; padding:40px; color:var(--accent-rose);">
          <i class="fas fa-exclamation-triangle fa-2x"></i>
          <p>Failed to load products. Please check connection.</p>
        </div>
      `;
    }
  }

  renderProducts() {
    const grid = document.getElementById('product-grid');
    if (!grid) return;

    if (this.products.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1/-1; text-align:center; padding:60px 0; color:var(--text-muted);">
          <i class="fas fa-search fa-2x" style="margin-bottom:12px; opacity:0.5;"></i>
          <p>No products found matching your search criteria.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = this.products.map(p => `
      <div class="product-card">
        <div class="product-img-wrapper">
          <img src="${p.image}" alt="${escapeHtml(p.name)}" loading="lazy">
          <div class="card-badges">
            ${p.is_featured ? '<span class="badge-featured">Featured</span>' : ''}
            <span class="badge-category">${escapeHtml(p.category)}</span>
          </div>
          <button class="quick-view-btn" title="Quick View" onclick="app.openQuickView(${p.id})">
            <i class="fas fa-eye"></i>
          </button>
        </div>
        <div class="product-content">
          <div class="product-rating">
            <i class="fas fa-star"></i>
            <span>${p.rating || '4.8'} (${p.reviews_count || 12} reviews)</span>
          </div>
          <h3 class="product-title">${escapeHtml(p.name)}</h3>
          <p class="product-desc">${escapeHtml(p.description)}</p>
          <div class="product-footer">
            <div class="product-price">$${p.price.toFixed(2)}</div>
            <button class="btn-add-cart" onclick="app.addToCart(${p.id})">
              <i class="fas fa-shopping-bag"></i> Add
            </button>
          </div>
        </div>
      </div>
    `).join('');
  }

  openQuickView(productId) {
    const p = this.products.find(item => item.id === productId);
    if (!p) return;

    const modalBody = document.getElementById('quickview-content');
    modalBody.innerHTML = `
      <div style="display:grid; grid-template-columns:1fr 1.2fr; gap:24px; align-items:center;">
        <div>
          <img src="${p.image}" style="width:100%; border-radius:var(--radius-md); object-fit:cover;">
        </div>
        <div>
          <span class="badge-category" style="margin-bottom:8px; display:inline-block;">${escapeHtml(p.category)}</span>
          <h2 style="font-size:1.6rem; margin-bottom:10px;">${escapeHtml(p.name)}</h2>
          <div class="product-rating" style="margin-bottom:14px;">
            <i class="fas fa-star"></i> <span>${p.rating} (${p.reviews_count} customer reviews)</span>
          </div>
          <div style="font-size:1.8rem; font-weight:800; color:var(--text-main); margin-bottom:16px;">
            $${p.price.toFixed(2)}
          </div>
          <p style="color:var(--text-muted); font-size:0.95rem; margin-bottom:24px; line-height:1.6;">
            ${escapeHtml(p.description)}
          </p>
          <div style="display:flex; align-items:center; gap:16px; margin-bottom:20px;">
            <span style="color:${p.stock > 0 ? 'var(--accent-emerald)' : 'var(--accent-rose)'}; font-weight:600;">
              <i class="fas fa-box"></i> ${p.stock > 0 ? `In Stock (${p.stock} available)` : 'Out of Stock'}
            </span>
          </div>
          <button class="btn-primary" style="width:100%; justify-content:center;" onclick="app.addToCart(${p.id}); app.closeModal('modal-quickview');">
            <i class="fas fa-shopping-bag"></i> Add to Cart - $${p.price.toFixed(2)}
          </button>
        </div>
      </div>
    `;

    this.openModal('modal-quickview');
  }

  addToCart(productId) {
    const product = this.products.find(p => p.id === productId);
    if (!product) return;

    const existingIndex = this.cart.findIndex(item => item.id === productId);
    if (existingIndex > -1) {
      this.cart[existingIndex].quantity += 1;
    } else {
      this.cart.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image: product.image,
        quantity: 1
      });
    }

    this.saveCart();
    this.updateCartBadge();
    showToast(`Added "${product.name}" to shopping cart!`, 'success');
  }

  updateQuantity(productId, delta) {
    const item = this.cart.find(i => i.id === productId);
    if (!item) return;

    item.quantity += delta;
    if (item.quantity <= 0) {
      this.cart = this.cart.filter(i => i.id !== productId);
    }

    this.saveCart();
    this.updateCartBadge();
    this.renderCartDrawer();
  }

  saveCart() {
    localStorage.setItem('auracommerce_cart', JSON.stringify(this.cart));
  }

  updateCartBadge() {
    const count = this.cart.reduce((total, item) => total + item.quantity, 0);
    const badge = document.getElementById('cart-badge');
    if (badge) {
      badge.textContent = count;
      badge.style.display = count > 0 ? 'inline-block' : 'none';
    }
  }

  renderCartDrawer() {
    const body = document.getElementById('cart-drawer-body');
    const subtotalEl = document.getElementById('cart-subtotal');
    const totalEl = document.getElementById('cart-total');

    if (!body) return;

    if (this.cart.length === 0) {
      body.innerHTML = `
        <div style="text-align:center; padding:60px 0; color:var(--text-muted);">
          <i class="fas fa-shopping-bag fa-3x" style="margin-bottom:16px; opacity:0.3;"></i>
          <p>Your shopping cart is currently empty.</p>
        </div>
      `;
      if (subtotalEl) subtotalEl.textContent = '$0.00';
      if (totalEl) totalEl.textContent = '$0.00';
      return;
    }

    let subtotal = 0;
    body.innerHTML = this.cart.map(item => {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;
      return `
        <div class="cart-item">
          <img src="${item.image}" class="cart-item-img">
          <div class="cart-item-info">
            <div class="cart-item-title">${escapeHtml(item.name)}</div>
            <div class="cart-item-price">$${item.price.toFixed(2)}</div>
            <div class="qty-controls">
              <button class="qty-btn" onclick="app.updateQuantity(${item.id}, -1)">-</button>
              <span style="font-weight:600; font-size:0.9rem; min-width:18px; text-align:center;">${item.quantity}</span>
              <button class="qty-btn" onclick="app.updateQuantity(${item.id}, 1)">+</button>
            </div>
          </div>
          <button class="btn-icon" style="width:30px; height:30px; border:none; background:transparent;" onclick="app.updateQuantity(${item.id}, -${item.quantity})">
            <i class="fas fa-trash" style="color:var(--text-muted);"></i>
          </button>
        </div>
      `;
    }).join('');

    const tax = subtotal * 0.05;
    const shipping = subtotal > 100 ? 0 : 9.99;
    const grandTotal = subtotal + tax + shipping;

    if (subtotalEl) subtotalEl.textContent = `$${subtotal.toFixed(2)}`;
    if (totalEl) totalEl.textContent = `$${grandTotal.toFixed(2)}`;
  }

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  }

  openDrawer(drawerId) {
    const overlay = document.getElementById('drawer-overlay');
    const drawer = document.getElementById(drawerId);

    if (drawerId === 'drawer-cart') this.renderCartDrawer();
    if (drawerId === 'drawer-account') this.renderAccountDrawer();

    if (overlay && drawer) {
      overlay.classList.add('active');
      drawer.classList.add('active');
    }
  }

  closeDrawers() {
    const overlay = document.getElementById('drawer-overlay');
    document.querySelectorAll('.drawer').forEach(d => d.classList.remove('active'));
    if (overlay) overlay.classList.remove('active');
  }

  async renderAccountDrawer() {
    const user = ApiClient.getUser();
    const container = document.getElementById('account-drawer-content');
    if (!container) return;

    if (!user) {
      container.innerHTML = `<p>Please log in to view account details.</p>`;
      return;
    }

    container.innerHTML = `
      <div style="margin-bottom:24px; padding-bottom:16px; border-bottom:1px solid var(--border-color);">
        <h3 style="font-size:1.2rem;">${escapeHtml(user.name)}</h3>
        <p style="color:var(--text-muted); font-size:0.9rem;">${escapeHtml(user.email)}</p>
        <span class="status-badge status-Shipped" style="margin-top:8px;">${user.role.toUpperCase()}</span>
      </div>
      <h4 style="margin-bottom:14px;">Order History</h4>
      <div id="user-orders-list">
        <p style="color:var(--text-muted); font-size:0.9rem;">Loading order history...</p>
      </div>
    `;

    try {
      const orders = await ApiClient.getMyOrders();
      const listEl = document.getElementById('user-orders-list');
      if (!orders || orders.length === 0) {
        listEl.innerHTML = `<p style="color:var(--text-muted); font-size:0.9rem;">No past orders found.</p>`;
        return;
      }

      listEl.innerHTML = orders.map(o => `
        <div style="background:rgba(255,255,255,0.03); border:1px solid var(--border-color); border-radius:var(--radius-sm); padding:12px; margin-bottom:12px;">
          <div style="display:flex; justify-content:space-between; margin-bottom:6px;">
            <strong>Order #${o.id}</strong>
            <span class="status-badge status-${o.status}">${o.status}</span>
          </div>
          <div style="font-size:0.85rem; color:var(--text-muted); margin-bottom:6px;">
            ${new Date(o.created_at).toLocaleDateString()} • Total: $${o.total_amount.toFixed(2)}
          </div>
          <div style="font-size:0.8rem; color:var(--text-muted);">
            ${o.items ? o.items.map(i => `${i.quantity}x ${escapeHtml(i.product_name)}`).join(', ') : ''}
          </div>
        </div>
      `).join('');
    } catch (err) {
      console.error('Error fetching my orders:', err);
    }
  }

  async handleCheckout(e) {
    e.preventDefault();
    if (this.cart.length === 0) {
      showToast('Your shopping cart is empty.', 'error');
      return;
    }

    const name = document.getElementById('chk-name').value;
    const email = document.getElementById('chk-email').value;
    const address = document.getElementById('chk-address').value;
    const payment = document.getElementById('chk-payment').value;

    const user = ApiClient.getUser();

    const orderData = {
      customer_name: name,
      customer_email: email,
      shipping_address: address,
      payment_method: payment,
      cart_items: this.cart,
      user_id: user ? user.id : null
    };

    const submitBtn = document.getElementById('btn-submit-order');
    submitBtn.disabled = true;
    submitBtn.innerHTML = `<i class="fas fa-spinner fa-spin"></i> Processing Payment...`;

    try {
      const order = await ApiClient.placeOrder(orderData);
      this.cart = [];
      this.saveCart();
      this.updateCartBadge();
      this.closeModal('modal-checkout');
      this.showInvoiceModal(order);
      showToast('Order placed successfully!', 'success');
    } catch (err) {
      showToast(err.message || 'Payment processing failed.', 'error');
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `Complete Order & Pay`;
    }
  }

  showInvoiceModal(order) {
    const body = document.getElementById('invoice-content');
    body.innerHTML = `
      <div style="text-align:center; margin-bottom:24px;">
        <div class="brand-icon" style="margin:0 auto 12px;">A</div>
        <h2 style="font-size:1.6rem;">Order Confirmed!</h2>
        <p style="color:var(--text-muted);">Thank you for shopping with AuraCommerce.</p>
      </div>

      <div style="background:rgba(255,255,255,0.03); border:1px solid var(--border-color); border-radius:var(--radius-md); padding:20px; margin-bottom:20px;">
        <div style="display:flex; justify-content:space-between; margin-bottom:10px;">
          <span>Invoice No: <strong>#INV-${order.order_id}</strong></span>
          <span>Date: <strong>${new Date().toLocaleDateString()}</strong></span>
        </div>
        <div style="font-size:0.9rem; color:var(--text-muted);">
          <p><strong>Customer:</strong> ${escapeHtml(order.customer_name)} (${escapeHtml(order.customer_email)})</p>
          <p><strong>Shipping Address:</strong> ${escapeHtml(order.shipping_address)}</p>
        </div>
      </div>

      <h4 style="margin-bottom:12px;">Purchased Items</h4>
      <div style="margin-bottom:20px;">
        ${order.items.map(item => `
          <div style="display:flex; justify-content:space-between; padding:8px 0; border-bottom:1px solid rgba(255,255,255,0.05); font-size:0.9rem;">
            <span>${item.quantity}x ${escapeHtml(item.name)}</span>
            <strong>$${(item.price * item.quantity).toFixed(2)}</strong>
          </div>
        `).join('')}
      </div>

      <div style="display:flex; justify-content:space-between; font-size:1.2rem; font-weight:800; border-top:1px solid var(--border-color); padding-top:12px; margin-bottom:24px;">
        <span>Total Paid:</span>
        <span style="color:var(--accent-cyan);">$${order.total_amount.toFixed(2)}</span>
      </div>

      <div style="display:flex; gap:12px;">
        <button class="btn-secondary" style="flex:1;" onclick="window.print()"><i class="fas fa-print"></i> Print Invoice</button>
        <button class="btn-primary" style="flex:1; justify-content:center;" onclick="app.closeModal('modal-invoice')">Continue Shopping</button>
      </div>
    `;

    this.openModal('modal-invoice');
  }

  bindEvents() {
    // Search input listener
    const searchInput = document.getElementById('search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        this.searchQuery = e.target.value;
        this.fetchProducts();
      });
    }

    // Sort select listener
    const sortSelect = document.getElementById('sort-select');
    if (sortSelect) {
      sortSelect.addEventListener('change', (e) => {
        this.currentSort = e.target.value;
        this.fetchProducts();
      });
    }

    // Drawer triggers
    document.getElementById('btn-cart')?.addEventListener('click', () => this.openDrawer('drawer-cart'));
    document.getElementById('btn-account')?.addEventListener('click', () => this.openDrawer('drawer-account'));
    document.getElementById('drawer-overlay')?.addEventListener('click', () => this.closeDrawers());
    document.querySelectorAll('.drawer-close').forEach(b => b.addEventListener('click', () => this.closeDrawers()));

    // Modal triggers & close
    document.querySelectorAll('.modal-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const modal = e.target.closest('.modal-overlay');
        if (modal) modal.classList.remove('active');
      });
    });

    // Auth button — redirect to /login page
    // (btn-auth is now an <a href="/login">, no JS needed — handled by HTML)

    // Logout trigger
    document.getElementById('btn-logout')?.addEventListener('click', () => {
      ApiClient.logout();
      this.updateUserUI();
      this.closeDrawers();
      showToast('Logged out successfully.', 'info');
      setTimeout(() => { window.location.href = '/'; }, 800);
    });

    // Checkout Trigger from Cart Drawer — requires login
    document.getElementById('btn-checkout-trigger')?.addEventListener('click', () => {
      if (this.cart.length === 0) {
        showToast('Your shopping cart is empty.', 'error');
        return;
      }

      // Require login to checkout
      if (!ApiClient.isLoggedIn()) {
        this.closeDrawers();
        showToast('Please log in to proceed to checkout.', 'error');
        setTimeout(() => { window.location.href = '/login?return=/shop'; }, 1200);
        return;
      }

      this.closeDrawers();
      const user = ApiClient.getUser();
      if (user) {
        const nameEl = document.getElementById('chk-name');
        const emailEl = document.getElementById('chk-email');
        if (nameEl) nameEl.value = user.name;
        if (emailEl) emailEl.value = user.email;
      }
      this.openModal('modal-checkout');
    });

    // Checkout Form Submit
    document.getElementById('checkout-form')?.addEventListener('submit', (e) => this.handleCheckout(e));

    // Admin Button — redirect to /admin page
    document.getElementById('btn-admin')?.addEventListener('click', () => {
      window.location.href = '/admin';
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
