import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { publishNotification } from "./notificationHub.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let messagingPromise = null;

async function getMessaging() {
  if (messagingPromise) return messagingPromise;
  messagingPromise = (async () => {
    try {
      const { default: admin } = await import("firebase-admin");
      if (!admin.apps.length) {
        let serviceAccount = null;
        if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
          serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
        } else {
          const saPath =
            process.env.FIREBASE_SERVICE_ACCOUNT_PATH ||
            path.resolve(__dirname, "../firebase-service-account.json");
          if (fs.existsSync(saPath)) {
            serviceAccount = JSON.parse(fs.readFileSync(saPath, "utf8"));
          }
        }
        if (!serviceAccount) return null;
        admin.initializeApp({
          credential: admin.credential.cert(serviceAccount),
        });
      }
      return admin.messaging();
    } catch {
      return null;
    }
  })();
  return messagingPromise;
}

function readLocalUsers(getFileUsers) {
  if (typeof getFileUsers === "function") {
    return getFileUsers() || [];
  }
  const usersPath = path.resolve(__dirname, "../data/users.json");
  if (!fs.existsSync(usersPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(usersPath, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function toStringData(data) {
  return Object.fromEntries(
    Object.entries(data || {}).map(([k, v]) => [k, String(v ?? "")])
  );
}

export async function sendPushToTokens({ tokens, title, body, data = {} }) {
  try {
    const messaging = await getMessaging();
    if (!messaging) return;
    const cleanTokens = [
      ...new Set((tokens || []).filter((t) => typeof t === "string" && t.trim())),
    ];
    if (!cleanTokens.length) return;

    await messaging.sendEachForMulticast({
      tokens: cleanTokens,
      notification: { title, body },
      data: toStringData(data),
      android: {
        priority: "high",
        notification: { channelId: "savitri_updates_popup" },
      },
      apns: {
        payload: { aps: { sound: "default" } },
      },
    });
  } catch (e) {
    console.warn("[fcm] multicast push failed:", e?.message || e);
  }
}

export async function sendPushToTopic({ topic, title, body, data = {} }) {
  if (!topic) return;
  if (topic === "all_users") {
    publishNotification({ targetType: "all", title, body, data });
  }
  try {
    const messaging = await getMessaging();
    if (!messaging) return;
    await messaging.send({
      topic,
      notification: { title, body },
      data: toStringData(data),
      android: {
        priority: "high",
        notification: { channelId: "savitri_updates_popup" },
      },
      apns: {
        payload: { aps: { sound: "default" } },
      },
    });
  } catch (e) {
    console.warn("[fcm] topic push failed:", e?.message || e);
  }
}

export async function sendPushToUser({
  db,
  getFileUsers,
  email,
  title,
  body,
  data = {},
}) {
  if (!email) return;
  publishNotification({ targetType: "user", email, title, body, data });
  try {
    let tokens = [];
    if (db) {
      const user = await db.collection("users").findOne({ email });
      if (user && Array.isArray(user.fcmTokens)) {
        tokens = user.fcmTokens;
      }
    } else {
      const users = readLocalUsers(getFileUsers);
      const user = users.find((u) => u.email === email);
      if (user && Array.isArray(user.fcmTokens)) {
        tokens = user.fcmTokens;
      }
    }
    await sendPushToTokens({ tokens, title, body, data });
  } catch (e) {
    console.warn("[fcm] user push failed:", e?.message || e);
  }
}

export async function sendPushToAdmins({
  db,
  getFileUsers,
  title,
  body,
  data = {},
}) {
  publishNotification({ targetType: "admin", title, body, data });
  try {
    let tokens = [];
    if (db) {
      const admins = await db
        .collection("users")
        .find({ role: "admin" })
        .toArray();
      tokens = admins.flatMap((u) =>
        Array.isArray(u.fcmTokens) ? u.fcmTokens : []
      );
    } else {
      const users = readLocalUsers(getFileUsers);
      tokens = users
        .filter((u) => u.role === "admin")
        .flatMap((u) => (Array.isArray(u.fcmTokens) ? u.fcmTokens : []));
    }
    await sendPushToTokens({ tokens, title, body, data });
    await sendPushToTopic({ topic: "admin_alerts", title, body, data });
  } catch (e) {
    console.warn("[fcm] admin push failed:", e?.message || e);
  }
}
