/* ==========================================================================
   AuraCommerce - API Client Module (with Auth Guards)
   ========================================================================== */

const API_BASE = '/api';

class ApiClient {
  static getToken() {
    return localStorage.getItem('auracommerce_token');
  }

  static setToken(token) {
    if (token) {
      localStorage.setItem('auracommerce_token', token);
    } else {
      localStorage.removeItem('auracommerce_token');
    }
  }

  static getUser() {
    try {
      const userStr = localStorage.getItem('auracommerce_user');
      return userStr ? JSON.parse(userStr) : null;
    } catch (e) {
      return null;
    }
  }

  static setUser(user) {
    if (user) {
      localStorage.setItem('auracommerce_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('auracommerce_user');
    }
  }

  static isLoggedIn() {
    return !!this.getToken() && !!this.getUser();
  }

  static isAdmin() {
    const user = this.getUser();
    return user && user.role === 'admin';
  }

  /* ----
     Core Request — handles 401/403 auto-logout globally
  ---- */
  static async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const config = { ...options, headers };

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, config);
      const data = await response.json();

      if (!response.ok) {
        // Token expired or invalid — force logout
        if (response.status === 401 || response.status === 403) {
          const currentPath = window.location.pathname;
          // Only auto-logout on 401 (not 403 which may just be "not admin")
          if (response.status === 401) {
            this.logout();
            // Don't redirect if already on login page
            if (currentPath !== '/login') {
              window.location.href = '/login?reason=session_expired';
            }
          }
        }
        throw new Error(data.error || 'API Request failed');
      }

      return data;
    } catch (err) {
      if (err.name !== 'TypeError') { // ignore network errors for console
        console.error(`API Error [${endpoint}]:`, err.message);
      }
      throw err;
    }
  }

  /* ---- Auth Methods ---- */
  static async login(email, password) {
    const data = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setToken(data.token);
    this.setUser(data.user);
    return data;
  }

  static async register(name, email, password) {
    const data = await this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password })
    });
    this.setToken(data.token);
    this.setUser(data.user);
    return data;
  }

  static logout() {
    this.setToken(null);
    this.setUser(null);
    // Also clear cart on logout
    localStorage.removeItem('auracommerce_cart');
  }

  /* ---- Auth Guard Helpers ---- */

  // Call this on pages that require login — redirects to /login if not authenticated
  static requireLogin(redirectBack = true) {
    if (!this.isLoggedIn()) {
      const returnTo = redirectBack ? encodeURIComponent(window.location.pathname) : '';
      window.location.href = '/login' + (returnTo ? '?return=' + returnTo : '');
      return false;
    }
    return true;
  }

  // Call this on admin-only pages — redirects away if not admin
  static requireAdmin(onFail) {
    if (!this.isLoggedIn()) {
      window.location.href = '/login?return=' + encodeURIComponent(window.location.pathname);
      return false;
    }
    if (!this.isAdmin()) {
      if (typeof onFail === 'function') {
        onFail();
      } else {
        window.location.href = '/shop';
      }
      return false;
    }
    return true;
  }

  /* ---- Product Methods ---- */
  static async getProducts(params = {}) {
    const query = new URLSearchParams(params).toString();
    return this.request(`/products?${query}`);
  }

  static async getCategories() {
    return this.request('/products/categories');
  }

  static async getProductById(id) {
    return this.request(`/products/${id}`);
  }

  static async createProduct(productData) {
    return this.request('/products', {
      method: 'POST',
      body: JSON.stringify(productData)
    });
  }

  static async updateProduct(id, productData) {
    return this.request(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(productData)
    });
  }

  static async deleteProduct(id) {
    return this.request(`/products/${id}`, {
      method: 'DELETE'
    });
  }

  /* ---- Order Methods ---- */
  static async placeOrder(orderData) {
    return this.request('/orders', {
      method: 'POST',
      body: JSON.stringify(orderData)
    });
  }

  static async getMyOrders() {
    return this.request('/orders');
  }

  static async getAllOrders() {
    return this.request('/orders/all');
  }

  static async updateOrderStatus(orderId, status) {
    return this.request(`/orders/${orderId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  }

  /* ---- Admin Methods ---- */
  static async getAdminAnalytics() {
    return this.request('/admin/analytics');
  }
}
