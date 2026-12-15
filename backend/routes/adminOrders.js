import express from "express";
import { sendPushToTopic, sendPushToUser } from "../utils/fcm.js";

export default function register({ app, getDb, authMiddleware, adminOnly, getOrders, setOrders, saveOrders }) {
  const router = express.Router();

  router.get("/", authMiddleware, adminOnly, async (req, res) => {
    try {
      const db = getDb();
      if (db) {
        const list = await db.collection("orders").find({}).sort({ createdAt: -1 }).toArray();
        return res.json(list.map((o) => {
          const items = Array.isArray(o.items) ? o.items : [];
          const computedTotal = items.reduce((sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 1), 0);
          return {
            id: o.id || String(o._id),
            trackingId: o.trackingId || null,
            user: o.user,
            items,
            total: o.total ?? computedTotal,
            status: o.status || "placed",
            createdAt: o.createdAt || Date.now(),
            shipping: o.shipping || null,
          };
        }));
      }
      const arr = Object.entries(getOrders()).flatMap(([email, list]) => (Array.isArray(list) ? list.map((o) => ({ ...o, user: email })) : []));
      arr.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
      res.json(arr);
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.get("/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
      const id = req.params.id;
      const db = getDb();
      if (db) {
        const o = await db.collection("orders").findOne({ $or: [{ id }, { _id: id }] });
        if (!o) return res.status(404).json({ error: "Not found" });
        return res.json({ id: o.id || String(o._id), trackingId: o.trackingId || null, user: o.user, items: o.items || [], status: o.status || "placed", createdAt: o.createdAt || Date.now(), shipping: o.shipping || null });
      }
      const orders = getOrders();
      for (const email of Object.keys(orders)) {
        const list = Array.isArray(orders[email]) ? orders[email] : [];
        const o = list.find((x) => x.id === id);
        if (o) return res.json({ ...o, user: email });
      }
      res.status(404).json({ error: "Not found" });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.put("/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
      const id = req.params.id;
      const { status } = req.body || {};
      if (!status) return res.status(400).json({ error: "status required" });
      const db = getDb();
      if (db) {
        const existing = await db.collection("orders").findOne({ $or: [{ id }, { _id: id }] });
        if (!existing) return res.status(404).json({ error: "Not found" });
        await db.collection("orders").updateOne({ $or: [{ id }, { _id: id }] }, { $set: { status } });
        sendPushToUser({
          db,
          email: existing.user,
          title: `Order #${existing.id || id} Update`,
          body: `Your order status is now ${String(status).toUpperCase()}.`,
          data: { type: "order", orderId: existing.id || id, status },
        });
        return res.json({ success: true });
      }
      const orders = getOrders();
      let updated = false;
      let targetEmail = null;
      for (const email of Object.keys(orders)) {
        const list = Array.isArray(orders[email]) ? orders[email] : [];
        const idx = list.findIndex((o) => o.id === id);
        if (idx >= 0) { list[idx].status = status; orders[email] = list; updated = true; targetEmail = email; break; }
      }
      if (!updated) return res.status(404).json({ error: "Not found" });
      setOrders(orders);
      saveOrders();
      if (targetEmail) {
        sendPushToUser({
          email: targetEmail,
          title: `Order #${id} Update`,
          body: `Your order status is now ${String(status).toUpperCase()}.`,
          data: { type: "order", orderId: id, status },
        });
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  const STAGES = ["placed", "dispatched", "in_transit", "out_for_delivery", "delivered"];

  router.put("/:id/item/:pid", authMiddleware, adminOnly, async (req, res) => {
    try {
      const id = req.params.id;
      const pid = req.params.pid;
      const { stage } = req.body || {};
      if (!stage || !STAGES.includes(stage)) return res.status(400).json({ error: "invalid stage" });
      const stageIdx = STAGES.indexOf(stage);
      const db = getDb();
      if (db) {
        const order = await db.collection("orders").findOne({ $or: [{ id }, { _id: id }] });
        if (!order) return res.status(404).json({ error: "Not found" });
        const items = Array.isArray(order.items) ? order.items : [];
        const idx = items.findIndex((it) => it.productId === pid);
        if (idx === -1) return res.status(404).json({ error: "Item not found" });
        const progress = items[idx].progress || {};
        let currentIdx = -1;
        for (let i = STAGES.length - 1; i >= 0; i--) {
          if (progress[STAGES[i]]) { currentIdx = i; break; }
        }
        if (currentIdx < 0 && stage !== "placed") return res.status(400).json({ error: "Stages must be checked one by one; set placed first" });
        if (currentIdx >= 0 && stageIdx !== currentIdx + 1) return res.status(400).json({ error: "Stages must be checked one by one in order" });
        progress[stage] = Date.now();
        items[idx].progress = progress;
        const nextStatus = STAGES.findLast((s) => progress[s]) || order.status;
        await db.collection("orders").updateOne({ $or: [{ id }, { _id: id }] }, { $set: { items, status: nextStatus } });
        sendPushToUser({
          db,
          email: order.user,
          title: `Order #${order.id || id} Update`,
          body: `Your order status is now ${String(nextStatus).toUpperCase()}.`,
          data: { type: "order", orderId: order.id || id, status: nextStatus },
        });
        return res.json({ success: true });
      }
      const orders = getOrders();
      let found = false;
      let targetEmail = null;
      let updatedStatus = stage;
      for (const email of Object.keys(orders)) {
        const list = Array.isArray(orders[email]) ? orders[email] : [];
        const oIdx = list.findIndex((o) => o.id === id);
        if (oIdx >= 0) {
          const items = Array.isArray(list[oIdx].items) ? list[oIdx].items : [];
          const iIdx = items.findIndex((it) => it.productId === pid);
          if (iIdx === -1) break;
          const progress = items[iIdx].progress || {};
          let currentIdx = -1;
          for (let i = STAGES.length - 1; i >= 0; i--) {
            if (progress[STAGES[i]]) { currentIdx = i; break; }
          }
          if (currentIdx < 0 && stage !== "placed") return res.status(400).json({ error: "Stages must be checked one by one; set placed first" });
          if (currentIdx >= 0 && stageIdx !== currentIdx + 1) return res.status(400).json({ error: "Stages must be checked one by one in order" });
          progress[stage] = Date.now();
          items[iIdx].progress = progress;
          const nextStatus = STAGES.findLast((s) => progress[s]) || list[oIdx].status;
          list[oIdx].items = items;
          list[oIdx].status = nextStatus;
          orders[email] = list;
          setOrders(orders);
          saveOrders();
          found = true;
          targetEmail = email;
          updatedStatus = nextStatus;
          break;
        }
      }
      if (!found) return res.status(404).json({ error: "Not found" });
      if (targetEmail) {
        sendPushToUser({
          email: targetEmail,
          title: `Order #${id} Update`,
          body: `Your order status is now ${String(updatedStatus).toUpperCase()}.`,
          data: { type: "order", orderId: id, status: updatedStatus },
        });
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.post("/notify", authMiddleware, adminOnly, async (req, res) => {
    try {
      const { email, title, body } = req.body || {};
      if (!title || !body) {
        return res.status(400).json({ error: "title and body required" });
      }
      const db = getDb();
      if (typeof email === "string" && email.trim()) {
        await sendPushToUser({
          db,
          email: email.trim().toLowerCase(),
          title: String(title).trim(),
          body: String(body).trim(),
          data: { type: "update" },
        });
      } else {
        await sendPushToTopic({
          topic: "all_users",
          title: String(title).trim(),
          body: String(body).trim(),
          data: { type: "update" },
        });
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed to send notification" });
    }
  });

  app.use("/api/admin/orders", router);
}