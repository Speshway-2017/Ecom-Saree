import express from "express";

export default function register({ app, getDb, authMiddleware, adminOnly, getBestsellers, setBestsellers, saveBestsellers, getProducts }) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    try {
      const db = getDb();
      if (db) {
        const list = await db.collection("bestsellers").find({}).toArray();
        const ids = list.map((b) => b.id);
        const products = await db.collection("products").find({ id: { $in: ids } }).toArray();
        return res.json(products);
      }
      const ids = getBestsellers();
      const products = getProducts();
      const bestsellers = ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);
      res.json(bestsellers);
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.post("/", authMiddleware, adminOnly, async (req, res) => {
    try {
      const { id, ids } = req.body || {};
      // Support both single id and array of ids
      const productIds = Array.isArray(ids)
        ? ids.filter((x) => typeof x === "string" && x)
        : (typeof id === "string" && id ? [id] : []);
      if (!productIds.length) return res.status(400).json({ error: "Product ID(s) required" });
      const db = getDb();
      if (db) {
        // Clear existing and insert new ones
        await db.collection("bestsellers").deleteMany({});
        if (productIds.length > 0) {
          await db.collection("bestsellers").insertMany(productIds.map(id => ({ id })));
        }
        return res.json({ success: true });
      }
      setBestsellers(productIds);
      saveBestsellers();
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.delete("/", authMiddleware, adminOnly, async (req, res) => {
    try {
      const body = req.body || {};
      const queryId = typeof req.query?.id === "string" ? req.query.id : "";
      const bodyId = typeof body.id === "string" ? body.id : "";
      const id = bodyId || queryId;
      if (!id) return res.status(400).json({ error: "Product ID required" });
      const db = getDb();
      if (db) {
        await db.collection("bestsellers").deleteOne({ id });
        return res.json({ success: true });
      }
      const ids = getBestsellers().filter((i) => i !== id);
      setBestsellers(ids);
      saveBestsellers();
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  app.use("/api/bestsellers", router);
}

