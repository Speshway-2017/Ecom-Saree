import express from "express";

export default function register({ app, getDb, authMiddleware, adminOnly, getSubcategories, saveSubcategories, getProducts, setProducts, saveProducts }) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    try {
      const category = typeof req.query?.category === "string" ? req.query.category : "";
      const db = getDb();
      if (db) {
        const query = category ? { category } : {};
        const list = await db.collection("subcategories").find(query).toArray();
        const subcats = category ? list.map((s) => s.name) : list.reduce((acc, s) => {
          if (!acc[s.category]) acc[s.category] = [];
          acc[s.category].push(s.name);
          return acc;
        }, {});
        return res.json(subcats);
      }
      const subs = getSubcategories();
      if (category) {
        res.json(Array.isArray(subs[category]) ? subs[category] : []);
      } else {
        res.json(subs);
      }
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  const validSubcategoryName = (n) => typeof n === "string" && n.trim().length > 0 && n.trim().length <= 50 && /^[a-zA-Z0-9 ]+$/.test(n.trim());

  router.post("/", authMiddleware, adminOnly, async (req, res) => {
    try {
      const { category, name } = req.body || {};
      if (typeof category !== "string" || !category || typeof name !== "string" || !name) {
        return res.status(400).json({ error: "Category and name required" });
      }
      if (!validSubcategoryName(name)) return res.status(400).json({ error: "Subcategory name must be letters, numbers and spaces only, max 50 characters" });
      const trimmedName = name.trim();
      const db = getDb();
      if (db) {
        const exists = await db.collection("subcategories").findOne({ category, name: trimmedName });
        if (exists) return res.json({ success: true });
        await db.collection("subcategories").insertOne({ category, name: trimmedName });
        return res.json({ success: true });
      }
      const subs = getSubcategories();
      if (!subs[category]) subs[category] = [];
      if (!subs[category].includes(trimmedName)) {
        subs[category].push(trimmedName);
        saveSubcategories();
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.put("/", authMiddleware, adminOnly, async (req, res) => {
    try {
      const { category, oldName, newName } = req.body || {};
      if (typeof category !== "string" || !category || typeof oldName !== "string" || !oldName || typeof newName !== "string" || !newName) {
        return res.status(400).json({ error: "Category, oldName and newName required" });
      }
      if (!validSubcategoryName(newName)) return res.status(400).json({ error: "Subcategory name must be letters, numbers and spaces only, max 50 characters" });
      const trimmedNewName = newName.trim();
      const db = getDb();
      if (db) {
        const exists = await db.collection("subcategories").findOne({ category, name: oldName });
        if (!exists) return res.status(404).json({ error: "Not found" });
        await db.collection("subcategories").updateOne({ category, name: oldName }, { $set: { name: trimmedNewName } });
        await db.collection("products").updateMany(
          { category: oldName, parentCategory: category },
          { $set: { category: trimmedNewName } }
        );
        return res.json({ success: true });
      }
      const subs = getSubcategories();
      if (!subs[category] || !subs[category].includes(oldName)) return res.status(404).json({ error: "Not found" });
      const idx = subs[category].indexOf(oldName);
      subs[category][idx] = trimmedNewName;
      const prods = getProducts();
      let changed = false;
      for (const p of prods) {
        if (p.category === oldName && (p.parentCategory === category || !p.parentCategory)) {
          p.category = trimmedNewName;
          changed = true;
        }
      }
      if (changed) {
        setProducts(prods);
        saveProducts();
      }
      saveSubcategories();
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  router.delete("/", authMiddleware, adminOnly, async (req, res) => {
    try {
      const body = req.body || {};
      const queryName = typeof req.query?.name === "string" ? req.query.name : "";
      const queryCategory = typeof req.query?.category === "string" ? req.query.category : "";
      const bodyName = typeof body.name === "string" ? body.name : "";
      const bodyCategory = typeof body.category === "string" ? body.category : "";
      const name = bodyName || queryName;
      const category = bodyCategory || queryCategory;
      if (!category || !name) return res.status(400).json({ error: "Category and name required" });
      const db = getDb();
      if (db) {
        await db.collection("subcategories").deleteOne({ category, name });
        return res.json({ success: true });
      }
      const subs = getSubcategories();
      if (subs[category]) {
        subs[category] = subs[category].filter((n) => n !== name);
        if (subs[category].length === 0) delete subs[category];
        saveSubcategories();
      }
      res.json({ success: true });
    } catch (e) {
      res.status(500).json({ error: "Failed" });
    }
  });

  app.use("/api/subcategories", router);
}

