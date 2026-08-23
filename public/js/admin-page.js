/* ==========================================================================
   AuraCommerce — Admin Dashboard Page JavaScript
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

const AdminPage = {
  async init() {
    // ---- STRONG AUTH GUARD ----
    // Step 1: Client-side check (fast)
    if (!ApiClient.requireAdmin()) return; // redirects automatically

    // Step 2: Server-side verification — call a protected endpoint
    // If token is expired/invalid, the 401 handler in api.js will auto-logout
    try {
      await ApiClient.getAdminAnalytics(); // throws 401/403 if not valid admin
    } catch (err) {
      // requireAdmin redirect already handled in api.js request()
      // Show a brief message before redirect
      document.body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;gap:16px;font-family:Inter,sans-serif;background:#090d16;color:#f8fafc;">
          <i class="fas fa-shield-alt" style="font-size:3rem;color:#f43f5e;"></i>
          <h2>Access Denied</h2>
          <p style="color:#94a3b8;">You need admin privileges to view this page.</p>
          <a href="/shop" style="color:#6366f1;">← Back to Shop</a>
        </div>`;
      return;
    }

    // ---- PASSED: Render Dashboard ----
    const user = ApiClient.getUser();
    const nameEl = document.getElementById('admin-name');
    const avatarEl = document.getElementById('admin-avatar');
    if (nameEl) nameEl.textContent = user.name;
    if (avatarEl) avatarEl.textContent = user.name ? user.name[0].toUpperCase() : 'A';

    this.bindNavEvents();
    this.startClock();
    await this.loadAll();
  },


  bindNavEvents() {
    // Sidebar nav items
    document.querySelectorAll('.sidebar-nav-item[data-panel]').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const panelId = item.dataset.panel;
        this.switchPanel(panelId);
      });
    });

    // Sidebar toggle (mobile)
    const toggleBtn = document.getElementById('sidebar-toggle-btn');
    const sidebar = document.getElementById('admin-sidebar');
    const main = document.querySelector('.admin-main');
    if (toggleBtn && sidebar) {
      toggleBtn.addEventListener('click', () => {
        sidebar.classList.toggle('collapsed');
        sidebar.classList.toggle('open');
        main.classList.toggle('expanded');
      });
    }

    // Add product form
    const addForm = document.getElementById('add-product-form');
    if (addForm) {
      addForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleCreateProduct();
      });
    }

    // Logout
    document.getElementById('admin-logout-btn')?.addEventListener('click', (e) => {
      e.preventDefault();
      ApiClient.logout();
      window.location.href = '/login';
    });
  },

  switchPanel(panelId) {
    // Hide all panels
    document.querySelectorAll('.admin-panel').forEach(p => p.style.display = 'none');

    // Deactivate all nav items
    document.querySelectorAll('.sidebar-nav-item').forEach(item => item.classList.remove('active'));

    // Show target panel
    const panel = document.getElementById(panelId);
    if (panel) panel.style.display = 'block';

    // Activate corresponding nav item
    const navId = panelId.replace('panel-', 'nav-');
    const navItem = document.getElementById(navId);
    if (navItem) navItem.classList.add('active');

    // Update topbar title
    const titles = {
      'panel-overview': 'Merchant Overview',
      'panel-orders': 'Order Management',
      'panel-products': 'Product Catalog Manager'
    };
    const titleEl = document.getElementById('topbar-title');
    if (titleEl && titles[panelId]) titleEl.textContent = titles[panelId];
  },

  async loadAll() {
    try {
      const [stats, orders, products] = await Promise.all([
        ApiClient.getAdminAnalytics(),
        ApiClient.getAllOrders(),
        ApiClient.getProducts({})
      ]);

      this.renderStats(stats);
      this.renderRecentOrders(orders);
      this.renderAllOrders(orders);
      this.renderProductsTable(products);

      // Update badge
      const badge = document.getElementById('orders-badge');
      if (badge) badge.textContent = orders.length;

      // Update labels
      const ordersLabel = document.getElementById('orders-count-label');
      if (ordersLabel) ordersLabel.textContent = `${orders.length} total orders`;

      const productsLabel = document.getElementById('products-count-label');
      if (productsLabel) productsLabel.textContent = `${products.length} catalog items`;

    } catch (err) {
      showToast(err.message || 'Failed to load dashboard data.', 'error');
    }
  },

  renderStats(stats) {
    const revenue = parseFloat(stats.total_revenue) || 0;
    const el = (id) => document.getElementById(id);

    if (el('stat-revenue')) el('stat-revenue').textContent = `$${revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}`;
    if (el('stat-orders')) el('stat-orders').textContent = stats.total_orders;
    if (el('stat-users')) el('stat-users').textContent = stats.total_users;
    if (el('stat-products')) el('stat-products').textContent = stats.total_products;
    if (el('stat-low-stock')) el('stat-low-stock').textContent = `${stats.low_stock_count} low stock`;
  },

  renderRecentOrders(orders) {
    const tbody = document.getElementById('recent-orders-tbody');
    if (!tbody) return;
    const recent = orders.slice(0, 5);
    if (!recent.length) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color:var(--text-muted); padding:20px;">No orders yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = recent.map(o => `
      <tr>
        <td><strong>#${o.id}</strong></td>
        <td>${escapeHtml(o.customer_name)}<br><small style="color:var(--text-muted)">${escapeHtml(o.customer_email)}</small></td>
        <td>$${parseFloat(o.total_amount).toFixed(2)}</td>
        <td><span class="status-badge status-${o.status}">${o.status}</span></td>
        <td>${new Date(o.created_at).toLocaleDateString()}</td>
      </tr>
    `).join('');
  },

  renderAllOrders(orders) {
    const tbody = document.getElementById('admin-orders-tbody');
    if (!tbody) return;
    if (!orders.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:20px;">No orders found.</td></tr>`;
      return;
    }
    tbody.innerHTML = orders.map(o => `
      <tr>
        <td><strong>#${o.id}</strong></td>
        <td>${escapeHtml(o.customer_name)}<br><small style="color:var(--text-muted)">${escapeHtml(o.customer_email)}</small></td>
        <td>$${parseFloat(o.total_amount).toFixed(2)}</td>
        <td><span class="status-badge status-${o.status}">${o.status}</span></td>
        <td>${new Date(o.created_at).toLocaleDateString()}</td>
        <td>
          <select class="status-select" onchange="AdminPage.updateOrderStatus(${o.id}, this.value)">
            <option value="Processing" ${o.status === 'Processing' ? 'selected' : ''}>Processing</option>
            <option value="Shipped" ${o.status === 'Shipped' ? 'selected' : ''}>Shipped</option>
            <option value="Delivered" ${o.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
            <option value="Cancelled" ${o.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
        </td>
      </tr>
    `).join('');
  },

  renderProductsTable(products) {
    const tbody = document.getElementById('admin-products-tbody');
    if (!tbody) return;
    if (!products.length) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:20px;">No products found.</td></tr>`;
      return;
    }
    tbody.innerHTML = products.map(p => `
      <tr>
        <td><img src="${p.image}" style="width:42px; height:42px; border-radius:8px; object-fit:cover; background:rgba(0,0,0,0.2);"></td>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td><span class="badge-category">${escapeHtml(p.category)}</span></td>
        <td>$${parseFloat(p.price).toFixed(2)}</td>
        <td><span style="color:${p.stock < 10 ? 'var(--accent-rose)' : 'var(--accent-emerald)'}">${p.stock} units</span></td>
        <td>
          <button class="btn-icon" style="width:32px; height:32px; font-size:0.8rem;" onclick="AdminPage.deleteProduct(${p.id})">
            <i class="fas fa-trash" style="color:var(--accent-rose);"></i>
          </button>
        </td>
      </tr>
    `).join('');
  },

  async updateOrderStatus(orderId, status) {
    try {
      const res = await ApiClient.updateOrderStatus(orderId, status);
      showToast(res.message || 'Status updated!', 'success');
      await this.loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to update status.', 'error');
    }
  },

  async handleCreateProduct() {
    const name = document.getElementById('prod-name').value;
    const category = document.getElementById('prod-category').value;
    const price = document.getElementById('prod-price').value;
    const stock = document.getElementById('prod-stock').value;
    const image = document.getElementById('prod-image').value;
    const description = document.getElementById('prod-desc').value;

    try {
      await ApiClient.createProduct({ name, category, price, stock, image, description });
      showToast('Product added to catalog!', 'success');
      document.getElementById('add-product-form').reset();
      await this.loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to create product.', 'error');
    }
  },

  async deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      await ApiClient.deleteProduct(id);
      showToast('Product deleted.', 'info');
      await this.loadAll();
    } catch (err) {
      showToast(err.message || 'Failed to delete product.', 'error');
    }
  },

  startClock() {
    const update = () => {
      const now = new Date();
      const timeEl = document.getElementById('topbar-time');
      if (timeEl) {
        timeEl.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      }
    };
    update();
    setInterval(update, 1000);
  }
};

document.addEventListener('DOMContentLoaded', () => AdminPage.init());
