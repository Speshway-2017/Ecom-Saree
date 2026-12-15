import express from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import nodemailer from "nodemailer";
import rateLimit from "express-rate-limit";
import { sendPushToAdmins, sendPushToUser } from "../utils/fcm.js";

// SMTP password: support both SMTP_PASS and SMTP_PASSWORD in .env
const getSmtpPass = () => process.env.SMTP_PASS || process.env.SMTP_PASSWORD || "";

// Validation: must match frontend (lib/validation.ts) exactly.
// Email: trim, lowercase; must have @ and domain (e.g. .com, .in). Only letters, numbers, @ and . allowed.
const EMAIL_FORMAT_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_ALLOWED_REGEX = /^[a-zA-Z0-9@.]*$/;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 18;

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function isValidEmailFormat(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  if (!EMAIL_ALLOWED_REGEX.test(normalized)) return false;
  return EMAIL_FORMAT_REGEX.test(normalized);
}

function isValidPassword(password) {
  if (typeof password !== "string") return false;
  if (password.includes(" ")) return false;
  if (password.length < PASSWORD_MIN_LENGTH) return false;
  if (password.length > PASSWORD_MAX_LENGTH) return false;
  return true;
}

// Name: 3–30 characters, up to 5 digits, letters/numbers and optionally one space (for "First Last")
const NAME_MIN_LENGTH = 3;
const NAME_MAX_LENGTH = 30;
const NAME_MAX_DIGITS = 5;
const NAME_ALLOWED_REGEX = /^[a-zA-Z0-9]+(\s[a-zA-Z0-9]+)?$/;

function validateName(name) {
  if (name == null || name === "") return { valid: true, value: null };
  const trimmed = String(name).trim();
  if (trimmed.length < NAME_MIN_LENGTH) return { valid: false, value: null, error: "Name must be at least 3 characters" };
  if (trimmed.length > NAME_MAX_LENGTH) return { valid: false, value: null, error: "Name must be at most 30 characters" };
  if (!NAME_ALLOWED_REGEX.test(trimmed)) return { valid: false, value: null, error: "Name can only contain letters and numbers (one space allowed for first and last)" };
  const digitCount = (trimmed.match(/\d/g) || []).length;
  if (digitCount > NAME_MAX_DIGITS) return { valid: false, value: null, error: "Name can have at most 5 numbers" };
  return { valid: true, value: trimmed };
}

