import express from "express";
import Razorpay from "razorpay";
import crypto from "crypto";

export default function register({ app, authMiddleware }) {
  const router = express.Router();

  // Create Razorpay instance only when keys are configured (trim to remove .env whitespace)
  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const hasRazorpay = keyId && keySecret;
  console.log(`[Razorpay] ${hasRazorpay ? "Configured (" + keyId.substring(0, 12) + "...)" : "Not configured - add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to backend/.env"}`);
  const razorpay = hasRazorpay
    ? new Razorpay({
        key_id: keyId,
        key_secret: keySecret,
      })
    : null;

  // Create Razorpay order
  router.post("/create-order", authMiddleware, async (req, res) => {
    try {
      const { amount, currency = "INR", receipt } = req.body || {};
      
      if (!amount || amount <= 0) {
        return res.status(400).json({ error: "Amount is required" });
      }

      if (!razorpay) {
        return res.status(500).json({ error: "Razorpay credentials not configured" });
      }

      const options = {
        amount: Math.round(amount * 100), // Convert to paise
        currency: currency,
        receipt: receipt || `receipt_${Date.now()}`,
      };

      const order = await razorpay.orders.create(options);
      
      res.json({
        id: order.id,
        amount: order.amount,
        currency: order.currency,
        receipt: order.receipt,
      });
    } catch (e) {
      console.error("Razorpay order creation error:", e);
      const statusCode = e?.statusCode || e?.status;
      const desc = e?.error?.description || e?.message || "";
      if (statusCode === 401 || (desc && desc.toLowerCase().includes("authentication"))) {
        return res.status(500).json({
          error: "Razorpay auth failed. Regenerate keys at dashboard.razorpay.com/app/keys (Generate Test/Live Key), update backend/.env, then restart backend. Or use Cash on Delivery.",
        });
      }
      res.status(500).json({ error: "Failed to create payment order" });
    }
  });

  // Get Razorpay public key (for frontend)
  router.get("/get-key", authMiddleware, (req, res) => {
    try {
      if (!keyId) {
        return res.status(500).json({ error: "Razorpay not configured" });
      }
      res.json({ key_id: keyId });
    } catch (e) {
      res.status(500).json({ error: "Failed to get Razorpay key" });
    }
  });

  // Verify Razorpay payment
  router.post("/verify-payment", authMiddleware, async (req, res) => {
    try {
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

      if (
        typeof razorpay_order_id !== "string" || !razorpay_order_id ||
        typeof razorpay_payment_id !== "string" || !razorpay_payment_id ||
        typeof razorpay_signature !== "string" || !razorpay_signature
      ) {
        return res.status(400).json({ error: "Payment verification data required" });
      }
      if (!keySecret) {
        return res.status(400).json({ error: "Razorpay secret not configured" });
      }

      const text = `${razorpay_order_id}|${razorpay_payment_id}`;
      const generated_signature = crypto
        .createHmac("sha256", keySecret)
        .update(text)
        .digest("hex");

      const expectedBuf = Buffer.from(generated_signature, "utf8");
      const actualBuf = Buffer.from(razorpay_signature, "utf8");
      if (expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        res.json({ 
          success: true, 
          payment_id: razorpay_payment_id,
          order_id: razorpay_order_id 
        });
      } else {
        res.status(400).json({ error: "Payment verification failed" });
      }
    } catch (e) {
      console.error("Payment verification error:", e);
      res.status(500).json({ error: "Failed to verify payment" });
    }
  });

  app.use("/api/payments", router);
}





