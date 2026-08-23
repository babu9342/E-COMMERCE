/* ==========================================================================
   AuraCommerce - Admin SaaS Dashboard Module
   ========================================================================== */

class AdminDashboard {
  static init() {
    this.bindEvents();
  }

  static bindEvents() {
    // Admin tab navigation
    document.querySelectorAll('.admin-tab').forEach(tab => {
      tab.addEventListener('click', (e) => {
        document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.admin-tab-content').forEach(c => c.style.display = 'none');
        
        e.target.classList.add('active');
        const targetId = e.target.dataset.target;
        const targetContent = document.getElementById(targetId);
        if (targetContent) targetContent.style.display = 'block';
      });
    });

    // Add Product Form submit
    const addProductForm = document.getElementById('add-product-form');
    if (addProductForm) {
      addProductForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        await this.handleCreateProduct();
      });
    }
  }

  static async loadDashboardData() {
    try {
      const stats = await ApiClient.getAdminAnalytics();
      this.renderStats(stats);
      
      const orders = await ApiClient.getAllOrders();
      this.renderOrdersTable(orders);

      const products = await ApiClient.getProducts({});
      this.renderProductsTable(products);
    } catch (err) {
      showToast(err.message || 'Failed to load admin dashboard.', 'error');
    }
  }

  static renderStats(stats) {
    document.getElementById('stat-revenue').textContent = `$${parseFloat(stats.total_revenue).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    document.getElementById('stat-orders').textContent = stats.total_orders;
    document.getElementById('stat-users').textContent = stats.total_users;
    document.getElementById('stat-products').textContent = `${stats.total_products} (${stats.low_stock_count} Low Stock)`;
  }

  static renderOrdersTable(orders) {
    const tbody = document.getElementById('admin-orders-tbody');
    if (!tbody) return;

    if (!orders || orders.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-muted);">No orders found.</td></tr>`;
      return;
    }

    tbody.innerHTML = orders.map(order => `
      <tr>
        <td><strong>#${order.id}</strong></td>
        <td>${escapeHtml(order.customer_name)}<br><small style="color:var(--text-muted);">${escapeHtml(order.customer_email)}</small></td>
        <td>$${order.total_amount.toFixed(2)}</td>
        <td><span class="status-badge status-${order.status}">${order.status}</span></td>
        <td>${new Date(order.created_at).toLocaleDateString()}</td>
        <td>
          <select class="status-select" onchange="AdminDashboard.updateOrderStatus(${order.id}, this.value)">
            <option value="Processing" ${order.status === 'Processing' ? 'selected' : ''}>Processing</option>
            <option value="Shipped" ${order.status === 'Shipped' ? 'selected' : ''}>Shipped</option>
            <option value="Delivered" ${order.status === 'Delivered' ? 'selected' : ''}>Delivered</option>
            <option value="Cancelled" ${order.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
          </select>
        </td>
      </tr>
    `).join('');
  }

  static async updateOrderStatus(orderId, newStatus) {
    try {
      const res = await ApiClient.updateOrderStatus(orderId, newStatus);
      showToast(res.message, 'success');
      this.loadDashboardData();
    } catch (err) {
      showToast(err.message || 'Failed to update order status', 'error');
    }
  }

  static renderProductsTable(products) {
    const tbody = document.getElementById('admin-products-tbody');
    if (!tbody) return;

    tbody.innerHTML = products.map(p => `
      <tr>
        <td><img src="${p.image}" style="width:36px; height:36px; border-radius:6px; object-fit:cover;"></td>
        <td><strong>${escapeHtml(p.name)}</strong></td>
        <td><span class="badge-category">${escapeHtml(p.category)}</span></td>
        <td>$${p.price.toFixed(2)}</td>
        <td><span style="color: ${p.stock < 10 ? 'var(--accent-rose)' : 'var(--accent-emerald)'}">${p.stock} units</span></td>
        <td>
          <button class="btn-icon" style="width:30px; height:30px; font-size:0.8rem;" onclick="AdminDashboard.deleteProduct(${p.id})">
            <i class="fas fa-trash" style="color:var(--accent-rose);"></i>
          </button>
        </td>
      </tr>
    `).join('');
  }

  static async handleCreateProduct() {
    const name = document.getElementById('prod-name').value;
    const category = document.getElementById('prod-category').value;
    const price = document.getElementById('prod-price').value;
    const stock = document.getElementById('prod-stock').value;
    const image = document.getElementById('prod-image').value;
    const description = document.getElementById('prod-desc').value;

    try {
      const res = await ApiClient.createProduct({ name, category, price, stock, image, description });
      showToast('Product added successfully to catalog!', 'success');
      document.getElementById('add-product-form').reset();
      this.loadDashboardData();
      if (window.app) window.app.fetchProducts();
    } catch (err) {
      showToast(err.message || 'Failed to create product', 'error');
    }
  }

  static async deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      await ApiClient.deleteProduct(id);
      showToast('Product deleted.', 'info');
      this.loadDashboardData();
      if (window.app) window.app.fetchProducts();
    } catch (err) {
      showToast(err.message || 'Failed to delete product', 'error');
    }
  }
}
