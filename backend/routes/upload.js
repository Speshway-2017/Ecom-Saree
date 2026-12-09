import express from "express";
import path from "path";
import fs from "fs";

export default function register({ app, getDb, authMiddleware, adminOnly, upload, hasCloudinary, uploadBufferToCloudinary, cloudinary, uploadDir }) {
  const router = express.Router();

  async function processUploadedFiles(files) {
    if (!hasCloudinary) {
      return (files || []).map((f) => `/uploads/${path.basename(f.path)}`);
    }
    const uploaded = [];
    for (const file of (files || [])) {
      const ext = path.extname(file.originalname);
      const base = path.basename(file.originalname, ext).replace(/[^a-z0-9_-]/gi, "_");
      try {
        const { url } = await uploadBufferToCloudinary(file.buffer, file.originalname, file.mimetype);
        uploaded.push(url);
      } catch (err) {
        console.error("Cloudinary upload failed, falling back to local", err);
        const localName = `${Date.now()}_${base}${ext}`;
        const localPath = path.join(uploadDir, localName);
        try {
          fs.writeFileSync(localPath, file.buffer);
          uploaded.push(`/uploads/${localName}`);
        } catch (e) {
          console.error("Local write failed", e);
        }
      }
    }
    return uploaded;
  }

  router.post("/upload-public", authMiddleware, upload.array("files", 3), async (req, res) => {
    try {
      const urls = await processUploadedFiles(req.files);
      res.json({ urls });
    } catch (e) {
      res.status(500).json({
        error: "Upload failed",
        ...(process.env.NODE_ENV === "production" ? {} : { detail: String(e?.message || e) }),
      });
    }
  });

  router.get("/admin/cloudinary-check", authMiddleware, adminOnly, async (req, res) => {
    try {
      const info = {
        configured: Boolean(hasCloudinary),
        cloudName: process.env.CLOUDINARY_CLOUD_NAME || null,
      };
      if (!hasCloudinary || !cloudinary) return res.status(400).json(info);
      try {
        const pingRes = await cloudinary.api.ping();
        info.pingTest = { ok: true, status: pingRes?.status || "ok" };
      } catch (e) {
        info.pingTest = { ok: false, error: String(e?.message || e) };
      }
      res.json(info);
    } catch (e) {
      res.status(500).json({ error: "Check failed" });
    }
  });

  router.post("/upload", authMiddleware, adminOnly, upload.array("files", 10), async (req, res) => {
    try {
      console.log("Upload request received", req.files?.length);
      const urls = await processUploadedFiles(req.files);
      if (!hasCloudinary) {
        console.log("Local upload success", urls);
      }
      res.json({ urls });
    } catch (e) {
      console.error("Upload route error", e);
      res.status(500).json({
        error: "Upload failed",
        ...(process.env.NODE_ENV === "production" ? {} : { detail: String(e?.message || e) }),
      });
    }
  });

  app.use("/api", router);
}