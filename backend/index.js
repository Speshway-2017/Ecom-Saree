import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import hpp from "hpp";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { MongoClient } from "mongodb";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import crypto from "crypto";
import dns from "dns";
import { v2 as cloudinary } from "cloudinary";
import registerProducts from "./routes/products.js";
import registerCategories from "./routes/categories.js";
import registerSubcategories from "./routes/subcategories.js";
import registerAuth from "./routes/auth.js";
import registerUpload from "./routes/upload.js";
import registerBanners from "./routes/banners.js";
import registerBestsellers from "./routes/bestsellers.js";
import registerFeatured from "./routes/featured.js";
import registerCart from "./routes/cart.js";
import registerOrders from "./routes/orders.js";
import registerAdminOrders from "./routes/adminOrders.js";
import registerWishlist from "./routes/wishlist.js";
import registerCategoryTiles from "./routes/categoryTiles.js";
import registerCarousel from "./routes/carousel.js";
import registerPages from "./routes/pages.js";
import registerSettings from "./routes/settings.js";
import registerPayments from "./routes/payments.js";
import registerBlogs from "./routes/blogs.js";
import registerGallery from "./routes/gallery.js";
import registerNotifications from "./routes/notifications.js";
import registerSupport from "./routes/support.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, ".env") });
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("JWT_SECRET environment variable must be set in production");
}
const RESOLVED_JWT_SECRET = JWT_SECRET || "dev-secret";

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.disable("x-powered-by");
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    frameguard: { action: "deny" },
  })
);
app.use((req, res, next) => {
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});
app.use("/api/auth", (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  next();
});
// CORS Configuration
const defaultOrigins = [
  (process.env.FRONTEND_URL || "http://localhost:8080").replace(/\/+$/, ""),
  "http://localhost:8080",
  "http://localhost:5173",
  "https://ecom.speshwayhrms.com",
  "https://www.ecom.speshwayhrms.com",
  "https://ecomb.speshwayhrms.com",
  "https://www.ecomb.speshwayhrms.com",
  "https://saree.speshway.site",
  "https://www.saree.speshway.site"
];

const normalizeOrigin = (o) => (o || "").replace(/\/+$/, "");
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? [
      ...process.env.ALLOWED_ORIGINS.split(",").map((o) => normalizeOrigin(o.trim())),
      ...defaultOrigins.map(normalizeOrigin),
    ]
  : [
      ...defaultOrigins,
      "http://192.168.1.20:8080", // Allow network IP for mobile testing
      /^http:\/\/192\.168\.\d+\.\d+:8080$/, // Allow any 192.168.x.x:8080 for local network
    ];

// Remove duplicates
const uniqueOrigins = [...new Set(allowedOrigins)];

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // In development, allow all local network IPs
    if (process.env.NODE_ENV !== "production") {
      // Allow localhost and local network IPs (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
      let isLocalhost = false;
      try {
        const parsed = new URL(origin);
        isLocalhost = parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
      } catch {}
      if (isLocalhost ||
          /^http:\/\/192\.168\.\d+\.\d+:\d+$/.test(origin) ||
          /^http:\/\/10\.\d+\.\d+\.\d+:\d+$/.test(origin) ||
          /^http:\/\/172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+:\d+$/.test(origin)) {
        return callback(null, true);
      }
    }
    
    // Check against allowed origins list (including regex patterns)
    const normOrigin = normalizeOrigin(origin);
    const isAllowed = uniqueOrigins.some(allowed => {
      if (typeof allowed === "string") {
        return normalizeOrigin(allowed) === normOrigin;
      } else if (allowed instanceof RegExp) {
        return allowed.test(origin);
      }
      return false;
    });
    
    if (isAllowed) {
      callback(null, true);
    } else {
      console.warn(`CORS blocked origin: ${origin}. Allowed origins:`, uniqueOrigins);
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express.json({ limit: "1mb" }));
app.use(hpp());

function stripDollarKeys(obj) {
  if (!obj || typeof obj !== "object") return;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      stripDollarKeys(obj[i]);
    }
    return;
  }
  for (const key of Object.keys(obj)) {
    if (key.startsWith("$")) {
      delete obj[key];
    } else {
      stripDollarKeys(obj[key]);
    }
  }
}

function sanitizeMongoInput(req, res, next) {
  if (req.body) stripDollarKeys(req.body);
  if (req.query) stripDollarKeys(req.query);
  if (req.params) stripDollarKeys(req.params);
  next();
}

app.use(sanitizeMongoInput);

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again shortly." },
});
const sensitiveActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.method === "GET",
  message: { error: "Too many requests, please try again shortly." },
});
app.use("/api", apiLimiter);
app.use("/api/payments", sensitiveActionLimiter);
app.use("/api/orders", sensitiveActionLimiter);

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    maxAge: "7d",
    immutable: true,
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=86400");
    },
  })
);

