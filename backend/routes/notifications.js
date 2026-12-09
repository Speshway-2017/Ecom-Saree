import express from "express";
import jwt from "jsonwebtoken";
import {
  addSseClient,
  getNotificationsForUser,
  removeSseClient,
} from "../utils/notificationHub.js";

export default function register({ app, jwtSecret }) {
  const router = express.Router();

  function resolveUser(req) {
    const authHeader = req.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    const token = bearer || (typeof req.query.token === "string" ? req.query.token : null);
    if (!token) return { email: null, role: "guest" };
    try {
      const decoded = jwt.verify(token, jwtSecret);
      return {
        email: decoded?.email ? String(decoded.email).toLowerCase() : null,
        role: decoded?.role || "user",
      };
    } catch {
      return { email: null, role: "guest" };
    }
  }

  router.get("/", (req, res) => {
    const user = resolveUser(req);
    res.json({ notifications: getNotificationsForUser(user) });
  });

  router.get("/stream", (req, res) => {
    const user = resolveUser(req);
    req.socket?.setTimeout(0);
    req.socket?.setKeepAlive(true);
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();
    res.write(": connected\n\n");

    addSseClient(res, user);
    const keepAlive = setInterval(() => {
      try {
        res.write(": ping\n\n");
      } catch {
        clearInterval(keepAlive);
        removeSseClient(res);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(keepAlive);
      removeSseClient(res);
    });
  });

  app.use("/api/notifications", router);
}

