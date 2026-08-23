const express = require('express');
const db = require('../database');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// GET Admin Dashboard Analytics & SaaS Metrics
router.get('/analytics', requireAdmin, (req, res) => {
  db.get('SELECT COUNT(*) as total_orders, COALESCE(SUM(total_amount), 0) as total_revenue FROM orders', [], (err, orderStats) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to compute order statistics.' });
    }

    db.get('SELECT COUNT(*) as total_users FROM users WHERE role = "customer"', [], (err, userStats) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to compute user statistics.' });
      }

      db.get('SELECT COUNT(*) as total_products, SUM(CASE WHEN stock < 10 THEN 1 ELSE 0 END) as low_stock_count FROM products', [], (err, productStats) => {
        if (err) {
          return res.status(500).json({ error: 'Failed to compute product statistics.' });
        }

        db.all('SELECT * FROM orders ORDER BY created_at DESC LIMIT 5', [], (err, recentOrders) => {
          if (err) {
            return res.status(500).json({ error: 'Failed to fetch recent orders.' });
          }

          res.json({
            total_revenue: orderStats.total_revenue,
            total_orders: orderStats.total_orders,
            total_users: userStats.total_users,
            total_products: productStats.total_products,
            low_stock_count: productStats.low_stock_count || 0,
            recent_orders: recentOrders
          });
        });
      });
    });
  });
});

module.exports = router;