const dataPath = path.join(__dirname, "data", "products.json");
let products = [];
let dbClient = null;
let db = null;
const categoriesPath = path.join(__dirname, "data", "categories.json");
let categories = [];
const bannersPath = path.join(__dirname, "data", "banners.json");
let banners = [];
const bestsellersPath = path.join(__dirname, "data", "bestsellers.json");
let bestsellerIds = [];
const featuredPath = path.join(__dirname, "data", "featured.json");
let featuredIds = [];
const subcategoriesPath = path.join(__dirname, "data", "subcategories.json");
let subcategories = {};
const cartsPath = path.join(__dirname, "data", "carts.json");
let carts = {};
const ordersPath = path.join(__dirname, "data", "orders.json");
let orders = {};
let lastCheckout = {};
const wishlistsPath = path.join(__dirname, "data", "wishlists.json");
let wishlists = {};
const categoryTilesPath = path.join(__dirname, "data", "category_tiles.json");
let categoryTiles = {};
const usersPath = path.join(__dirname, "data", "users.json");
let fileUsers = [];
const carouselPath = path.join(__dirname, "data", "carousel.json");
let carousel = [];
const pagesPath = path.join(__dirname, "data", "pages.json");
let pages = [];
const settingsPath = path.join(__dirname, "data", "settings.json");
let settings = {};
const blogsPath = path.join(__dirname, "data", "blogs.json");
let blogs = [];
const blogCategoriesPath = path.join(__dirname, "data", "blog_categories.json");
let blogCategories = [];

