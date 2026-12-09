import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const notificationsFile = path.resolve(__dirname, "../data/notifications.json");

const clients = new Map(); // res -> { email, role }
let storedNotifications = [];

function loadStored() {
  try {
    if (fs.existsSync(notificationsFile)) {
      const parsed = JSON.parse(fs.readFileSync(notificationsFile, "utf8"));
      if (Array.isArray(parsed)) storedNotifications = parsed;
    }
  } catch {
    storedNotifications = [];
  }
}

function saveStored() {
  try {
    fs.mkdirSync(path.dirname(notificationsFile), { recursive: true });
    fs.writeFileSync(
      notificationsFile,
      JSON.stringify(storedNotifications.slice(0, 200), null, 2)
    );
  } catch {}
}

loadStored();

export function addSseClient(res, { email = null, role = "guest" } = {}) {
  clients.set(res, {
    email: email ? String(email).toLowerCase() : null,
    role: role || "guest",
  });
}

export function removeSseClient(res) {
  clients.delete(res);
}

export function publishNotification({
  targetType = "all", // 'all', 'user', 'admin'
  email = null,
  title,
  body,
  data = {},
}) {
  if (!title || !body) return null;
  const entry = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    targetType,
    email: email ? String(email).toLowerCase() : null,
    title: String(title),
    body: String(body),
    type: String(data?.type || "update"),
    data,
    createdAt: Date.now(),
  };

  storedNotifications = [entry, ...storedNotifications].slice(0, 200);
  saveStored();

  const payload = `event: notification\ndata: ${JSON.stringify(entry)}\n\n`;
  for (const [res, client] of clients.entries()) {
    const matches =
      targetType === "all" ||
      (targetType === "admin" && client.role === "admin") ||
      (targetType === "user" &&
        entry.email &&
        client.email &&
        client.email === entry.email);
    if (matches) {
      try {
        res.write(payload);
      } catch {
        clients.delete(res);
      }
    }
  }
  return entry;
}

export function getNotificationsForUser({ email = null, role = "guest" } = {}) {
  const normEmail = email ? String(email).toLowerCase() : null;
  return storedNotifications
    .filter(
      (n) =>
        n.targetType === "all" ||
        (n.targetType === "admin" && role === "admin") ||
        (n.targetType === "user" && normEmail && n.email === normEmail)
    )
    .slice(0, 50);
}

