import express from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { sendPushToUser } from "../utils/fcm.js";

export default function register({
  app,
  getDb,
  authMiddleware,
  adminOnly,
  jwtSecret,
  dataDir,
}) {
  const router = express.Router();
  const supportFilePath = path.join(dataDir, "support.json");
  const supportCreateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many support requests. Please try again later." },
  });

  const readFileTickets = () => {
    try {
      if (!fs.existsSync(supportFilePath)) return [];
      const raw = fs.readFileSync(supportFilePath, "utf8");
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const writeFileTickets = (list) => {
    try {
      if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
      fs.writeFileSync(supportFilePath, JSON.stringify(list, null, 2), "utf8");
    } catch (e) {
      console.error("Failed to save support.json:", e);
    }
  };

  const extractOptionalEmail = (req) => {
    try {
      const auth = req.headers.authorization || "";
      if (!auth.startsWith("Bearer ")) return null;
      const token = auth.slice(7).trim();
      if (!token) return null;
      const payload = jwt.verify(token, jwtSecret);
      return payload?.email ? String(payload.email).toLowerCase() : null;
    } catch {
      return null;
    }
  };

  // Customer submits a support message (public or authenticated)
  router.post("/", supportCreateLimiter, async (req, res) => {
    try {
      const { name, email, subject, message } = req.body || {};
      const cleanName = String(name || "").trim().slice(0, 120);
      const cleanEmail = String(email || "").trim().toLowerCase().slice(0, 160);
      const cleanSubject = String(subject || "").trim().slice(0, 200);
      const cleanMessage = String(message || "").trim().slice(0, 4000);

      if (!cleanName || !cleanEmail || !cleanMessage) {
        return res.status(400).json({ error: "Name, email, and message are required" });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return res.status(400).json({ error: "Invalid email address" });
      }

      const authEmail = extractOptionalEmail(req);
      const now = Date.now();
      const ticket = {
        id: `SUP-${now}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`,
        userEmail: authEmail || cleanEmail,
        name: cleanName,
        email: cleanEmail,
        subject: cleanSubject || "General Inquiry",
        message: cleanMessage,
        status: "open",
        replies: [],
        createdAt: now,
        updatedAt: now,
      };

      const db = getDb();
      if (db) {
        await db.collection("support_messages").insertOne({ ...ticket });
      } else {
        const list = readFileTickets();
        list.unshift(ticket);
        writeFileTickets(list);
      }

      res.status(201).json({ success: true, ticket });
    } catch (e) {
      console.error("POST /api/support error:", e);
      res.status(500).json({ error: "Failed to send support message" });
    }
  });

  // Logged-in customer views their own support messages & admin replies
  router.get("/my", authMiddleware, async (req, res) => {
    try {
      const userEmail = String(req.user?.email || "").toLowerCase();
      if (!userEmail) return res.json([]);

      const db = getDb();
      if (db) {
        const list = await db
          .collection("support_messages")
          .find({ $or: [{ userEmail }, { email: userEmail }] })
          .sort({ updatedAt: -1, createdAt: -1 })
          .toArray();
        return res.json(list);
      }

      const list = readFileTickets()
        .filter(
          (t) =>
            String(t.userEmail || "").toLowerCase() === userEmail ||
            String(t.email || "").toLowerCase() === userEmail
        )
        .sort((a, b) => Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0));
      res.json(list);
    } catch (e) {
      console.error("GET /api/support/my error:", e);
      res.status(500).json({ error: "Failed to load your support messages" });
    }
  });

  // Logged-in customer adds a follow-up reply to their own ticket
  router.post("/:id/customer-reply", authMiddleware, async (req, res) => {
    try {
      const id = req.params.id;
      const userEmail = String(req.user?.email || "").toLowerCase();
      const text = String(req.body?.message || "").trim().slice(0, 4000);
      if (!text) return res.status(400).json({ error: "Message is required" });

      const now = Date.now();
      const replyObj = {
        id: `REP-${now}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        sender: "customer",
        message: text,
        createdAt: now,
      };

      const db = getDb();
      if (db) {
        const existing = await db.collection("support_messages").findOne({ id });
        if (!existing) return res.status(404).json({ error: "Ticket not found" });
        const ownerMatch =
          String(existing.userEmail || "").toLowerCase() === userEmail ||
          String(existing.email || "").toLowerCase() === userEmail;
        if (!ownerMatch) return res.status(403).json({ error: "Forbidden" });

        await db.collection("support_messages").updateOne(
          { id },
          {
            $push: { replies: replyObj },
            $set: { status: "open", updatedAt: now },
          }
        );
        const updated = await db.collection("support_messages").findOne({ id });
        return res.json({ success: true, ticket: updated });
      }

      const list = readFileTickets();
      const idx = list.findIndex((t) => t.id === id);
      if (idx < 0) return res.status(404).json({ error: "Ticket not found" });
      const ownerMatch =
        String(list[idx].userEmail || "").toLowerCase() === userEmail ||
        String(list[idx].email || "").toLowerCase() === userEmail;
      if (!ownerMatch) return res.status(403).json({ error: "Forbidden" });

      list[idx] = {
        ...list[idx],
        status: "open",
        updatedAt: now,
        replies: [...(Array.isArray(list[idx].replies) ? list[idx].replies : []), replyObj],
      };
      writeFileTickets(list);
      res.json({ success: true, ticket: list[idx] });
    } catch (e) {
      console.error("POST /api/support/:id/customer-reply error:", e);
      res.status(500).json({ error: "Failed to send follow-up" });
    }
  });

  // Admin: list all customer support messages
  router.get("/admin", authMiddleware, adminOnly, async (_req, res) => {
    try {
      const db = getDb();
      if (db) {
        const list = await db
          .collection("support_messages")
          .find({})
          .sort({ updatedAt: -1, createdAt: -1 })
          .toArray();
        return res.json(list);
      }

      const list = readFileTickets().sort(
        (a, b) => Number(b.updatedAt || b.createdAt || 0) - Number(a.updatedAt || a.createdAt || 0)
      );
      res.json(list);
    } catch (e) {
      console.error("GET /api/support/admin error:", e);
      res.status(500).json({ error: "Failed to load support messages" });
    }
  });

  // Admin: reply to a customer support message
  router.post("/admin/:id/reply", authMiddleware, adminOnly, async (req, res) => {
    try {
      const id = req.params.id;
      const text = String(req.body?.reply || "").trim().slice(0, 4000);
      if (!text) return res.status(400).json({ error: "Reply message is required" });

      const now = Date.now();
      const replyObj = {
        id: `REP-${now}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        sender: "admin",
        message: text,
        createdAt: now,
      };

      const db = getDb();
      let ticket = null;

      if (db) {
        const existing = await db.collection("support_messages").findOne({ id });
        if (!existing) return res.status(404).json({ error: "Message not found" });

        await db.collection("support_messages").updateOne(
          { id },
          {
            $push: { replies: replyObj },
            $set: { status: "replied", updatedAt: now },
          }
        );
        ticket = await db.collection("support_messages").findOne({ id });
      } else {
        const list = readFileTickets();
        const idx = list.findIndex((t) => t.id === id);
        if (idx < 0) return res.status(404).json({ error: "Message not found" });
        list[idx] = {
          ...list[idx],
          status: "replied",
          updatedAt: now,
          replies: [...(Array.isArray(list[idx].replies) ? list[idx].replies : []), replyObj],
        };
        writeFileTickets(list);
        ticket = list[idx];
      }

      const targetEmail = ticket?.userEmail || ticket?.email;
      if (targetEmail) {
        sendPushToUser({
          db,
          email: targetEmail,
          title: "Customer Support Reply",
          body: text,
          data: { type: "support", ticketId: ticket.id },
        });
      }

      res.json({ success: true, ticket });
    } catch (e) {
      console.error("POST /api/support/admin/:id/reply error:", e);
      res.status(500).json({ error: "Failed to send reply" });
    }
  });

  app.use("/api/support", router);
}

