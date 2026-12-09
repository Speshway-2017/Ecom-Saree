import express from "express";
import crypto from "crypto";
import { sendPushToAdmins, sendPushToUser } from "../utils/fcm.js";

// Generate a 12-digit tracking ID
function generateTrackingId() {
  // Generate a random 12-digit number
  const min = 100000000000; // 12 digits minimum
  const max = 999999999999; // 12 digits maximum
  return String(Math.floor(Math.random() * (max - min + 1)) + min);
}

export default function register({ app, getDb, authMiddleware, adminOnly, getOrders, setOrders, saveOrders, getLastCheckout, setLastCheckout, getProducts, setProducts, saveProducts, getCarts, setCarts, saveCarts }) {
  const router = express.Router();
  
  // Public endpoint to track order by tracking ID (no auth required)
  router.get("/track/:trackingId", async (req, res) => {
    try {
      const { trackingId } = req.params;
      if (!trackingId || trackingId.length !== 12 || !/^\d+$/.test(trackingId)) {
        return res.status(400).json({ error: "Invalid tracking ID" });
      }

      const db = getDb();
      if (db) {
        let order = await db.collection("orders").findOne({ trackingId });
        if (!order) {
          order = await db.collection("orders").findOne({ "items.trackingId": trackingId });
        }
        if (!order) return res.status(404).json({ error: "Order not found" });
        const { user, ...orderData } = order;
        return res.json(orderData);
      }

      const orders = getOrders();
      let foundOrder = null;
      for (const userEmail in orders) {
        const userOrders = Array.isArray(orders[userEmail]) ? orders[userEmail] : [];
        foundOrder = userOrders.find((o) => o.trackingId === trackingId || (Array.isArray(o.items) && o.items.some((it) => it.trackingId === trackingId)));
        if (foundOrder) break;
      }

      if (!foundOrder) return res.status(404).json({ error: "Order not found" });

      const { user, ...orderData } = foundOrder;
      res.json(orderData);
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.get("/", authMiddleware, async (req, res) => {
    try {
      const db = getDb();
      if (db) {
        const list = await db.collection("orders").find({ user: req.user.email }).sort({ createdAt: -1 }).toArray();
        return res.json(list);
      }
      const list = Array.isArray(getOrders()[req.user.email]) ? getOrders()[req.user.email] : [];
      res.json(list);
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.get("/:id", authMiddleware, async (req, res) => {
    try {
      const db = getDb();
      if (db) {
        const item = await db.collection("orders").findOne({ id: req.params.id, user: req.user.email });
        if (!item) return res.status(404).json({ error: "Not found" });
        return res.json(item);
      }
      const list = Array.isArray(getOrders()[req.user.email]) ? getOrders()[req.user.email] : [];
      const item = list.find((o) => o.id === req.params.id);
      if (!item) return res.status(404).json({ error: "Not found" });
      res.json(item);
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.put("/:id/pay", authMiddleware, async (req, res) => {
    try {
      const id = req.params.id;
      const email = req.user.email;
      const { razorpay_payment_id, razorpay_order_id } = req.body || {};
      const db = getDb();
      if (db) {
        const r = await db.collection("orders").updateOne(
          { id, user: email },
          {
            $set: {
              paymentMethod: "razorpay",
              paymentStatus: "paid",
              ...(razorpay_payment_id ? { razorpayPaymentId: razorpay_payment_id } : {}),
              ...(razorpay_order_id ? { razorpayOrderId: razorpay_order_id } : {}),
              "shipping.payment": "razorpay",
            },
          }
        );
        if (!r.matchedCount) return res.status(404).json({ error: "Order not found" });
        sendPushToUser({
          db,
          email,
          title: "Payment Received",
          body: `Online payment confirmed for order #${id}.`,
          data: { type: "order", orderId: id },
        });
        return res.json({ success: true });
      }

      const orders = getOrders();
      const list = Array.isArray(orders[email]) ? orders[email] : [];
      const idx = list.findIndex((o) => o.id === id);
      if (idx < 0) return res.status(404).json({ error: "Order not found" });
      list[idx].paymentMethod = "razorpay";
      list[idx].paymentStatus = "paid";
      if (razorpay_payment_id) list[idx].razorpayPaymentId = razorpay_payment_id;
      if (razorpay_order_id) list[idx].razorpayOrderId = razorpay_order_id;
      if (list[idx].shipping && typeof list[idx].shipping === "object") {
        list[idx].shipping.payment = "razorpay";
      }
      orders[email] = list;
      setOrders(orders);
      saveOrders();
      sendPushToUser({
        email,
        title: "Payment Received",
        body: `Online payment confirmed for order #${id}.`,
        data: { type: "order", orderId: id },
      });
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed to update payment" });
    }
  });

  router.post("/", authMiddleware, async (req, res) => {
    try {
      const db = getDb();
      let items = Array.isArray(req.body?.items) ? req.body.items : [];
      if (!items.length) {
        if (db) {
          const cartItems = await db.collection("cart").find({ user: req.user.email }).toArray();
          items = cartItems.map((c) => ({ productId: c.productId, quantity: Number(c.quantity || 1) }));
        } else {
          const carts = getCarts();
          const list = Array.isArray(carts[req.user.email]) ? carts[req.user.email] : [];
          items = list.map((c) => ({ productId: c.productId, quantity: Number(c.quantity || 1) }));
        }
      }
      if (!items.length) return res.status(400).json({ error: "Cart is empty" });
      if (db) {
        const map = new Map((await db.collection("products").find({ id: { $in: items.map((it) => it.productId) } }).toArray()).map((p) => [p.id, p]));
        const enriched = items.map((it) => {
          const p = map.get(it.productId) || {};
          const itemTrackingId = generateTrackingId();
          return { productId: it.productId, trackingId: itemTrackingId, quantity: Number(it.quantity || 1), price: Number(p.price || 0), name: p.name || "", image: (p.images || [])[0] || "", progress: { placed: Date.now() } };
        });
        const orderTrackingId = enriched.length ? enriched[0].trackingId : generateTrackingId();
        const order = { id: crypto.randomUUID(), trackingId: orderTrackingId, user: req.user.email, items: enriched, status: "placed", createdAt: Date.now(), shipping: getLastCheckout()?.[req.user.email] || null };
        await db.collection("orders").insertOne(order);
        await db.collection("cart").deleteMany({ user: req.user.email });
        // Decrement product stock in real time
        for (const it of enriched) {
          const pid = it.productId;
          const qty = Number(it.quantity || 1);
          let p = await db.collection("products").findOne({ id: pid });
          if (!p && /^\d+$/.test(pid)) {
            p = await db.collection("products").findOne({ id: Number(pid) }) || await db.collection("products").findOne({ id: String(Number(pid)) });
          }
          if (p) {
            const current = Number(p.stock) ?? 0;
            const newStock = current > 0 ? Math.max(1, current - qty) : 0;
            await db.collection("products").updateOne({ id: p.id }, { $set: { stock: newStock } });
          }
        }
        sendPushToUser({
          db,
          email: req.user.email,
          title: "Order Placed Successfully",
          body: `Your order #${order.id} is confirmed and being prepared.`,
          data: { type: "order", orderId: order.id },
        });
        sendPushToAdmins({
          db,
          title: "New Order Received",
          body: `Order #${order.id} placed by ${req.user.email}.`,
          data: { type: "admin_order", orderId: order.id, user: req.user.email },
        });
        return res.json(order);
      }
      const products = getProducts() || [];
      const pmap = new Map(products.map((p) => [p.id, p]));
      const enriched = items.map((it) => {
        const p = pmap.get(it.productId) || {};
        const itemTrackingId = generateTrackingId();
        return { productId: it.productId, trackingId: itemTrackingId, quantity: Number(it.quantity || 1), price: Number(p.price || 0), name: p.name || "", image: (p.images || [])[0] || "", progress: { placed: Date.now() } };
      });
      const orderTrackingId = enriched.length ? enriched[0].trackingId : generateTrackingId();
      const order = { id: String(Date.now()), trackingId: orderTrackingId, user: req.user.email, items: enriched, status: "placed", createdAt: Date.now(), shipping: getLastCheckout()?.[req.user.email] || null };
      const orders = getOrders();
      const list = Array.isArray(orders[req.user.email]) ? orders[req.user.email] : [];
      orders[req.user.email] = [order, ...list];
      setOrders(orders);
      saveOrders();
      // Decrement product stock in real time (JSON storage)
      if (typeof setProducts === "function" && typeof saveProducts === "function") {
        const products = getProducts() || [];
        const byId = new Map(products.map((p) => [String(p.id), p]));
        for (const it of enriched) {
          const p = byId.get(String(it.productId));
          if (p) {
            const current = Number(p.stock) ?? 0;
            p.stock = current > 0 ? Math.max(1, current - Number(it.quantity || 1)) : 0;
          }
        }
        setProducts(products);
        saveProducts();
      }
      const carts = getCarts();
      carts[req.user.email] = [];
      setCarts(carts);
      if (typeof saveCarts === "function") saveCarts();
      sendPushToUser({
        email: req.user.email,
        title: "Order Placed Successfully",
        body: `Your order #${order.id} is confirmed and being prepared.`,
        data: { type: "order", orderId: order.id },
      });
      sendPushToAdmins({
        title: "New Order Received",
        body: `Order #${order.id} placed by ${req.user.email}.`,
        data: { type: "admin_order", orderId: order.id, user: req.user.email },
      });
      res.json(order);
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  

  app.post("/api/checkout", authMiddleware, (req, res) => {
    try {
      const email = req.user?.email;
      const prev = getLastCheckout();
      const next = { ...(req.body || {}), date: Date.now() };
      prev[email] = next;
      setLastCheckout(prev);
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  app.use("/api/orders", router);
}