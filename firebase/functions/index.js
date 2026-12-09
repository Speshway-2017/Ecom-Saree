import { initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";

initializeApp();
const db = getFirestore();
const messaging = getMessaging();

const androidConfig = {
  priority: "high",
  notification: { channelId: "savitri_updates_popup" },
};

const apnsConfig = {
  payload: { aps: { sound: "default" } },
};

async function sendToCustomerEmail(email, title, body, data = {}) {
  if (!email) return;
  const snap = await db.collection("users").where("email", "==", email).limit(1).get();
  if (snap.empty) return;
  const tokens = snap.docs[0].data()?.fcmTokens;
  if (!Array.isArray(tokens) || !tokens.length) return;
  await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body },
    data,
    android: androidConfig,
    apns: apnsConfig,
  });
}

export const onOrderCreated = onDocumentCreated("orders/{orderId}", async (event) => {
  const order = event.data?.data();
  if (!order) return;
  const orderId = event.params.orderId;
  const email = order.customerEmail || order.user || "";

  await messaging.send({
    topic: "admin_alerts",
    notification: {
      title: "New Order Received",
      body: `Order #${orderId} placed by ${email || "a customer"}.`,
    },
    data: { type: "admin_order", orderId },
    android: androidConfig,
    apns: apnsConfig,
  });

  await sendToCustomerEmail(
    email,
    "Order Placed Successfully",
    `Your order #${orderId} is confirmed and being prepared.`,
    { type: "order", orderId }
  );
});

export const onOrderUpdated = onDocumentUpdated("orders/{orderId}", async (event) => {
  const before = event.data?.before?.data();
  const after = event.data?.after?.data();
  if (!before || !after || before.status === after.status) return;

  const orderId = event.params.orderId;
  const email = after.customerEmail || after.user || "";
  await sendToCustomerEmail(
    email,
    `Order #${orderId} Update`,
    `Your order status is now ${String(after.status).toUpperCase()}.`,
    { type: "order", orderId, status: String(after.status) }
  );
});

export const onNotificationCreated = onDocumentCreated(
  "notifications/{notificationId}",
  async (event) => {
    const doc = event.data?.data();
    if (!doc) return;
    const { targetType, customerEmail, orderId, title, body } = doc;
    if (!title || !body) return;

    if (targetType === "all") {
      await messaging.send({
        topic: "all_users",
        notification: { title, body },
        data: { type: "update" },
        android: androidConfig,
        apns: apnsConfig,
      });
    } else if (customerEmail) {
      await sendToCustomerEmail(customerEmail, title, body, {
        type: targetType || "update",
        orderId: orderId || "",
      });
    }
    await event.data.ref.update({ status: "sent" });
  }
);