export default function register({ app, getDb, signToken, getFileUsers, setFileUsers, saveUsers, adminInviteCode, authMiddleware, getCarts, setCarts, saveCarts, getWishlists, setWishlists, saveWishlists }) {
  const router = express.Router();
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many authentication attempts, please try again later" },
  });

  router.post("/register", authLimiter, async (req, res) => {
    try {
      const { email, password, inviteCode, name, phone } = req.body || {};
      if (!email || !password) return res.status(400).json({ error: "Email and password required" });
      const normalizedEmail = normalizeEmail(email);
      if (!normalizedEmail) return res.status(400).json({ error: "Please enter a valid email (letters, numbers, @ and . only)" });
      if (!isValidEmailFormat(normalizedEmail)) return res.status(400).json({ error: "Please enter a valid email (letters, numbers, @ and . only)" });
      if (!isValidPassword(password)) return res.status(400).json({ error: "Password must be 8–18 characters with no spaces" });
      const nameResult = validateName(name);
      if (name && !nameResult.valid) return res.status(400).json({ error: nameResult.error || "Invalid name" });
      const safeName = nameResult.value;
      const safePhone = typeof phone === "string" ? phone.replace(/\D/g, "").slice(-10) : "";
      const db = getDb();
      if (db) {
        const exists = await db.collection("users").findOne({ email: normalizedEmail });
        if (exists) return res.status(400).json({ error: "User already exists" });
        const hash = await bcrypt.hash(password, 10);
        const role = Boolean(adminInviteCode) && inviteCode === adminInviteCode ? "admin" : "user";
        const now = Date.now();
        const user = { email: normalizedEmail, password: hash, role, name: safeName, ...(safePhone ? { phone: safePhone } : {}), createdAt: now, lastLoginAt: now };
        await db.collection("users").insertOne(user);
        const token = signToken(user);
        sendPushToAdmins({
          db,
          title: "New Customer Registered",
          body: `${safeName || normalizedEmail} (${normalizedEmail}) joined Savitri Sarees.`,
          data: { type: "admin_alert", email: normalizedEmail },
        });
        return res.json({ token, user: { email: normalizedEmail, name: safeName, role, ...(safePhone ? { phone: safePhone } : {}) } });
      }
      const fileUsers = getFileUsers();
      if (fileUsers.find((u) => u.email === normalizedEmail)) return res.status(400).json({ error: "User already exists" });
      const hash = await bcrypt.hash(password, 10);
      const role = Boolean(adminInviteCode) && inviteCode === adminInviteCode ? "admin" : "user";
      const user = { email: normalizedEmail, password: hash, role, name: safeName, ...(safePhone ? { phone: safePhone } : {}), createdAt: Date.now() };
      fileUsers.push(user);
      setFileUsers(fileUsers);
      saveUsers();
      const token = signToken(user);
      sendPushToAdmins({
        db: getDb(),
        getFileUsers,
        title: "New Customer Registered",
        body: `${safeName || normalizedEmail} (${normalizedEmail}) joined Savitri Sarees.`,
        data: { type: "admin_alert", email: normalizedEmail },
      });
      res.json({ token, user: { email: normalizedEmail, name: safeName, role, ...(safePhone ? { phone: safePhone } : {}) } });
    } catch (e) {
      res.status(500).json({ error: "Registration failed" });
    }
  });

  router.post("/login", authLimiter, async (req, res) => {
    try {
      const { email, phone, password } = req.body || {};
      const rawIdentifier = typeof email === "string" && email.trim()
        ? email.trim()
        : (typeof phone === "string" ? phone.trim() : "");
      if (!rawIdentifier || !password) return res.status(400).json({ error: "Email or mobile number and password required" });

      const isEmailInput = rawIdentifier.includes("@");
      const normalizedEmail = isEmailInput ? normalizeEmail(rawIdentifier) : "";
      const phoneDigits = !isEmailInput ? rawIdentifier.replace(/\D/g, "").slice(-10) : "";

      if (isEmailInput) {
        if (!normalizedEmail || !isValidEmailFormat(normalizedEmail)) {
          return res.status(400).json({ error: "Please enter a valid email (letters, numbers, @ and . only)" });
        }
      } else if (phoneDigits.length !== 10) {
        return res.status(400).json({ error: "Please enter a valid email or 10-digit mobile number" });
      }

      const db = getDb();
      if (db) {
        const phoneVariants = [phoneDigits, `+91${phoneDigits}`, `+91 ${phoneDigits}`, Number(phoneDigits)];
        const query = isEmailInput
          ? { email: normalizedEmail }
          : { phone: { $in: phoneVariants } };
        let candidates = await db.collection("users").find(query).toArray();
        let user = null;
        for (const candidate of candidates) {
          if (await bcrypt.compare(password, candidate.password)) {
            user = candidate;
            break;
          }
        }
        if (!user && !isEmailInput) {
          const orderMatches = await db
            .collection("orders")
            .find({ "shipping.phone": { $in: phoneVariants } }, { projection: { user: 1 } })
            .sort({ createdAt: -1 })
            .limit(20)
            .toArray();
          const orderEmails = [...new Set(orderMatches.map((o) => o.user).filter(Boolean))];
          if (orderEmails.length > 0) {
            candidates = await db.collection("users").find({ email: { $in: orderEmails } }).toArray();
            for (const candidate of candidates) {
              if (await bcrypt.compare(password, candidate.password)) {
                user = candidate;
                await db.collection("users").updateOne(
                  { email: candidate.email },
                  { $set: { phone: phoneDigits } }
                );
                break;
              }
            }
          }
        }
        if (!user) return res.status(401).json({ error: "Invalid credentials" });
        const now = Date.now();
        await db.collection("users").updateOne(
          { email: user.email },
          { $set: { lastLoginAt: now } }
        );
        const token = signToken(user);
        sendPushToUser({
          db,
          email: user.email,
          title: "Login Successful",
          body: `Welcome back${user.name ? `, ${user.name}` : ""}! Explore our latest handloom sarees.`,
          data: { type: "auth" },
        });
        return res.json({ token, user: { email: user.email, role: user.role || "user" } });
      }
      const fileUsers = getFileUsers();
      const user = fileUsers.find((u) => {
        if (isEmailInput) return u.email === normalizedEmail;
        const uDigits = typeof u.phone === "string" ? u.phone.replace(/\D/g, "").slice(-10) : "";
        return uDigits === phoneDigits;
      });
      if (!user) return res.status(401).json({ error: "Invalid credentials" });
      const valid = await bcrypt.compare(password, user.password);
      if (!valid) return res.status(401).json({ error: "Invalid credentials" });
      user.lastLoginAt = Date.now();
      setFileUsers(fileUsers);
      saveUsers();
      const token = signToken(user);
      sendPushToUser({
        getFileUsers,
        email: user.email,
        title: "Login Successful",
        body: `Welcome back${user.name ? `, ${user.name}` : ""}! Explore our latest handloom sarees.`,
        data: { type: "auth" },
      });
      res.json({ token, user: { email: user.email, role: user.role || "user" } });
    } catch (e) {
      res.status(500).json({ error: "Login failed" });
    }
  });

  router.post("/fcm-token", authMiddleware, async (req, res) => {
    try {
      const fcmToken = typeof req.body?.fcmToken === "string" ? req.body.fcmToken.trim() : "";
      if (!fcmToken) return res.status(400).json({ error: "fcmToken required" });
      const db = getDb();
      if (db) {
        await db.collection("users").updateOne(
          { email: req.user.email },
          { $addToSet: { fcmTokens: fcmToken } }
        );
        return res.json({ success: true });
      }
      const fileUsers = getFileUsers();
      const idx = fileUsers.findIndex((u) => u.email === req.user.email);
      if (idx < 0) return res.status(404).json({ error: "User not found" });
      const existing = Array.isArray(fileUsers[idx].fcmTokens) ? fileUsers[idx].fcmTokens : [];
      if (!existing.includes(fcmToken)) {
        fileUsers[idx].fcmTokens = [...existing, fcmToken].slice(-10);
        setFileUsers(fileUsers);
        saveUsers();
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed to save FCM token" });
    }
  });

  router.get("/me", authMiddleware, async (req, res) => {
    try {
      const db = getDb();
      let user = null;
      if (db) {
        user = await db.collection("users").findOne({ email: req.user.email });
      } else {
        const fileUsers = getFileUsers();
        user = fileUsers.find((u) => u.email === req.user.email);
      }
      if (!user) return res.status(404).json({ error: "User not found" });
      const email = user.email && isValidEmailFormat(user.email) ? user.email : null;
      const name = user.name != null && String(user.name).trim() !== "" ? String(user.name).trim() : null;
      res.json({
        email,
        name,
        role: user.role || "user",
        phone: user.phone || null,
        address: user.address || null,
        city: user.city || null,
        state: user.state || null,
        pincode: user.pincode || null,
        avatar: user.avatar || null,
        createdAt: user.createdAt || null,
      });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.put("/profile", authMiddleware, async (req, res) => {
    try {
      const { name, phone, address, city, state, pincode, avatar } = req.body || {};
      const nameCheck = validateName(name);
      if (!nameCheck.valid) {
        return res.status(400).json({ error: nameCheck.error || "Invalid name" });
      }
      const cleanPhone = phone != null ? String(phone).trim() : "";
      if (cleanPhone && !/^[6789]\d{9}$/.test(cleanPhone)) {
        return res.status(400).json({ error: "Phone must be 10 digits starting with 9, 8, 7, or 6" });
      }
      const cleanPincode = pincode != null ? String(pincode).trim() : "";
      if (cleanPincode && !/^\d{6}$/.test(cleanPincode)) {
        return res.status(400).json({ error: "Pincode must be 6 digits" });
      }
      const updates = {
        name: nameCheck.value,
        phone: cleanPhone || null,
        address: address != null && String(address).trim() !== "" ? String(address).trim() : null,
        city: city != null && String(city).trim() !== "" ? String(city).trim() : null,
        state: state != null && String(state).trim() !== "" ? String(state).trim() : null,
        pincode: cleanPincode || null,
      };
      if (avatar !== undefined) {
        if (avatar === null || avatar === "") {
          updates.avatar = null;
        } else if (
          typeof avatar === "string" &&
          ((avatar.startsWith("data:image/") && !/^data:image\/svg\+xml/i.test(avatar.trim())) ||
            /^https?:\/\//.test(avatar)) &&
          avatar.length <= 500000
        ) {
          updates.avatar = avatar;
        } else {
          return res.status(400).json({ error: "Invalid profile picture" });
        }
      }
      const db = getDb();
      let updatedUser = null;
      if (db) {
        await db.collection("users").updateOne(
          { email: req.user.email },
          { $set: updates }
        );
        updatedUser = await db.collection("users").findOne({ email: req.user.email });
      } else {
        const fileUsers = getFileUsers();
        const idx = fileUsers.findIndex((u) => u.email === req.user.email);
        if (idx === -1) return res.status(404).json({ error: "User not found" });
        fileUsers[idx] = { ...fileUsers[idx], ...updates };
        setFileUsers(fileUsers);
        saveUsers();
        updatedUser = fileUsers[idx];
      }
      if (!updatedUser) return res.status(404).json({ error: "User not found" });
      res.json({
        email: updatedUser.email && isValidEmailFormat(updatedUser.email) ? updatedUser.email : null,
        name: updatedUser.name || null,
        role: updatedUser.role || "user",
        phone: updatedUser.phone || null,
        address: updatedUser.address || null,
        city: updatedUser.city || null,
        state: updatedUser.state || null,
        pincode: updatedUser.pincode || null,
        avatar: updatedUser.avatar || null,
        createdAt: updatedUser.createdAt || null,
      });
    } catch (e) {
      res.status(500).json({ error: "Failed to update profile" });
    }
  });

  // Forgot Password - Send reset email
  router.post("/forgot-password", authLimiter, async (req, res) => {
    try {
      const { email } = req.body || {};
      if (!email) return res.status(400).json({ error: "Email required" });
      const normalizedEmail = normalizeEmail(email);
      if (!normalizedEmail || !isValidEmailFormat(normalizedEmail)) return res.status(400).json({ error: "Please enter a valid email (letters, numbers, @ and . only)" });

      const db = getDb();
      let user = null;
      if (db) {
        user = await db.collection("users").findOne({ email: normalizedEmail });
      } else {
        const fileUsers = getFileUsers();
        user = fileUsers.find((u) => u.email === normalizedEmail);
      }

      // Always return success to prevent email enumeration
      if (!user) {
        return res.json({ message: "If an account exists with this email, a password reset link has been sent." });
      }

      // Generate reset token
      const resetToken = crypto.randomBytes(32).toString("hex");
      const resetPasswordToken = crypto.createHash("sha256").update(resetToken).digest("hex");
      const resetPasswordExpires = Date.now() + 3600000; // 1 hour

      // Save token to user
      if (db) {
        await db.collection("users").updateOne(
          { email: normalizedEmail },
          { $set: { resetPasswordToken, resetPasswordExpires } }
        );
      } else {
        const fileUsers = getFileUsers();
        const userIndex = fileUsers.findIndex((u) => u.email === normalizedEmail);
        if (userIndex >= 0) {
          fileUsers[userIndex] = { ...fileUsers[userIndex], resetPasswordToken, resetPasswordExpires };
          setFileUsers(fileUsers);
          saveUsers();
        }
      }

      const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:8080").replace(/\/+$/, "");
      const resetUrl = `${frontendUrl}/reset-password?token=${resetToken}`;

      // Check if SMTP is configured (accept SMTP_PASS or SMTP_PASSWORD)
      const smtpPass = getSmtpPass();
      const smtpConfigured = process.env.SMTP_HOST && process.env.SMTP_USER && smtpPass;
      if (!smtpConfigured) {
        console.error("SMTP credentials not configured. Set SMTP_HOST, SMTP_USER, and SMTP_PASS (or SMTP_PASSWORD) in backend/.env to send reset emails.");
        if (process.env.NODE_ENV !== "production") {
          console.log("Development: password reset link (valid 1 hour):", resetUrl);
          return res.json({
            message: "If an account exists with this email, a password reset link has been sent.",
            emailSent: false,
            resetLink: resetUrl,
          });
        }
        return res.status(503).json({
          error: "Password reset email is not configured. Please contact support.",
          emailSent: false,
        });
      }

      // Send email
      const transporterConfig = {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 587,
        secure: process.env.SMTP_SECURE === "true",
      };

      // Only add auth if credentials are provided
      if (process.env.SMTP_USER && smtpPass) {
        transporterConfig.auth = {
          user: process.env.SMTP_USER,
          pass: smtpPass,
        };
      }

      const transporter = nodemailer.createTransport(transporterConfig);

      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: normalizedEmail,
        subject: "Password Reset Request",
        html: `
          <h2>Password Reset Request</h2>
          <p>You requested to reset your password. Click the link below to reset it:</p>
          <p><a href="${resetUrl}">${resetUrl}</a></p>
          <p>This link will expire in 1 hour.</p>
          <p>If you didn't request this, please ignore this email.</p>
        `,
      });

      res.json({
        message: "If an account exists with this email, a password reset link has been sent.",
        emailSent: true,
      });
    } catch (e) {
      console.error("Forgot password error:", e);
      // Check if it's an authentication error
      if (e.code === "EAUTH") {
        return res.status(500).json({ 
          error: "SMTP authentication failed. Please check your SMTP credentials in backend/.env" 
        });
      }
      res.status(500).json({ error: "Failed to send reset email. Please check your SMTP configuration." });
    }
  });

  // Reset Password - Reset with token
  router.post("/reset-password", authLimiter, async (req, res) => {
    try {
      const { token, password } = req.body || {};
      if (!token || !password) return res.status(400).json({ error: "Token and password required" });
      if (!isValidPassword(password)) return res.status(400).json({ error: "Password must be 8–18 characters with no spaces" });

      const resetPasswordToken = crypto.createHash("sha256").update(token).digest("hex");

      const db = getDb();
      let user = null;
      if (db) {
        user = await db.collection("users").findOne({
          resetPasswordToken,
          resetPasswordExpires: { $gt: Date.now() },
        });
      } else {
        const fileUsers = getFileUsers();
        user = fileUsers.find(
          (u) => u.resetPasswordToken === resetPasswordToken && u.resetPasswordExpires > Date.now()
        );
      }

      if (!user) {
        return res.status(400).json({ error: "Invalid or expired token" });
      }

      // Hash new password
      const hash = await bcrypt.hash(password, 10);

      // Update password and clear reset token
      if (db) {
        await db.collection("users").updateOne(
          { email: user.email },
          {
            $set: { password: hash },
            $unset: { resetPasswordToken: "", resetPasswordExpires: "" },
          }
        );
      } else {
        const fileUsers = getFileUsers();
        const userIndex = fileUsers.findIndex((u) => u.email === user.email);
        if (userIndex >= 0) {
          fileUsers[userIndex] = {
            ...fileUsers[userIndex],
            password: hash,
            resetPasswordToken: undefined,
            resetPasswordExpires: undefined,
          };
          setFileUsers(fileUsers);
          saveUsers();
        }
      }

      res.json({ message: "Password reset successfully" });
    } catch (e) {
      console.error("Reset password error:", e);
      res.status(500).json({ error: "Failed to reset password" });
    }
  });

  // Change Password (authenticated user)
  router.post("/change-password", authLimiter, authMiddleware, async (req, res) => {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (!currentPassword || !newPassword) return res.status(400).json({ error: "Current password and new password required" });
      if (!isValidPassword(newPassword)) return res.status(400).json({ error: "New password must be 8–18 characters with no spaces" });

      const db = getDb();
      let user = null;
      if (db) {
        user = await db.collection("users").findOne({ email: req.user.email });
      } else {
        const fileUsers = getFileUsers();
        user = fileUsers.find((u) => u.email === req.user.email);
      }
      if (!user) return res.status(404).json({ error: "User not found" });

      const valid = await bcrypt.compare(currentPassword, user.password);
      if (!valid) return res.status(401).json({ error: "Current password is incorrect" });

      const hash = await bcrypt.hash(newPassword, 10);
      if (db) {
        await db.collection("users").updateOne({ email: req.user.email }, { $set: { password: hash } });
      } else {
        const fileUsers = getFileUsers();
        const idx = fileUsers.findIndex((u) => u.email === req.user.email);
        if (idx >= 0) {
          fileUsers[idx] = { ...fileUsers[idx], password: hash };
          setFileUsers(fileUsers);
          saveUsers();
        }
      }
      res.json({ message: "Password changed successfully" });
    } catch (e) {
      console.error("Change password error:", e);
      res.status(500).json({ error: "Failed to change password" });
    }
  });

  // Change Email (authenticated user)
  router.post("/change-email", authLimiter, authMiddleware, async (req, res) => {
    try {
      const { newEmail, password } = req.body || {};
      if (!newEmail || !password) return res.status(400).json({ error: "New email and current password required" });
      const normalizedNew = normalizeEmail(newEmail);
      if (!normalizedNew || !isValidEmailFormat(normalizedNew)) return res.status(400).json({ error: "Please enter a valid new email (letters, numbers, @ and . only)" });
      const oldEmail = req.user.email;
      if (normalizedNew === normalizeEmail(oldEmail)) return res.status(400).json({ error: "New email is the same as current email" });

      const db = getDb();
      let user = null;
      if (db) {
        user = await db.collection("users").findOne({ email: oldEmail });
        const exists = await db.collection("users").findOne({ email: normalizedNew });
        if (exists) return res.status(400).json({ error: "Email already in use" });
      } else {
        const fileUsers = getFileUsers();
        user = fileUsers.find((u) => u.email === oldEmail);
        if (fileUsers.find((u) => u.email === normalizedNew)) return res.status(400).json({ error: "Email already in use" });
      }
      if (!user) return res.status(404).json({ error: "User not found" });

      const valid = await bcrypt.compare(password, user.password);
      if (!valid) return res.status(401).json({ error: "Password is incorrect" });

      if (db) {
        await db.collection("users").updateOne({ email: oldEmail }, { $set: { email: normalizedNew } });
        await db.collection("cart").updateMany({ user: oldEmail }, { $set: { user: normalizedNew } });
        await db.collection("wishlist").updateMany({ user: oldEmail }, { $set: { user: normalizedNew } });
      } else {
        const fileUsers = getFileUsers();
        const idx = fileUsers.findIndex((u) => u.email === oldEmail);
        if (idx >= 0) {
          fileUsers[idx] = { ...fileUsers[idx], email: normalizedNew };
          setFileUsers(fileUsers);
          saveUsers();
        }
        if (getCarts && setCarts && saveCarts) {
          const carts = getCarts();
          if (carts[oldEmail]) {
            carts[normalizedNew] = carts[oldEmail];
            delete carts[oldEmail];
            setCarts(carts);
            saveCarts();
          }
        }
        if (getWishlists && setWishlists && saveWishlists) {
          const wishlists = getWishlists();
          if (wishlists[oldEmail]) {
            wishlists[normalizedNew] = wishlists[oldEmail];
            delete wishlists[oldEmail];
            setWishlists(wishlists);
            saveWishlists();
          }
        }
      }

      const updatedUser = { ...user, email: normalizedNew };
      const token = signToken(updatedUser);
      res.json({
        message: "Email changed successfully. Please sign in with your new email.",
        token,
        user: { email: normalizedNew, name: updatedUser.name, role: updatedUser.role || "user" },
      });
    } catch (e) {
      console.error("Change email error:", e);
      res.status(500).json({ error: "Failed to change email" });
    }
  });

  router.get("/admin/customers", authMiddleware, async (req, res) => {
    try {
      if (req.user?.role !== "admin") {
        return res.status(403).json({ error: "Admin access required" });
      }
      const db = getDb();
      let list = [];
      if (db) {
        list = await db
          .collection("users")
          .find({}, { projection: { password: 0, resetPasswordToken: 0, resetPasswordExpires: 0 } })
          .toArray();
      } else {
        list = getFileUsers();
      }
      const customers = list
        .filter((u) => (u.role || "user") !== "admin")
        .map((u) => ({
          email: u.email || "",
          name: u.name || null,
          phone: u.phone || null,
          city: u.city || null,
          state: u.state || null,
          createdAt: u.createdAt || null,
          lastLoginAt: u.lastLoginAt || null,
        }))
        .sort((a, b) => {
          const aTime = Math.max(a.lastLoginAt || 0, a.createdAt || 0);
          const bTime = Math.max(b.lastLoginAt || 0, b.createdAt || 0);
          return bTime - aTime;
        });
      res.json(customers);
    } catch (e) {
      res.status(500).json({ error: "Failed to load customers" });
    }
  });

  router.delete("/me", authMiddleware, async (req, res) => {
    try {
      const email = req.user?.email;
      if (!email) return res.status(401).json({ error: "Unauthorized" });
      const db = getDb();
      if (db) {
        await db.collection("users").deleteOne({ email });
        await db.collection("cart").deleteMany({ user: email });
        await db.collection("wishlist").deleteMany({ user: email });
        return res.json({ success: true });
      }
      const fileUsers = getFileUsers();
      const nextUsers = fileUsers.filter((u) => u.email !== email);
      setFileUsers(nextUsers);
      saveUsers();
      const carts = getCarts();
      delete carts[email];
      setCarts(carts);
      if (typeof saveCarts === "function") saveCarts();
      const wishlists = getWishlists();
      delete wishlists[email];
      setWishlists(wishlists);
      if (typeof saveWishlists === "function") saveWishlists();
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed to delete account" });
    }
  });

  app.use("/api/auth", router);
}

