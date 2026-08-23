const express = require('express');
const db = require('../database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// POST Place New Order (Login Required)
router.post('/', authenticateToken, (req, res) => {

  const { customer_name, customer_email, shipping_address, payment_method, cart_items, user_id } = req.body;

  if (!customer_name || !customer_email || !shipping_address || !cart_items || cart_items.length === 0) {
    return res.status(400).json({ error: 'Customer details and non-empty cart items are required.' });
  }

  // Calculate total amount
  let totalAmount = 0;
  cart_items.forEach(item => {
    totalAmount += item.price * item.quantity;
  });

  const userId = req.user.id; // Always from verified JWT token
  const payment = payment_method || 'Credit Card';


  db.serialize(() => {
    db.run('BEGIN TRANSACTION');

    db.run(
      `INSERT INTO orders (user_id, customer_name, customer_email, shipping_address, total_amount, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?, 'Processing')`,
      [userId, customer_name, customer_email, shipping_address, totalAmount, payment],
      function (err) {
        if (err) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: 'Failed to create order.' });
        }

        const orderId = this.lastID;
        const stmt = db.prepare(
          `INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
           VALUES (?, ?, ?, ?, ?)`
        );

        let hasError = false;
        cart_items.forEach(item => {
          stmt.run(orderId, item.id, item.name, item.price, item.quantity, (err) => {
            if (err) hasError = true;
          });

          // Decrement product stock
          db.run(`UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?`, [item.quantity, item.id]);
        });

        stmt.finalize();

        if (hasError) {
          db.run('ROLLBACK');
          return res.status(500).json({ error: 'Failed to insert order items.' });
        }

        db.run('COMMIT');

        res.status(201).json({
          message: 'Order placed successfully!',
          order_id: orderId,
          total_amount: totalAmount,
          customer_name,
          customer_email,
          shipping_address,
          status: 'Processing',
          items: cart_items
        });
      }
    );
  });
});

// GET My Orders (Authenticated User)
router.get('/', authenticateToken, (req, res) => {
  const userId = req.user.id;

  db.all('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC', [userId], (err, orders) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch user orders.' });
    }

    if (orders.length === 0) {
      return res.json([]);
    }

    const orderIds = orders.map(o => o.id);
    const placeholders = orderIds.map(() => '?').join(',');

    db.all(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`, orderIds, (err, items) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch order items.' });
      }

      const ordersWithItems = orders.map(order => {
        return {
          ...order,
          items: items.filter(item => item.order_id === order.id)
        };
      });

      res.json(ordersWithItems);
    });
  });
});

// GET All Orders (Admin Only)
router.get('/all', requireAdmin, (req, res) => {
  db.all('SELECT * FROM orders ORDER BY created_at DESC', [], (err, orders) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch all orders.' });
    }

    if (orders.length === 0) {
      return res.json([]);
    }

    const orderIds = orders.map(o => o.id);
    const placeholders = orderIds.map(() => '?').join(',');

    db.all(`SELECT * FROM order_items WHERE order_id IN (${placeholders})`, orderIds, (err, items) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch order items.' });
      }

      const ordersWithItems = orders.map(order => ({
        ...order,
        items: items.filter(item => item.order_id === order.id)
      }));

      res.json(ordersWithItems);
    });
  });
});

// PUT Update Order Status (Admin Only)
router.put('/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body;
  const orderId = req.params.id;

  if (!status) {
    return res.status(400).json({ error: 'Status value is required.' });
  }

  db.run('UPDATE orders SET status = ? WHERE id = ?', [status, orderId], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to update order status.' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Order not found.' });
    }
    res.json({ message: `Order #${orderId} status updated to ${status}.` });
  });
});

module.exports = router;