function loadData() {
  try {
    const raw = fs.readFileSync(dataPath, "utf-8");
    products = JSON.parse(raw);
  } catch (e) {
    products = [];
  }
  try {
    const raw = fs.readFileSync(categoriesPath, "utf-8");
    categories = JSON.parse(raw);
  } catch (e) {
    categories = Array.from(new Set(products.map(p => p.category).filter(Boolean)));
    try { fs.mkdirSync(path.dirname(categoriesPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(bannersPath, "utf-8");
    banners = JSON.parse(raw);
  } catch (e) {
    banners = [];
    try { fs.mkdirSync(path.dirname(bannersPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(bannersPath, JSON.stringify(banners, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(bestsellersPath, "utf-8");
    bestsellerIds = JSON.parse(raw);
  } catch (e) {
    bestsellerIds = [];
    try { fs.mkdirSync(path.dirname(bestsellersPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(bestsellersPath, JSON.stringify(bestsellerIds, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(featuredPath, "utf-8");
    featuredIds = JSON.parse(raw);
  } catch (e) {
    featuredIds = [];
    try { fs.mkdirSync(path.dirname(featuredPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(featuredPath, JSON.stringify(featuredIds, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(subcategoriesPath, "utf-8");
    subcategories = JSON.parse(raw);
  } catch (e) {
    subcategories = {};
    try { fs.mkdirSync(path.dirname(subcategoriesPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(subcategoriesPath, JSON.stringify(subcategories, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(cartsPath, "utf-8");
    carts = JSON.parse(raw);
  } catch (e) {
    carts = {};
    try { fs.mkdirSync(path.dirname(cartsPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(cartsPath, JSON.stringify(carts, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(ordersPath, "utf-8");
    orders = JSON.parse(raw);
  } catch (e) {
    orders = {};
    try { fs.mkdirSync(path.dirname(ordersPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(ordersPath, JSON.stringify(orders, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(wishlistsPath, "utf-8");
    wishlists = JSON.parse(raw);
  } catch (e) {
    wishlists = {};
    try { fs.mkdirSync(path.dirname(wishlistsPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(wishlistsPath, JSON.stringify(wishlists, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(categoryTilesPath, "utf-8");
    categoryTiles = JSON.parse(raw);
  } catch (e) {
    categoryTiles = {};
    try { fs.mkdirSync(path.dirname(categoryTilesPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(categoryTilesPath, JSON.stringify(categoryTiles, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(usersPath, "utf-8");
    fileUsers = JSON.parse(raw);
  } catch (e) {
    fileUsers = [];
    try { fs.mkdirSync(path.dirname(usersPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(usersPath, JSON.stringify(fileUsers, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(carouselPath, "utf-8");
    carousel = JSON.parse(raw);
  } catch (e) {
    carousel = [];
    try { fs.mkdirSync(path.dirname(carouselPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(carouselPath, JSON.stringify(carousel, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(pagesPath, "utf-8");
    pages = JSON.parse(raw);
  } catch (e) {
    // Initialize with default pages if file doesn't exist
    pages = [
      { slug: "about-us", title: "About Us", content: "<h1>About Us</h1><p>Welcome to Savitri Saree Mandir. We are dedicated to providing premium handcrafted sarees.</p>", updatedAt: Date.now() },
      { slug: "contact-us", title: "Contact Us", content: "<h1>Contact Us</h1><p>Get in touch with Savitri Saree Mandir for any queries or support.</p>", updatedAt: Date.now() },
      { slug: "returns-policy", title: "Returns Policy", content: "<h1>Returns Policy</h1><p>Returns and exchange policy for Savitri Saree Mandir.</p>", updatedAt: Date.now() },
      { slug: "privacy-policy", title: "Privacy Policy", content: "<h1>Privacy Policy</h1><p>Privacy policy for Savitri Saree Mandir.</p>", updatedAt: Date.now() },
      { slug: "terms-conditions", title: "Terms & Conditions", content: "<h1>Terms & Conditions</h1><p>Terms and conditions for Savitri Saree Mandir.</p>", updatedAt: Date.now() },
    ];
    try { fs.mkdirSync(path.dirname(pagesPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(pagesPath, JSON.stringify(pages, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(settingsPath, "utf-8");
    settings = JSON.parse(raw);
  } catch (e) {
    settings = {};
    try { fs.mkdirSync(path.dirname(settingsPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(blogsPath, "utf-8");
    blogs = JSON.parse(raw);
  } catch (e) {
    blogs = [];
    try { fs.mkdirSync(path.dirname(blogsPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(blogsPath, JSON.stringify(blogs, null, 2)); } catch {}
  }
  try {
    const raw = fs.readFileSync(blogCategoriesPath, "utf-8");
    blogCategories = JSON.parse(raw);
  } catch (e) {
    blogCategories = [];
    try { fs.mkdirSync(path.dirname(blogCategoriesPath), { recursive: true }); } catch {}
    try { fs.writeFileSync(blogCategoriesPath, JSON.stringify(blogCategories, null, 2)); } catch {}
  }
}

loadData();

async function initDb() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.log("⚠️  MongoDB URI not found. Using file-based storage (JSON files).");
    return;
  }
  try {
    console.log("🔄 Connecting to MongoDB...");
    const dbName = process.env.DB_NAME || "ecom";
    
    // Extract cluster info for logging
    const clusterMatch = uri.match(/@([^\/\?]+)/);
    const clusterHost = clusterMatch ? clusterMatch[1] : 'unknown';
    console.log(`📝 Cluster: ${clusterHost}`);
    console.log(`📝 Database: "${dbName}"`);
    
    // Fix DNS resolution for SRV records (Windows DNS issue workaround)
    if (uri.includes("mongodb+srv://")) {
      console.log("🔧 Applying DNS resolution fix for SRV records...");
      // Use Google DNS for better SRV record resolution
      dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
    }
    
    // MongoDB connection options with extended timeouts and retry logic
    const clientOptions = {
      serverSelectionTimeoutMS: 30000, // 30 seconds timeout
      connectTimeoutMS: 30000,
      socketTimeoutMS: 30000,
      retryWrites: true,
      retryReads: true,
      // Add retry logic
      maxPoolSize: 10,
      minPoolSize: 1,
      // Force DNS resolution
      directConnection: false,
    };
    
    console.log("⏳ Attempting connection (this may take up to 30 seconds)...");
    
    // Try connection with retry
    let retries = 3;
    let lastError = null;
    
    while (retries > 0) {
      try {
        dbClient = new MongoClient(uri, clientOptions);
        await dbClient.connect();
        
        // Test the connection with a ping
        await dbClient.db("admin").command({ ping: 1 });
        console.log("✅ MongoDB connection successful!");
        break;
      } catch (err) {
        lastError = err;
        retries--;
        if (retries > 0) {
          console.log(`⚠️  Connection attempt failed. Retrying... (${retries} attempts left)`);
          // If DNS error, try resetting DNS servers
          if (err.message.includes("querySrv") || err.message.includes("ECONNREFUSED")) {
            console.log("   🔄 Resetting DNS servers and retrying...");
            dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1', '208.67.222.222']);
          }
          await new Promise(resolve => setTimeout(resolve, 3000)); // Wait 3 seconds before retry
        }
      }
    }
    
    if (!dbClient || !dbClient.topology || !dbClient.topology.isConnected()) {
      throw lastError || new Error("Failed to establish connection after retries");
    }
    
    db = dbClient.db(dbName);
    console.log(`✅ Using database: "${dbName}"`);
    
    const coll = db.collection("products");
    const count = await coll.countDocuments();
    if (count === 0 && products.length > 0) {
      console.log(`📦 Migrating ${products.length} products from JSON to MongoDB...`);
      await coll.insertMany(products);
      console.log("✅ Products migrated successfully!");
    } else if (count > 0) {
      console.log(`ℹ️  Products collection already has ${count} documents. Skipping migration.`);
    }

    const users = db.collection("users");
    try { await users.createIndex({ email: 1 }, { unique: true }); } catch {}
    
    // migrate file-based data to Mongo when collections are empty
    try {
      const catColl = db.collection("categories");
      const catCount = await catColl.countDocuments();
      if (catCount === 0 && Array.isArray(categories) && categories.length) {
        console.log(`📦 Migrating ${categories.length} categories from JSON to MongoDB...`);
        await catColl.insertMany(categories.map((name) => ({ name })));
        console.log("✅ Categories migrated successfully!");
      }
      
      const subColl = db.collection("subcategories");
      const subCount = await subColl.countDocuments();
      if (subCount === 0 && subcategories && typeof subcategories === "object") {
        const rows = Object.entries(subcategories).flatMap(([category, arr]) => (arr || []).map((name) => ({ category, name })));
        if (rows.length) {
          console.log(`📦 Migrating ${rows.length} subcategories from JSON to MongoDB...`);
          await subColl.insertMany(rows);
          console.log("✅ Subcategories migrated successfully!");
        }
      }
      
      const banColl = db.collection("banners");
      const banCount = await banColl.countDocuments();
      if (banCount === 0 && Array.isArray(banners) && banners.length) {
        console.log(`📦 Migrating ${banners.length} banners from JSON to MongoDB...`);
        await banColl.insertMany(banners.map((url) => ({ url })));
        console.log("✅ Banners migrated successfully!");
      }
      
      const bestColl = db.collection("bestsellers");
      const bestCount = await bestColl.countDocuments();
      if (bestCount === 0 && Array.isArray(bestsellerIds) && bestsellerIds.length) {
        console.log(`📦 Migrating ${bestsellerIds.length} bestsellers from JSON to MongoDB...`);
        await bestColl.insertMany(bestsellerIds.map((id) => ({ id })));
        console.log("✅ Bestsellers migrated successfully!");
      }
      
      const featuredColl = db.collection("featured");
      const featCount = await featuredColl.countDocuments();
      if (featCount === 0 && Array.isArray(featuredIds) && featuredIds.length) {
        console.log(`📦 Migrating ${featuredIds.length} featured products from JSON to MongoDB...`);
        await featuredColl.insertMany(featuredIds.map((id) => ({ id })));
        console.log("✅ Featured products migrated successfully!");
      }
      
      const pagesColl = db.collection("pages");
      const requiredSlugs = ["about-us", "contact-us", "returns-policy", "terms-conditions", "privacy-policy"];
      const existingPages = await pagesColl.find({ slug: { $in: requiredSlugs } }).toArray();
      const existingSlugs = new Set(existingPages.map((p) => p.slug));
      const toRestore = Array.isArray(pages) ? pages.filter((p) => requiredSlugs.includes(p.slug) && !existingSlugs.has(p.slug)) : [];
      if (toRestore.length) {
        console.log(`📦 Restoring ${toRestore.length} missing pages (about-us, contact-us, returns-policy, terms-conditions, privacy-policy)...`);
        await pagesColl.insertMany(toRestore.map((p) => ({ ...p, updatedAt: Date.now() })));
        console.log("✅ Pages restored successfully!");
      } else if ((await pagesColl.countDocuments()) === 0 && Array.isArray(pages) && pages.length) {
        console.log(`📦 Migrating ${pages.length} pages from JSON to MongoDB...`);
        await pagesColl.insertMany(pages);
        console.log("✅ Pages migrated successfully!");
      }
      
      const settingsColl = db.collection("settings");
      const settingsCount = await settingsColl.countDocuments();
      if (settingsCount === 0 && settings && typeof settings === "object" && Object.keys(settings).length) {
        console.log("📦 Migrating settings from JSON to MongoDB...");
        await settingsColl.insertOne(settings);
        console.log("✅ Settings migrated successfully!");
      }
      
      const blogsColl = db.collection("blogs");
      const blogsCount = await blogsColl.countDocuments();
      if (blogsCount === 0 && Array.isArray(blogs) && blogs.length) {
        console.log(`📦 Migrating ${blogs.length} blogs from JSON to MongoDB...`);
        await blogsColl.insertMany(blogs);
        console.log("✅ Blogs migrated successfully!");
      }
      
      const blogCategoriesColl = db.collection("blog_categories");
      const blogCatCount = await blogCategoriesColl.countDocuments();
      if (blogCatCount === 0 && Array.isArray(blogCategories) && blogCategories.length) {
        console.log(`📦 Migrating ${blogCategories.length} blog categories from JSON to MongoDB...`);
        await blogCategoriesColl.insertMany(blogCategories.map(name => ({ name })));
        console.log("✅ Blog categories migrated successfully!");
      }
      
      const ordColl = db.collection("orders");
      const ordCount = await ordColl.countDocuments();
      if (ordCount === 0 && orders && typeof orders === "object") {
        const rows = Object.entries(orders).flatMap(([user, list]) => (Array.isArray(list) ? list.map((o) => ({ ...o, user })) : []));
        if (rows.length) {
          console.log(`📦 Migrating ${rows.length} orders from JSON to MongoDB...`);
          await ordColl.insertMany(rows);
          console.log("✅ Orders migrated successfully!");
        }
      }
      
      const cartColl = db.collection("cart");
      const cartCount = await cartColl.countDocuments();
      if (cartCount === 0 && carts && typeof carts === "object") {
        const rows = Object.entries(carts).flatMap(([user, list]) => (Array.isArray(list) ? list.map((c) => ({ user, productId: c.productId, quantity: Number(c.quantity || 1) })) : []));
        if (rows.length) {
          console.log(`📦 Migrating ${rows.length} cart items from JSON to MongoDB...`);
          await cartColl.insertMany(rows);
          console.log("✅ Cart items migrated successfully!");
        }
      }
      
      const wishColl = db.collection("wishlist");
      const wishCount = await wishColl.countDocuments();
      if (wishCount === 0 && wishlists && typeof wishlists === "object") {
        const rows = Object.entries(wishlists).flatMap(([user, list]) => (Array.isArray(list) ? list.map((w) => ({ user, productId: w.productId })) : []));
        if (rows.length) {
          console.log(`📦 Migrating ${rows.length} wishlist items from JSON to MongoDB...`);
          await wishColl.insertMany(rows);
          console.log("✅ Wishlist items migrated successfully!");
        }
      }
      
      const categoryTilesColl = db.collection("category_tiles");
      const catTilesCount = await categoryTilesColl.countDocuments();
      if (catTilesCount === 0 && categoryTiles && typeof categoryTiles === "object") {
        const rows = Object.entries(categoryTiles).map(([position, tile]) => ({
          position: Number(position),
          category: tile.category,
          image: tile.image
        })).filter(tile => tile.category && tile.image);
        if (rows.length) {
          console.log(`📦 Migrating ${rows.length} category tiles from JSON to MongoDB...`);
          await categoryTilesColl.insertMany(rows);
          console.log("✅ Category tiles migrated successfully!");
        }
      }
      
      const carouselColl = db.collection("carousel");
      const carouselCount = await carouselColl.countDocuments();
      if (carouselCount === 0 && Array.isArray(carousel) && carousel.length) {
        console.log(`📦 Migrating ${carousel.length} carousel images from JSON to MongoDB...`);
        await carouselColl.insertMany(carousel.map((url, index) => ({ url, position: index })));
        console.log("✅ Carousel images migrated successfully!");
      }
      
      const usersColl = db.collection("users");
      const usersCount = await usersColl.countDocuments();
      if (usersCount === 0 && Array.isArray(fileUsers) && fileUsers.length) {
        console.log(`📦 Migrating ${fileUsers.length} users from JSON to MongoDB...`);
        await usersColl.insertMany(fileUsers);
        console.log("✅ Users migrated successfully!");
      }
      
      console.log("🎉 MongoDB migration completed! All data is now in MongoDB.");
    } catch (migrationError) {
      console.error("❌ Error during migration:", migrationError);
    }
  } catch (e) {
    console.error("\n❌ Failed to connect to MongoDB");
    console.error("📋 Error type:", e.name);
    console.error("📋 Error message:", e.message);
    
    if (e.message.includes("ECONNREFUSED") || e.message.includes("querySrv")) {
      console.log("\n💡 DNS/Network Connection Issue Detected");
      console.log("   The error 'querySrv ECONNREFUSED' means DNS lookup failed.");
      console.log("\n   🔧 Applied DNS Fix:");
      console.log("   - Set DNS servers to Google DNS (8.8.8.8, 8.8.4.4)");
      console.log("   - Added Cloudflare DNS (1.1.1.1) as backup");
      console.log("   - Increased retry attempts with longer delays");
      console.log("\n   Possible causes:");
      console.log("   1. ⏸️  Cluster is PAUSED - Check MongoDB Atlas → Clusters → 'saree' cluster status");
      console.log("   2. 🌐 DNS propagation delay - Wait 5-10 minutes after creating cluster");
      console.log("   3. 🔒 Network/firewall blocking SRV record lookup");
      console.log("   4. 📛 Cluster hostname might be incorrect");
      console.log("\n   🔧 Immediate checks:");
      console.log("   1. Go to MongoDB Atlas → Clusters");
      console.log("   2. Find 'saree' cluster - does it show 'Paused' or 'Running'?");
      console.log("   3. If paused, click 'Resume' and wait 2-3 minutes");
      console.log("   4. Verify your MongoDB cluster hostname in MONGO_URI is correct");
      console.log("   5. Check Network Access in Atlas - ensure your IP is whitelisted (or use 0.0.0.0/0 for testing)");
      console.log("\n   💡 If cluster is running but still failing:");
      console.log("   - Restart the backend server to apply DNS changes");
      console.log("   - Wait 5-10 minutes for DNS propagation");
      console.log("   - Try using a different network/VPN");
      console.log("   - Check if your ISP blocks MongoDB Atlas");
      console.log("   - Verify MongoDB Atlas Network Access allows your IP address");
    } else if (e.message.includes("authentication") || e.message.includes("auth")) {
      console.log("\n💡 Authentication Issue Detected");
      console.log("   Check:");
      console.log("   1. Username and password are correct");
      console.log("   2. Database user exists in MongoDB Atlas");
      console.log("   3. User has proper permissions");
    } else {
      console.log("\n💡 General Connection Error");
      console.log("   Check the error message above for specific details");
    }
    
    console.log("\n⚠️  Falling back to file-based storage (JSON files).");
    console.log("   Your app will continue to work, but data will be stored in backend/data/*.json files");
    console.log("   Once MongoDB connection is fixed, restart the server to migrate data.");
    db = null;
  }
}

// upload setup: Cloudinary if configured, else local disk
const hasCloudinary = Boolean(
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET
);
if (hasCloudinary) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
}
const uploadDir = path.join(__dirname, "uploads");
try { fs.mkdirSync(uploadDir, { recursive: true }); } catch {}
const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const upload = multer({
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_IMAGE_MIME_TYPES.has(file?.mimetype)) {
      return cb(null, true);
    }
    return cb(new Error("Only JPEG, PNG, WebP, GIF, and AVIF images are allowed"));
  },
  storage: hasCloudinary
    ? multer.memoryStorage()
    : multer.diskStorage({
        destination: (req, file, cb) => cb(null, uploadDir),
        filename: (req, file, cb) => {
          const ext = path.extname(file.originalname);
          const base = path.basename(file.originalname, ext).replace(/[^a-z0-9_-]/gi, "_");
          cb(null, `${Date.now()}_${base}${ext}`);
        },
      }),
});

/**
 * Upload an in-memory file buffer to Cloudinary and return its secure URL and public ID.
 */
function uploadBufferToCloudinary(buffer, filename, mimetype, folder = "ecom-saree/uploads") {
  return new Promise((resolve, reject) => {
    if (!hasCloudinary) {
      return reject(new Error("Cloudinary is not configured"));
    }
    const ext = path.extname(filename || "");
    const base = path.basename(filename || "file", ext).replace(/[^a-z0-9_-]/gi, "_");
    const publicId = `${Date.now()}_${base}`;
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: publicId,
        resource_type: "image",
      },
      (err, result) => {
        if (err || !result?.secure_url) {
          return reject(err || new Error("Cloudinary upload returned no URL"));
        }
        resolve({ url: result.secure_url, publicId: result.public_id });
      }
    );
    stream.end(buffer);
  });
}

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

function signToken(user) {
  return jwt.sign({ id: user._id?.toString(), email: user.email, role: user.role || "user" }, RESOLVED_JWT_SECRET, {
    expiresIn: "7d",
  });
}

function authMiddleware(req, res, next) {
  try {
    const auth = req.headers.authorization || "";
    const token = auth.startsWith("Bearer ") ? auth.slice(7) : null;
    if (!token) return res.status(401).json({ error: "Unauthorized" });
    const payload = jwt.verify(token, RESOLVED_JWT_SECRET);
    req.user = payload;
    next();
  } catch (e) {
    res.status(401).json({ error: "Unauthorized" });
  }
}

function adminOnly(req, res, next) {
  if (!req.user || req.user.role !== "admin") return res.status(403).json({ error: "Forbidden" });
  next();
}










const port = process.env.PORT ? Number(process.env.PORT) : 3001;
process.on("uncaughtException", (err) => { try { console.error("uncaughtException", err); } catch {} });
process.on("unhandledRejection", (err) => { try { console.error("unhandledRejection", err); } catch {} });
initDb().finally(() => {
  try {
    registerProducts({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getProducts: () => products,
      setProducts: (arr) => { products = arr; },
      saveProducts: saveProductsToFile,
      getCategories: () => categories,
      setCategories: (arr) => { categories = arr; },
      saveCategories: saveCategoriesToFile,
      getSubcategories: () => subcategories,
      saveSubcategories: saveSubcategoriesToFile,
      getOrders: () => orders,
    });
    registerCategories({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getCategories: () => categories,
      setCategories: (arr) => { categories = arr; },
      getSubcategories: () => subcategories,
      saveCategories: saveCategoriesToFile,
      saveSubcategories: saveSubcategoriesToFile,
      getProducts: () => products,
      setProducts: (arr) => { products = arr; },
      saveProducts: saveProductsToFile,
    });
    registerSubcategories({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getSubcategories: () => subcategories,
      saveSubcategories: saveSubcategoriesToFile,
      getProducts: () => products,
      setProducts: (arr) => { products = arr; },
      saveProducts: saveProductsToFile,
    });
    registerAuth({
      app,
      getDb: () => db,
      signToken,
      getFileUsers: () => fileUsers,
      setFileUsers: (arr) => { fileUsers = arr; },
      saveUsers: saveUsersToFile,
      adminInviteCode: process.env.ADMIN_INVITE_CODE || "",
      authMiddleware,
      getCarts: () => carts,
      setCarts: (obj) => { carts = obj; },
      saveCarts: saveCartsToFile,
      getWishlists: () => wishlists,
      setWishlists: (obj) => { wishlists = obj; },
      saveWishlists: saveWishlistsToFile,
    });
    registerUpload({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      upload,
      hasCloudinary,
      uploadBufferToCloudinary,
      cloudinary,
      uploadDir,
    });
    registerBanners({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getBanners: () => banners,
      setBanners: (arr) => { banners = arr; },
      saveBanners: saveBannersToFile,
    });
    registerCarousel({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getCarousel: () => carousel,
      setCarousel: (arr) => { carousel = arr; },
      saveCarousel: saveCarouselToFile,
    });
    registerBestsellers({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getBestsellers: () => bestsellerIds,
      setBestsellers: (arr) => { bestsellerIds = arr; },
      saveBestsellers: saveBestsellersToFile,
      getProducts: () => products,
    });
    registerFeatured({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getFeatured: () => featuredIds,
      setFeatured: (arr) => { featuredIds = arr; },
      saveFeatured: saveFeaturedToFile,
      getProducts: () => products,
    });
    registerCart({
      app,
      getDb: () => db,
      authMiddleware,
      getProducts: () => products,
      getCarts: () => carts,
      setCarts: (obj) => { carts = obj; },
      saveCarts: saveCartsToFile,
    });
    registerOrders({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getOrders: () => orders,
      setOrders: (obj) => { orders = obj; },
      saveOrders: saveOrdersToFile,
      getLastCheckout,
      setLastCheckout,
      getProducts: () => products,
      setProducts: (arr) => { products = arr; },
      saveProducts: saveProductsToFile,
      getCarts: () => carts,
      setCarts: (obj) => { carts = obj; },
      saveCarts: saveCartsToFile,
    });
    registerAdminOrders({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getOrders: () => orders,
      setOrders: (obj) => { orders = obj; },
      saveOrders: saveOrdersToFile,
    });
    registerNotifications({
      app,
      jwtSecret: RESOLVED_JWT_SECRET,
    });
    registerWishlist({
      app,
      getDb: () => db,
      authMiddleware,
      getWishlists: () => wishlists,
      setWishlists: (obj) => { wishlists = obj; },
      saveWishlists: saveWishlistsToFile,
      getProducts: () => products,
    });
    registerCategoryTiles({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getCategoryTiles: () => categoryTiles,
      setCategoryTiles: (obj) => { categoryTiles = obj; },
      saveCategoryTiles: saveCategoryTilesToFile,
      resolveLocal,
      uploadLocalPath,
    });
    registerPages({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getPages: () => pages,
      setPages: (arr) => { pages = arr; },
      savePages: savePagesToFile,
    });
    registerSettings({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getSettings: () => settings,
      setSettings: (obj) => { settings = obj; },
      saveSettings: saveSettingsToFile,
    });
    registerPayments({
      app,
      authMiddleware,
    });
    registerBlogs({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getBlogs: () => blogs,
      setBlogs: (arr) => { blogs = arr; },
      saveBlogs: saveBlogsToFile,
      getBlogCategories: () => blogCategories,
      setBlogCategories: (arr) => { blogCategories = arr; },
      saveBlogCategories: saveBlogCategoriesToFile,
    });
    registerGallery({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      getProducts: () => products,
      getBlogs: () => blogs,
      getBanners: () => banners,
      getCarousel: () => carousel,
      getCategoryTiles: () => categoryTiles,
    });
    registerSupport({
      app,
      getDb: () => db,
      authMiddleware,
      adminOnly,
      jwtSecret: RESOLVED_JWT_SECRET,
      dataDir: path.join(__dirname, "data"),
    });
    app.listen(port, "0.0.0.0", () => {
      console.log(`[backend] listening on http://0.0.0.0:${port}`);
    });
  } catch (e) {
    console.error("listen-error", e);
  }
});
function saveProductsToFile() {
  try {
    fs.writeFileSync(dataPath, JSON.stringify(products, null, 2));
  } catch {}
}

function saveCategoriesToFile() {
  try {
    fs.writeFileSync(categoriesPath, JSON.stringify(categories, null, 2));
  } catch {}
}
function saveBannersToFile() {
  try {
    fs.writeFileSync(bannersPath, JSON.stringify(banners, null, 2));
  } catch {}
}
function saveBestsellersToFile() {
  try {
    fs.writeFileSync(bestsellersPath, JSON.stringify(bestsellerIds, null, 2));
  } catch {}
}

function saveFeaturedToFile() {
  try {
    fs.writeFileSync(featuredPath, JSON.stringify(featuredIds, null, 2));
  } catch {}
}

function saveSubcategoriesToFile() {
  try {
    fs.writeFileSync(subcategoriesPath, JSON.stringify(subcategories, null, 2));
  } catch {}
}
function saveCartsToFile() {
  try {
    fs.writeFileSync(cartsPath, JSON.stringify(carts, null, 2));
  } catch {}
}
function saveOrdersToFile() {
  try {
    fs.writeFileSync(ordersPath, JSON.stringify(orders, null, 2));
  } catch {}
}
function saveWishlistsToFile() {
  try {
    fs.writeFileSync(wishlistsPath, JSON.stringify(wishlists, null, 2));
  } catch {}
}
function getLastCheckout() { return lastCheckout; }
function setLastCheckout(obj) { lastCheckout = obj; }

function isHttp(u) {
  return typeof u === "string" && /^https?:\/\//.test(u);
}
function extMime(ext) {
  const e = (ext || "").toLowerCase();
  if (e === ".jpg" || e === ".jpeg") return "image/jpeg";
  if (e === ".png") return "image/png";
  if (e === ".webp") return "image/webp";
  if (e === ".gif") return "image/gif";
  return "application/octet-stream";
}
function resolveLocal(p) {
  if (!p || typeof p !== "string") return null;
  if (p.startsWith("/uploads/")) {
    return path.join(uploadDir, path.basename(p));
  }
  if (p.startsWith("/images/")) {
    return path.join(process.cwd(), "..", "frontend", "public", "images", path.basename(p));
  }
  return null;
}
async function uploadLocalPath(localPath, baseName) {
  try {
    if (!hasCloudinary) return null;
    const buf = fs.readFileSync(localPath);
    const name = baseName || path.basename(localPath);
    const ext = path.extname(name);
    const { url } = await uploadBufferToCloudinary(buf, name, extMime(ext));
    return url;
  } catch {
    return null;
  }
}
async function migrateImagesArray(arr) {
  if (!Array.isArray(arr)) return arr;
  const out = [];
  for (const u of arr) {
    if (isHttp(u) || !hasCloudinary) { out.push(u); continue; }
    const lp = resolveLocal(u);
    if (!lp) { out.push(u); continue; }
    const url = await uploadLocalPath(lp, path.basename(u));
    out.push(url || u);
  }
  return out;
}
async function migrateProduct(p) {
  const images = await migrateImagesArray(p.images || []);
  const reviews = Array.isArray(p.reviews) ? await Promise.all(p.reviews.map(async (r) => ({ ...r, images: await migrateImagesArray(r.images || []) }))) : (p.reviews || []);
  return { ...p, images, reviews };
}
function saveCategoryTilesToFile() {
  try {
    fs.writeFileSync(categoryTilesPath, JSON.stringify(categoryTiles, null, 2));
  } catch {}
}
function saveUsersToFile() {
  try {
    fs.writeFileSync(usersPath, JSON.stringify(fileUsers, null, 2));
  } catch {}
}
function saveCarouselToFile() {
  try {
    fs.writeFileSync(carouselPath, JSON.stringify(carousel, null, 2));
  } catch {}
}

function savePagesToFile() {
  try {
    fs.writeFileSync(pagesPath, JSON.stringify(pages, null, 2));
  } catch {}
}

function saveSettingsToFile() {
  try {
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2));
  } catch {}
}

function saveBlogsToFile() {
  try {
    fs.writeFileSync(blogsPath, JSON.stringify(blogs, null, 2));
  } catch {}
}

function saveBlogCategoriesToFile() {
  try {
    fs.writeFileSync(blogCategoriesPath, JSON.stringify(blogCategories, null, 2));
  } catch {}
}
