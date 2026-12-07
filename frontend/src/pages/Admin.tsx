import { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import ProductCard from "@/components/ProductCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { authFetch, getRole, getToken, apiBase, syncRoleFromBackend } from "@/lib/auth";
 
import type { Product } from "@/types/product";
import { ImagePlus, FileUp } from "lucide-react";
import { Trash, X, Pencil, Plus } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";

/** Ideal aspect ratio: ~10% wider than 3:4, ~5% taller. */
const PRODUCT_IMAGE_ASPECT = (3 * 1.1) / 4 / 1.05; // ~0.786 (33/42)

const createProductImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (e) => reject(e));
    image.src = url;
  });

const getProductCroppedImg = async (imageSrc: string, pixelCrop: Area): Promise<Blob> => {
  const image = await createProductImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2d context");
  const srcW = image.naturalWidth;
  const srcH = image.naturalHeight;
  const sx = Math.max(0, Math.min(Math.round(pixelCrop.x), srcW - 1));
  const sy = Math.max(0, Math.min(Math.round(pixelCrop.y), srcH - 1));
  const sWidth = Math.max(1, Math.min(Math.round(pixelCrop.width), srcW - sx));
  const sHeight = Math.max(1, Math.min(Math.round(pixelCrop.height), srcH - sy));
  canvas.width = sWidth;
  canvas.height = sHeight;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, sx, sy, sWidth, sHeight, 0, 0, sWidth, sHeight);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Failed to create blob"))), "image/jpeg", 0.95);
  });
};

const Admin = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const qc = useQueryClient();
  const [role, setRole] = useState<string | null>(getRole());
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const sectionParam = searchParams.get("section");
  const adminSection: "overview" | "add-product" | "categories" | "customers" | "inventory" | "reports" =
    sectionParam === "add-product" ||
    sectionParam === "categories" ||
    sectionParam === "customers" ||
    sectionParam === "inventory" ||
    sectionParam === "reports"
      ? sectionParam
      : "overview";
  const setAdminSection = (next: "overview" | "add-product" | "categories" | "customers" | "inventory" | "reports") => {
    if (next === "overview") setSearchParams({});
    else setSearchParams({ section: next });
  };
  const [customerSearch, setCustomerSearch] = useState("");
  const [inventorySearch, setInventorySearch] = useState("");
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    const checkAuth = async () => {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }
      
      // Check localStorage first - if admin, allow immediately
      const currentRole = getRole();
      if (currentRole === "admin") {
        setIsAuthorized(true);
        setIsChecking(false);
      }
      
      // Verify with backend in background
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const backendRole = data.role || data.user?.role || null;
          if (backendRole && backendRole !== "undefined") {
            localStorage.setItem("auth_role", backendRole);
            setRole(backendRole);
            if (backendRole === "admin") {
              setIsAuthorized(true);
            } else {
              // Not admin, redirect
              navigate("/login");
            }
          }
        }
        setIsChecking(false);
      } catch (e) {
        // If API fails but we have admin in localStorage, allow access
        if (currentRole === "admin") {
          setIsAuthorized(true);
        }
        setIsChecking(false);
      }
    };
    
    checkAuth();
  }, [navigate]);

  // Check authorization (early returns deferred until after all hooks)
  const currentRole = getRole();
  const hasToken = getToken();
  const isAdmin = currentRole === "admin" || isAuthorized;

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const res = await authFetch("/api/products");
      return res.json();
    },
    enabled: isAdmin,
  });

  const { data: adminOrders = [] } = useQuery<Array<{
    id: string;
    total?: number;
    status?: string;
    createdAt?: number;
    shipping?: { first?: string; last?: string; email?: string };
    items?: Array<{ id?: string; productId?: string; name?: string; price?: number; quantity?: number }>;
  }>>({
    queryKey: ["admin-overview-orders"],
    queryFn: async () => {
      const res = await authFetch("/api/admin/orders");
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: isAdmin,
  });

  const { data: adminCustomers = [] } = useQuery<Array<{
    email: string;
    name?: string | null;
    phone?: string | null;
    city?: string | null;
    state?: string | null;
    createdAt?: number | null;
  }>>({
    queryKey: ["admin-customers"],
    queryFn: async () => {
      const res = await authFetch("/api/auth/admin/customers");
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: isAdmin,
  });

  const updateStockMutation = useMutation({
    mutationFn: async ({ id, stock }: { id: string; stock: number }) => {
      const res = await authFetch(`/api/products/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock }),
      });
      if (!res.ok) throw new Error("Failed to update stock");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      toast.success("Inventory stock updated");
    },
    onError: () => {
      toast.error("Failed to update inventory stock");
    },
  });

  const createMutation = useMutation({
    mutationFn: async (payload: Partial<Product> & { price: number; stock?: number }) => {
      const res = await authFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Create failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin-products"] });
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.refetchQueries({ queryKey: ["admin-products"] });
      qc.refetchQueries({ queryKey: ["products"] });
      toast("Product created successfully");
      setForm(initialForm);
      setThumbnailFile(null);
      setFiles([null, null, null, null, null]);
      setSelectedPreviewIndex(0);
      setColorItems([]);
      const mainEl = document.getElementById("main-image-picker") as HTMLInputElement | null;
      if (mainEl) mainEl.value = "";
      [0,1,2,3,4].forEach((i) => {
        const el = document.getElementById(`additional-image-picker-${i}`) as HTMLInputElement | null;
        if (el) el.value = "";
      });
    },
  });

  

  const initialForm = { name: "", price: "", originalPrice: "", saveAmount: "", images: "", stock: "", category: "", discount: "", description: "", details: "", care: "" };
  const [form, setForm] = useState<{ name: string; price: string; originalPrice: string; saveAmount: string; images: string; stock: string; category: string; discount: string; description: string; details: string; care: string }>({
    name: "",
    price: "",
    originalPrice: "",
    saveAmount: "",
    images: "",
    stock: "",
    category: "",
    discount: "",
    description: "",
    details: "",
    care: "",
  });
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [files, setFiles] = useState<(File | null)[]>([null, null, null, null, null]);
  const [cropSlot, setCropSlot] = useState<"main" | number | null>(null);
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [cropZoom, setCropZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  
  const [selectedPreviewIndex, setSelectedPreviewIndex] = useState(0);
  const [colorItems, setColorItems] = useState<{ file: File | null; imageUrl?: string; url: string }[]>([]);

  const onProductCropComplete = useCallback((_: Area, pixels: Area) => {
    setCroppedAreaPixels(pixels);
  }, []);

  const handleProductCropApply = useCallback(async () => {
    if (!cropImage || !croppedAreaPixels) return;
    try {
      const blob = await getProductCroppedImg(cropImage, croppedAreaPixels);
      const file = new File([blob], `product-${Date.now()}.jpg`, { type: "image/jpeg" });
      if (cropSlot === "main") {
        setThumbnailFile(file);
      } else if (typeof cropSlot === "number") {
        setFiles((prev) => {
          const next = [...prev];
          next[cropSlot] = file;
          return next;
        });
      }
      if (cropImage.startsWith("blob:")) URL.revokeObjectURL(cropImage);
      setCropImage(null);
      setCropSlot(null);
      setCroppedAreaPixels(null);
      toast.success("Image cropped. You can upload more or create the product.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to crop image");
    }
  }, [cropImage, croppedAreaPixels, cropSlot]);

  const handleProductCropCancel = useCallback(() => {
    if (cropImage?.startsWith("blob:")) URL.revokeObjectURL(cropImage);
    setCropImage(null);
    setCropSlot(null);
    setCroppedAreaPixels(null);
  }, [cropImage]);

  const { data: categoriesData = [] } = useQuery<string[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/categories`);
      return res.json();
    },
  });
  const { data: subsByCat = {} as Record<string, string[]> } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-preview"],
    queryFn: async () => {
      const cats = categoriesData || [];
      if (!cats.length) return {} as Record<string, string[]>;
      const entries = await Promise.all(cats.map(async (c) => {
        const res = await fetch(`${apiBase}/api/subcategories?category=${encodeURIComponent(c)}`);
        const arr = await res.json();
        return [c, arr] as const;
      }));
      return Object.fromEntries(entries);
    },
    enabled: (categoriesData || []).length > 0,
  });

  const topCategories = (() => {
    const allSubs = new Set(Object.values(subsByCat || {}).flat());
    return (categoriesData || []).filter((c) => !allSubs.has(c));
  })();

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmData, setConfirmData] = useState<
    | { type: "category"; name: string }
    | { type: "sub"; category: string; name: string }
    | null
  >(null);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingCategoryValue, setEditingCategoryValue] = useState<string>("");
  const [editingSub, setEditingSub] = useState<{ category: string; name: string } | null>(null);
  const [editingSubValue, setEditingSubValue] = useState<string>("");
  const [addingCategoryOpen, setAddingCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [addingSubFor, setAddingSubFor] = useState<string | null>(null);
  const [newSubName, setNewSubName] = useState("");
  const [openItem, setOpenItem] = useState<string>("");
  const addCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await authFetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
      if (!res.ok) throw new Error("Add category failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.refetchQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Category added");
      setNewCategoryName("");
      setAddingCategoryOpen(false);
    },
  });
  const delCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await authFetch(`/api/categories?name=${encodeURIComponent(name)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete category failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.refetchQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Category deleted");
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Delete failed";
      toast(msg);
    },
  });
  const updateCategoryMutation = useMutation({
    mutationFn: async ({ oldName, newName }: { oldName: string; newName: string }) => {
      const res = await authFetch("/api/categories", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ oldName, newName }) });
      if (!res.ok) throw new Error("Update category failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["categories"] });
      qc.refetchQueries({ queryKey: ["categories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview", categoriesData] });
      qc.refetchQueries({ queryKey: ["subcategories-preview", categoriesData] });
      toast("Category updated");
    },
  });
  const addSubMutation = useMutation({
    mutationFn: async ({ category, name }: { category: string; name: string }) => {
      const res = await authFetch("/api/subcategories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, name }) });
      if (!res.ok) throw new Error("Add subcategory failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.refetchQueries({ queryKey: ["subcategories"] });
      toast("Subcategory added");
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      setAddingSubFor(null);
      setNewSubName("");
    },
  });
  const updateSubMutation = useMutation({
    mutationFn: async ({ category, oldName, newName }: { category: string; oldName: string; newName: string }) => {
      const res = await authFetch("/api/subcategories", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, oldName, newName }) });
      if (!res.ok) throw new Error("Update subcategory failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.refetchQueries({ queryKey: ["subcategories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Subcategory updated");
    },
  });
  const delSubMutation = useMutation({
    mutationFn: async ({ category, name }: { category: string; name: string }) => {
      const res = await authFetch(`/api/subcategories?category=${encodeURIComponent(category)}&name=${encodeURIComponent(name)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete subcategory failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subcategories"] });
      qc.refetchQueries({ queryKey: ["subcategories"] });
      qc.invalidateQueries({ queryKey: ["subcategories-preview"] });
      qc.refetchQueries({ queryKey: ["subcategories-preview"] });
      toast("Subcategory deleted");
    },
    onError: (e: unknown) => {
      const msg = e instanceof Error ? e.message : "Delete failed";
      toast(msg);
    },
  });
  const [selectedSub, setSelectedSub] = useState<string>("");
  const { data: formSubcats = [] } = useQuery<string[]>({
    queryKey: ["subcategories", form.category],
    queryFn: async () => {
      const cat = form.category;
      if (!cat) return [];
      const res = await fetch(`${apiBase}/api/subcategories?category=${encodeURIComponent(cat)}`);
      return res.json();
    },
    enabled: !!form.category,
  });

  function ColorOptionsEditor() {
    return (
      <div className="space-y-3">
        {colorItems.map((ci, idx) => (
          <div key={`color-${idx}`} className="space-y-2">
            <button
              type="button"
              className="relative w-16 h-16 rounded-md overflow-hidden border bg-card flex items-center justify-center"
              onClick={() => {
                const el = document.getElementById(`color-file-${idx}`) as HTMLInputElement | null;
                el?.click();
              }}
            >
              {ci.file || ci.imageUrl ? (
                <>
                  <img src={ci.file ? URL.createObjectURL(ci.file) : (ci.imageUrl || "/placeholder.svg")} alt="color" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    className="absolute top-1 right-1 bg-background/70 rounded-md p-1"
                    onClick={(e) => { e.stopPropagation(); setColorItems((items) => items.map((it, i) => i === idx ? { ...it, file: null, imageUrl: undefined } : it)); }}
                    aria-label="Remove"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </>
              ) : (
                <ImagePlus className="h-6 w-6 text-muted-foreground" />
              )}
            </button>
            <input id={`color-file-${idx}`} type="file" accept="image/*" className="hidden" onChange={(e) => {
              const f = e.target.files?.[0] || null;
              setColorItems((items) => items.map((it, i) => i === idx ? { ...it, file: f, imageUrl: undefined } : it));
            }} />
            <Input
              placeholder="Target URL"
              value={ci.url}
              onChange={(e) => setColorItems((items) => items.map((it, i) => i === idx ? { ...it, url: e.target.value } : it))}
            />
            <div>
              <Button variant="destructive" size="sm" onClick={() => setColorItems((items) => items.filter((_, i) => i !== idx))}>Remove</Button>
            </div>
          </div>
        ))}
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setColorItems((items) => [...items, { file: null, url: "" }])}>Add Color</Button>
        </div>
      </div>
    );
  }

  if (isChecking && !isAdmin) {
    return (
      <div className="container px-4 py-16 text-center">
        <p>Verifying admin access...</p>
      </div>
    );
  }

  if (!hasToken) {
    return (
      <div className="container px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Not Authenticated</h1>
        <p>Please log in to access the admin panel.</p>
        <Button onClick={() => navigate("/login")}>Go to Login</Button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="container px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p>You need admin privileges to access this page.</p>
        <p className="text-sm text-muted-foreground">Current role: {currentRole || "none"}</p>
        <Button onClick={() => navigate("/account")}>Go to Account</Button>
      </div>
    );
  }

  const totalProducts = products.length;
  const inStockCount = products.filter((p) => Number(p.stock || 0) > 0).length;
  const lowStockProducts = products.filter((p) => Number(p.stock || 0) <= 5);
  const lowStockCount = lowStockProducts.length;
  const totalRevenue = adminOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
  const recentOrders = [...adminOrders]
    .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
    .slice(0, 5);

  return (
    <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1440px] mx-auto overflow-x-hidden space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border/70 pb-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-secondary mb-1">
            Savitri Admin Portal
          </p>
          <h1 className="font-serif text-2xl md:text-3xl font-bold tracking-tight">
            {adminSection === "categories"
              ? "Categories Management"
              : adminSection === "customers"
                ? "Customer Management"
                : adminSection === "inventory"
                  ? "Inventory Management"
                  : adminSection === "reports"
                    ? "Sales & Revenue Reports"
                    : adminSection === "add-product"
                      ? "Add New Saree"
                      : "Dashboard Overview"}
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Store performance, catalog, customers, inventory, and revenue analytics.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant={adminSection === "overview" ? "default" : "outline"}
            size="sm"
            className="rounded-lg"
            onClick={() => setAdminSection("overview")}
          >
            Overview
          </Button>
          <Button
            variant={adminSection === "add-product" ? "default" : "outline"}
            size="sm"
            className="rounded-lg gap-1.5"
            onClick={() => setAdminSection("add-product")}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Saree
          </Button>
          <Button
            variant={adminSection === "categories" ? "default" : "outline"}
            size="sm"
            className="rounded-lg"
            onClick={() => setAdminSection("categories")}
          >
            Categories
          </Button>
          <Button
            variant={adminSection === "inventory" ? "default" : "outline"}
            size="sm"
            className="rounded-lg"
            onClick={() => setAdminSection("inventory")}
          >
            Inventory
          </Button>
          <Button
            variant={adminSection === "reports" ? "default" : "outline"}
            size="sm"
            className="rounded-lg"
            onClick={() => setAdminSection("reports")}
          >
            Reports
          </Button>
        </div>
      </div>

      {adminSection === "overview" && (
        <>
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total Revenue</p>
              <p className="font-serif text-2xl md:text-3xl font-bold text-primary mt-1.5">
                ₹{totalRevenue.toLocaleString()}
              </p>
              <p className="text-xs text-muted-foreground mt-1">Across {adminOrders.length} orders</p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total Orders</p>
              <p className="font-serif text-2xl md:text-3xl font-bold text-foreground mt-1.5">{adminOrders.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {adminOrders.filter((o) => (o.status || "ordered") === "ordered").length} awaiting dispatch
              </p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total Sarees</p>
              <p className="font-serif text-2xl md:text-3xl font-bold text-green-700 mt-1.5">{totalProducts}</p>
              <p className="text-xs text-muted-foreground mt-1">{inStockCount} in stock • {topCategories.length} categories</p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Low Stock Alerts</p>
              <p className="font-serif text-2xl md:text-3xl font-bold text-secondary mt-1.5">{lowStockCount}</p>
              <p className="text-xs text-muted-foreground mt-1">Items with ≤ 5 units left</p>
            </div>
          </div>

          {/* Overview Panels */}
          <div className="grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-6 items-start">
            {/* Recent Orders */}
            <div className="rounded-2xl border border-border/80 bg-card p-5 md:p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-border/70 pb-3">
                <div>
                  <h2 className="font-serif text-xl font-bold">Recent Orders</h2>
                  <p className="text-xs text-muted-foreground">Latest customer purchases</p>
                </div>
                <Button variant="outline" size="sm" className="rounded-lg" onClick={() => navigate("/admin/orders")}>
                  View All
                </Button>
              </div>
              {recentOrders.length === 0 ? (
                <p className="text-sm text-muted-foreground py-8 text-center">No orders placed yet.</p>
              ) : (
                <div className="divide-y divide-border/70">
                  {recentOrders.map((order) => {
                    const customerName = [order.shipping?.first, order.shipping?.last].filter(Boolean).join(" ").trim() || order.shipping?.email || "Customer";
                    const itemCount = Array.isArray(order.items) ? order.items.reduce((s, it) => s + Number(it.quantity || 1), 0) : 0;
                    return (
                      <div key={order.id} className="py-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate capitalize">{customerName}</p>
                          <p className="text-xs text-muted-foreground truncate">
                            #{order.id} • {itemCount} {itemCount === 1 ? "item" : "items"}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <Badge variant="secondary" className="capitalize text-[11px]">
                            {(order.status || "ordered").replace(/_/g, " ")}
                          </Badge>
                          <span className="text-sm font-bold text-foreground tabular-nums">
                            ₹{Number(order.total || 0).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Low Stock & Quick Actions */}
            <div className="space-y-6">
              <div className="rounded-2xl border border-border/80 bg-card p-5 md:p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-border/70 pb-3">
                  <div>
                    <h2 className="font-serif text-xl font-bold">Low Stock Alerts</h2>
                    <p className="text-xs text-muted-foreground">Sarees running low on inventory</p>
                  </div>
                  <Button variant="outline" size="sm" className="rounded-lg" onClick={() => navigate("/admin/products")}>
                    Manage
                  </Button>
                </div>
                {lowStockProducts.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4 text-center">All sarees are well stocked.</p>
                ) : (
                  <div className="divide-y divide-border/70">
                    {lowStockProducts.slice(0, 5).map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={p.images?.[0] || "/placeholder.svg"}
                            alt={p.name}
                            className="h-9 w-9 rounded-lg object-cover object-top border shrink-0"
                          />
                          <p className="text-sm font-medium truncate capitalize">{p.name}</p>
                        </div>
                        <Badge variant={Number(p.stock || 0) === 0 ? "destructive" : "secondary"} className="shrink-0">
                          {Number(p.stock || 0) === 0 ? "Out of stock" : `${p.stock} left`}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-border/80 bg-card p-5 md:p-6 shadow-sm space-y-3">
                <h2 className="font-serif text-lg font-bold">Quick Actions</h2>
                <div className="grid grid-cols-2 gap-2.5">
                  <Button variant="outline" className="justify-start rounded-xl" onClick={() => setAdminSection("add-product")}>
                    <Plus className="h-4 w-4 mr-2 text-secondary" />
                    Add Saree
                  </Button>
                  <Button variant="outline" className="justify-start rounded-xl" onClick={() => setAdminSection("categories")}>
                    Categories
                  </Button>
                  <Button variant="outline" className="justify-start rounded-xl" onClick={() => navigate("/admin/lander-assets")}>
                    Lander Assets
                  </Button>
                  <Button variant="outline" className="justify-start rounded-xl" onClick={() => navigate("/admin/settings")}>
                    Store Settings
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {adminSection === "add-product" && (
      <div className="grid lg:grid-cols-[minmax(0,1fr)_390px] gap-6 items-start">
        <div className="bg-card rounded-2xl border border-border/80 shadow-sm p-5 md:p-7 space-y-5 min-w-0 overflow-hidden">
          <div className="border-b border-border/70 pb-4">
            <h2 className="font-serif text-xl md:text-2xl font-bold">Add New Saree</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Fill in the product details, pricing, and portrait images below.
            </p>
          </div>
          <div className="min-w-0 w-full overflow-hidden space-y-1.5">
            <Label>Name <span className="text-destructive">*</span></Label>
            <div className="relative w-full min-w-0 overflow-hidden">
              <Input
                value={form.name}
                onChange={(e) => {
                  const raw = e.target.value.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 50);
                  setForm((f) => ({ ...f, name: raw }));
                }}
                placeholder="Enter the product name"
                maxLength={50}
                className="w-full min-w-0"
              />
            </div>
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
            <div>
              <Label>Price <span className="text-destructive">*</span></Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none z-10">₹</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={form.price ? Number(form.price).toLocaleString() : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 8);
                    setForm((f) => ({ ...f, price: raw }));
                  }}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="e.g. 1000"
                  className="pl-8"
                />
              </div>
            </div>
            <div>
              <Label>Discount (%)</Label>
              <Input
                type="text"
                inputMode="numeric"
                value={form.discount}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, "").slice(0, 2);
                  const num = raw === "" ? "" : Math.min(Number(raw), 99).toString();
                  setForm((f) => ({ ...f, discount: num }));
                }}
                onWheel={(e) => e.currentTarget.blur()}
                placeholder="Eg: 10"
              />
            </div>
            <div>
              <Label>Cutoff</Label>
              <Input
                type="text"
                inputMode="numeric"
                value={form.originalPrice}
                onChange={(e) => {
                  const raw = e.target.value.replace(/\D/g, "").slice(0, 7);
                  setForm((f) => ({ ...f, originalPrice: raw }));
                }}
                onWheel={(e) => e.currentTarget.blur()}
                placeholder="Eg: 100"
              />
            </div>
            <div>
              <Label>Save Amount</Label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none z-10">₹</span>
                <Input
                  type="text"
                  inputMode="numeric"
                  value={form.saveAmount ? Number(form.saveAmount).toLocaleString() : ""}
                  onChange={(e) => {
                    const raw = e.target.value.replace(/[^\d]/g, "").slice(0, 7);
                    setForm((f) => ({ ...f, saveAmount: raw }));
                  }}
                  onWheel={(e) => e.currentTarget.blur()}
                  placeholder="1000"
                  className="pl-8"
                />
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {form.originalPrice && (
              <span className="text-muted-foreground line-through">₹{Number(form.originalPrice).toLocaleString()}</span>
            )}
            {form.saveAmount && (
              <Badge variant="secondary">Save ₹{Number(form.saveAmount).toLocaleString()}</Badge>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <Label>Images</Label>
              <span className="text-xs text-muted-foreground">({(thumbnailFile ? 1 : 0) + files.filter(Boolean).length}/6 - 1 main + 5 additional)</span>
              <span className="text-xs text-muted-foreground">Ideal ratio: <strong>~3.3:4 (portrait)</strong> — crop tool opens when you select an image.</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {/* Main Image (index 0) */}
              <div className="relative">
                <input
                  id="main-image-picker"
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    if (f) {
                      setCropSlot("main");
                      setCropImage(URL.createObjectURL(f));
                      setCrop({ x: 0, y: 0 });
                      setCropZoom(1);
                      setCroppedAreaPixels(null);
                    }
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById("main-image-picker") as HTMLInputElement | null;
                    el?.click();
                  }}
                  className="relative w-full aspect-[33/42] rounded-xl overflow-hidden border-2 border-dashed border-border bg-background/60 flex flex-col items-center justify-center hover:border-secondary hover:bg-muted/30 transition-colors"
                >
                  {thumbnailFile ? (
                    <>
                      <img src={URL.createObjectURL(thumbnailFile)} alt="Main Image" className="w-full h-full object-cover" />
                      <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 py-0.5 text-center font-medium">
                        Main Image
                      </div>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="absolute top-1 right-1 h-6 w-6 p-0"
                        onClick={(e) => {
                          e.stopPropagation();
                          setThumbnailFile(null);
                        }}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <ImagePlus className="h-6 w-6 text-muted-foreground mb-1" />
                      <span className="text-xs text-muted-foreground text-center px-1">Main Image</span>
                    </>
                  )}
                </button>
              </div>
              {/* Additional Images (indices 1-5) */}
              {[0,1,2,3,4].map((i) => {
                const imageFile = files[i];
                const imageIndex = i + 1;
                return (
                  <div key={i} className="relative">
                    <input
                      id={`additional-image-picker-${i}`}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0] || null;
                        if (f) {
                          setCropSlot(i);
                          setCropImage(URL.createObjectURL(f));
                          setCrop({ x: 0, y: 0 });
                          setCropZoom(1);
                          setCroppedAreaPixels(null);
                        }
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const el = document.getElementById(`additional-image-picker-${i}`) as HTMLInputElement | null;
                        el?.click();
                      }}
                      className="relative w-full aspect-[33/42] rounded-xl overflow-hidden border-2 border-dashed border-border bg-background/60 flex flex-col items-center justify-center hover:border-secondary hover:bg-muted/30 transition-colors"
                    >
                      {imageFile ? (
                        <>
                          <img src={URL.createObjectURL(imageFile)} alt={`Image ${imageIndex}`} className="w-full h-full object-cover" />
                          <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] px-1 py-0.5 text-center font-medium">
                            Image {imageIndex}
                          </div>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="absolute top-1 right-1 h-6 w-6 p-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFiles((prev) => {
                                const next = [...prev];
                                next[i] = null;
                                return next;
                              });
                            }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </>
                      ) : (
                        <>
                          <ImagePlus className="h-6 w-6 text-muted-foreground mb-1" />
                          <span className="text-xs text-muted-foreground text-center px-1">Image {imageIndex}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Color</Label>
            <ColorOptionsEditor />
          </div>
          <div>
            <Label>Stock <span className="text-destructive">*</span></Label>
            <Input
              type="text"
              inputMode="numeric"
              value={form.stock}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, "").slice(0, 5);
                setForm((f) => ({ ...f, stock: raw }));
              }}
              onWheel={(e) => e.currentTarget.blur()}
              placeholder="Eg: 50"
            />
          </div>
          <div>
            <Label>Category <span className="text-destructive">*</span></Label>
            <div className="space-y-2">
              <Select value={form.category} onValueChange={(v) => {
                setForm({ ...form, category: v });
                setSelectedSub("");
              }}>
                <SelectTrigger>
                  <SelectValue placeholder="Select Category" />
                </SelectTrigger>
                <SelectContent>
                  {topCategories.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {form.category && formSubcats.length > 0 && (
                <div className="space-y-1.5">
                  <Label>Subcategory <span className="text-destructive">*</span></Label>
                  <Select value={selectedSub} onValueChange={setSelectedSub}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select Subcategory" />
                    </SelectTrigger>
                    <SelectContent>
                      {formSubcats.map((s) => (
                        <SelectItem key={s} value={s}>{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>
          
          {/* Description, Details, and Care Instructions */}
          <div className="space-y-4">
            <div>
              <Label>Description</Label>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Enter product description..."
                className="min-h-[100px]"
              />
            </div>
            <div>
              <Label>Details</Label>
              <Textarea
                value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
                placeholder="Enter product details (e.g., Size & Fit, Measurements, Occasion, etc.)..."
                className="min-h-[100px]"
              />
            </div>
            <div>
              <Label>Care Instructions</Label>
              <Textarea
                value={form.care}
                onChange={(e) => setForm({ ...form, care: e.target.value })}
                placeholder="Enter care instructions..."
                className="min-h-[100px]"
              />
            </div>
          </div>
          
          <Button
            onClick={async () => {
              if (!form.name?.trim()) {
                toast.error("Name is required");
                return;
              }
              if (!form.price || String(form.price).trim() === "") {
                toast.error("Price is required");
                return;
              }
              if (!thumbnailFile && !form.images?.trim()) {
                toast.error("Main image is required");
                return;
              }
              if (form.stock === "" || form.stock == null) {
                toast.error("Stock is required");
                return;
              }
              if (!form.category?.trim()) {
                toast.error("Category is required");
                return;
              }
              if (formSubcats.length > 0 && !selectedSub?.trim()) {
                toast.error("Please select a subcategory");
                return;
              }
              let thumbUrl: string | null = null;
              if (thumbnailFile) {
                const tfd = new FormData();
                tfd.append("files", thumbnailFile);
                const tres = await authFetch("/api/upload", { method: "POST", body: tfd });
                const tdata = await tres.json();
                thumbUrl = (tdata.urls || [])[0] || null;
              }
              let uploaded: string[] = [];
              const selected = files.filter(Boolean) as File[];
              if (selected.length) {
                const fd = new FormData();
                selected.forEach((f) => fd.append("files", f));
                const res = await authFetch("/api/upload", { method: "POST", body: fd });
                const data = await res.json();
                uploaded = data.urls || [];
              }
              const thumbInputUrl = form.images.trim();
              const firstImage = thumbUrl || (thumbInputUrl ? thumbInputUrl : undefined);
              const urls = [] as string[];
              const maxImages = 6; // 1 main + 5 additional
              const allImages = firstImage ? [firstImage, ...uploaded, ...urls] : [...uploaded, ...urls];
              if (allImages.length > maxImages) {
                toast.error(`Maximum ${maxImages} images allowed (1 main + 5 additional). Please remove ${allImages.length - maxImages} image(s).`);
                return;
              }
              const imagesArray = allImages;
              // prepare colorLinks from editor state
              const colorLinks = colorItems.filter((ci) => ci.file || ci.imageUrl);
              const filesToUpload = colorLinks.filter((ci) => ci.file).map((ci) => ci.file!)
              let uploadedColorUrls: string[] = [];
              if (filesToUpload.length) {
                const cfd = new FormData();
                filesToUpload.forEach((f) => cfd.append("files", f));
                const cres = await authFetch("/api/upload", { method: "POST", body: cfd });
                const cdata = await cres.json();
                uploadedColorUrls = cdata.urls || [];
              }
              let colorUrlIndex = 0;
              const finalColorLinks = colorItems.map((ci) => {
                const hasFile = !!ci.file;
                return {
                  image: hasFile ? uploadedColorUrls[colorUrlIndex++] : (ci.imageUrl || ""),
                  url: ci.url,
                };
              }).filter((x) => x.image && x.url);

              await createMutation.mutateAsync({
                name: form.name,
                price: Number(form.price),
                images: imagesArray,
                stock: Number(form.stock || 0),
                category: selectedSub || form.category,
                parentCategory: selectedSub ? form.category : undefined,
                originalPrice: form.originalPrice ? Number(form.originalPrice) : undefined,
                saveAmount: form.saveAmount ? Number(form.saveAmount) : undefined,
                discount: form.discount ? Number(form.discount) : undefined,
                colorLinks: finalColorLinks,
                description: form.description.trim() || undefined,
                details: form.details.trim() || undefined,
                care: form.care.trim() || undefined,
              });
              setForm({ ...initialForm, description: "", details: "", care: "" });
              setSelectedSub("");
              setThumbnailFile(null);
              setFiles([null, null, null, null, null]);
              setSelectedPreviewIndex(0);
              setColorItems([]);
      const mainEl = document.getElementById("main-image-picker") as HTMLInputElement | null;
      if (mainEl) mainEl.value = "";
      [0,1,2,3,4].forEach((i) => {
        const el = document.getElementById(`additional-image-picker-${i}`) as HTMLInputElement | null;
        if (el) el.value = "";
      });
            }}
            className="w-full h-11 rounded-xl font-semibold text-sm"
          >
            Create Product
          </Button>
        </div>

        <div className="bg-card rounded-2xl border border-border/80 shadow-sm p-5 md:p-6 space-y-4 w-full shrink-0 lg:sticky lg:top-20">
          <div className="border-b border-border/70 pb-3">
            <h2 className="font-serif text-xl font-bold">Live Product Preview</h2>
            <p className="text-xs text-muted-foreground mt-0.5">How this saree appears to shoppers</p>
          </div>
          {form.name || thumbnailFile || files.some(Boolean) ? (
            <div className="space-y-3">
              {(() => {
                const sources = [
                  thumbnailFile ? URL.createObjectURL(thumbnailFile) : (form.images.trim() || ""),
                  ...files.map((f) => (f ? URL.createObjectURL(f) : "")),
                ].filter(Boolean);
                const current = sources[selectedPreviewIndex] ?? sources[0] ?? "/placeholder.svg";
                return (
                  <>
                    <div className="relative overflow-hidden rounded-xl bg-background aspect-[33/42] w-full max-w-[340px] mx-auto border border-border shadow-sm">
                      <img src={current} alt={form.name || "Preview"} className="h-full w-full object-cover object-top" />
                      {form.discount && (
                        <Badge className="absolute top-3 left-3 bg-primary text-primary-foreground">
                          {form.discount}% OFF
                        </Badge>
                      )}
                    </div>
                    {sources.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1 justify-center">
                        {sources.map((src, index) => (
                          <button
                            key={index}
                            type="button"
                            onClick={() => setSelectedPreviewIndex(index)}
                            className={`flex-shrink-0 aspect-[33/42] h-12 rounded-lg overflow-hidden border-2 ${
                              selectedPreviewIndex === index ? "border-secondary" : "border-transparent"
                            }`}
                          >
                            <img src={src} alt={`preview ${index + 1}`} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
              <div className="space-y-1.5 pt-1">
                {form.category && (
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-secondary">
                    {selectedSub ? `${form.category} • ${selectedSub}` : form.category}
                  </p>
                )}
                <h3 className="font-serif text-lg font-bold capitalize">
                  {form.name || "Untitled Saree"}
                </h3>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-lg font-bold text-primary">
                    ₹{form.price ? Number(form.price).toLocaleString() : "0"}
                  </span>
                  {form.originalPrice && (
                    <span className="text-sm text-muted-foreground line-through">
                      ₹{Number(form.originalPrice).toLocaleString()}
                    </span>
                  )}
                  {form.saveAmount && (
                    <Badge variant="secondary" className="text-xs">
                      Save ₹{Number(form.saveAmount).toLocaleString()}
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative overflow-hidden rounded-xl bg-background/70 aspect-[33/42] w-full max-w-[340px] mx-auto border border-dashed border-border flex items-center justify-center p-6 text-center">
                <div className="flex flex-col items-center justify-center text-muted-foreground">
                  <div className="h-14 w-14 rounded-full border border-border bg-card flex items-center justify-center shadow-sm">
                    <ImagePlus className="h-6 w-6 text-secondary" />
                  </div>
                  <div className="mt-3 text-sm font-medium text-foreground">Preview will appear here</div>
                  <div className="text-xs mt-1">Use ~3.3:4 (portrait) images — crop when you upload</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      )}
      {adminSection === "customers" && (() => {
        const orderStatsByEmail = new Map<string, { count: number; spent: number }>();
        for (const o of adminOrders) {
          const emailKey = String(o.shipping?.email || "").trim().toLowerCase();
          if (!emailKey) continue;
          const prev = orderStatsByEmail.get(emailKey) || { count: 0, spent: 0 };
          orderStatsByEmail.set(emailKey, {
            count: prev.count + 1,
            spent: prev.spent + Number(o.total || 0),
          });
        }
        const filteredCustomers = adminCustomers.filter((c) => {
          const q = customerSearch.trim().toLowerCase();
          if (!q) return true;
          return (
            String(c.name || "").toLowerCase().includes(q) ||
            String(c.email || "").toLowerCase().includes(q) ||
            String(c.phone || "").toLowerCase().includes(q)
          );
        });
        return (
          <div className="bg-card rounded-2xl border border-border/80 shadow-sm p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold">Registered Customers</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {adminCustomers.length} total customers
                </p>
              </div>
              <Input
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Search by name, email, or phone..."
                className="w-full sm:w-72"
              />
            </div>
            {filteredCustomers.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">No matching customers found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                      <th className="py-3 pr-4">Customer</th>
                      <th className="py-3 pr-4">Phone</th>
                      <th className="py-3 pr-4">Location</th>
                      <th className="py-3 pr-4">Orders</th>
                      <th className="py-3 text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {filteredCustomers.map((c) => {
                      const stats = orderStatsByEmail.get(c.email.toLowerCase()) || { count: 0, spent: 0 };
                      return (
                        <tr key={c.email} className="hover:bg-muted/30">
                          <td className="py-3 pr-4">
                            <p className="font-semibold capitalize">{c.name || "Customer"}</p>
                            <p className="text-xs text-muted-foreground">{c.email}</p>
                          </td>
                          <td className="py-3 pr-4 text-muted-foreground">{c.phone ? `+91 ${c.phone}` : "—"}</td>
                          <td className="py-3 pr-4 text-muted-foreground">
                            {[c.city, c.state].filter(Boolean).join(", ") || "—"}
                          </td>
                          <td className="py-3 pr-4 font-medium">{stats.count}</td>
                          <td className="py-3 text-right font-bold tabular-nums">
                            ₹{stats.spent.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {adminSection === "inventory" && (() => {
        const filteredInventory = products.filter((p) => {
          const q = inventorySearch.trim().toLowerCase();
          if (!q) return true;
          return (
            String(p.name || "").toLowerCase().includes(q) ||
            String(p.category || "").toLowerCase().includes(q)
          );
        });
        return (
          <div className="bg-card rounded-2xl border border-border/80 shadow-sm p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold">Inventory Management</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Update stock counts across {products.length} sarees
                </p>
              </div>
              <Input
                value={inventorySearch}
                onChange={(e) => setInventorySearch(e.target.value)}
                placeholder="Filter sarees by name or category..."
                className="w-full sm:w-72"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="py-3 pr-4">Saree</th>
                    <th className="py-3 pr-4">Category</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-4">Stock</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {filteredInventory.slice(0, 60).map((p) => {
                    const currentStock = Number(p.stock ?? 0);
                    const draftValue = stockDrafts[p.id] ?? String(currentStock);
                    return (
                      <tr key={p.id} className="hover:bg-muted/30">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={p.images?.[0] || "/placeholder.svg"}
                              alt={p.name}
                              className="h-10 w-10 rounded-lg object-cover object-top border shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-semibold capitalize truncate max-w-[260px]">{p.name}</p>
                              <p className="text-xs text-muted-foreground">₹{Number(p.price || 0).toLocaleString()}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-muted-foreground">{p.category || "—"}</td>
                        <td className="py-3 pr-4">
                          <Badge variant={currentStock === 0 ? "destructive" : currentStock <= 5 ? "secondary" : "outline"}>
                            {currentStock === 0 ? "Out of Stock" : currentStock <= 5 ? "Low Stock" : "In Stock"}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <Input
                            type="number"
                            min={0}
                            value={draftValue}
                            onChange={(e) => setStockDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                            className="w-24 h-8"
                          />
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8"
                            disabled={updateStockMutation.isPending}
                            onClick={() => updateStockMutation.mutate({ id: p.id, stock: Math.max(0, Number(draftValue || 0)) })}
                          >
                            Update
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })()}

      {adminSection === "reports" && (() => {
        const avgOrderValue = adminOrders.length > 0 ? Math.round(totalRevenue / adminOrders.length) : 0;
        const statusCounts: Record<string, number> = {};
        const productSales = new Map<string, { name: string; qty: number; revenue: number }>();
        for (const o of adminOrders) {
          const st = (o.status || "ordered").toLowerCase();
          statusCounts[st] = (statusCounts[st] || 0) + 1;
          for (const it of o.items || []) {
            const key = String(it.name || it.productId || it.id || "Saree");
            const prev = productSales.get(key) || { name: key, qty: 0, revenue: 0 };
            const qty = Number(it.quantity || 1);
            const rev = Number(it.price || 0) * qty;
            productSales.set(key, { name: prev.name, qty: prev.qty + qty, revenue: prev.revenue + rev });
          }
        }
        const topSelling = Array.from(productSales.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 8);
        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total Revenue</p>
                <p className="font-serif text-2xl md:text-3xl font-bold text-primary mt-1.5">₹{totalRevenue.toLocaleString()}</p>
              </div>
              <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Avg Order Value</p>
                <p className="font-serif text-2xl md:text-3xl font-bold text-foreground mt-1.5">₹{avgOrderValue.toLocaleString()}</p>
              </div>
              <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Total Orders</p>
                <p className="font-serif text-2xl md:text-3xl font-bold text-green-700 mt-1.5">{adminOrders.length}</p>
              </div>
              <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Customers</p>
                <p className="font-serif text-2xl md:text-3xl font-bold text-secondary mt-1.5">{adminCustomers.length}</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-4">
                <h2 className="font-serif text-xl font-bold border-b border-border/70 pb-3">Orders by Status</h2>
                {Object.keys(statusCounts).length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">No order data available yet.</p>
                ) : (
                  <div className="space-y-3">
                    {Object.entries(statusCounts).map(([st, count]) => {
                      const pct = adminOrders.length ? Math.round((count / adminOrders.length) * 100) : 0;
                      return (
                        <div key={st} className="space-y-1">
                          <div className="flex justify-between text-xs font-medium">
                            <span className="capitalize">{st.replace(/_/g, " ")}</span>
                            <span className="text-muted-foreground">{count} ({pct}%)</span>
                          </div>
                          <div className="h-2 rounded-full bg-muted overflow-hidden">
                            <div className="h-full rounded-full bg-secondary" style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-4">
                <h2 className="font-serif text-xl font-bold border-b border-border/70 pb-3">Top Performing Sarees</h2>
                {topSelling.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-6 text-center">No sales recorded yet.</p>
                ) : (
                  <div className="divide-y divide-border/70">
                    {topSelling.map((item) => (
                      <div key={item.name} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-medium capitalize truncate">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{item.qty} sold</p>
                        </div>
                        <span className="font-bold tabular-nums shrink-0">₹{item.revenue.toLocaleString()}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {adminSection === "categories" && (
        <div className="bg-card rounded-2xl border border-border/80 shadow-sm p-6 space-y-4 min-w-0 overflow-hidden">
          <div className="flex items-center justify-between gap-4 border-b border-border/70 pb-4">
            <div>
              <h2 className="font-serif text-2xl font-bold">Categories</h2>
              <p className="text-xs text-muted-foreground mt-0.5">Manage top-level collections and subcategories</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg gap-1.5 border-secondary/40 text-foreground hover:bg-secondary/10"
              onClick={() => setAddingCategoryOpen((v) => !v)}
              aria-label="Add category"
            >
              <Plus className="h-4 w-4 text-secondary" />
              <span>Add Category</span>
            </Button>
          </div>
          {addingCategoryOpen && (
            <div className="flex flex-wrap gap-2 min-w-0">
              <Input placeholder="Category Name" value={newCategoryName} onChange={(e) => setNewCategoryName(e.target.value)} maxLength={50} className="min-w-[120px] flex-1 text-foreground" />
              <Button
                variant="secondary"
                onClick={() => {
                  const name = newCategoryName.trim();
                  if (!name) return;
                  addCategoryMutation.mutate(name);
                }}
              >Add</Button>
            </div>
          )}
          <div className="h-[600px] overflow-y-auto overflow-x-hidden rounded-md border w-full">
            <Accordion type="single" collapsible className="w-full min-w-0" value={openItem || ""} onValueChange={(v) => setOpenItem(v || "")}>
              {topCategories.map((c) => (
                <AccordionItem key={c} value={c} className="min-w-0">
                  <AccordionTrigger className={`px-3 pr-4 py-3 min-h-[48px] ${editingCategory === c ? "overflow-visible" : "overflow-hidden"}`}>
                    <div className="flex w-full min-w-0 items-center justify-between gap-3 min-h-[32px]">
                      {editingCategory === c ? (
                        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0 basis-0">
                          <Input value={editingCategoryValue} onChange={(e) => setEditingCategoryValue(e.target.value)} className="h-8 min-w-[120px] flex-1 basis-32 text-foreground" maxLength={50} />
                          <Button
                            size="sm"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const v = editingCategoryValue.trim();
                              if (!v || v === c) { setEditingCategory(null); return; }
                              updateCategoryMutation.mutate({ oldName: c, newName: v });
                              setEditingCategory(null);
                            }}
                          >Save</Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setEditingCategory(null); }}
                          >Cancel</Button>
                        </div>
                      ) : (
                        <span className="flex-1 min-w-0 break-words text-left font-medium leading-snug overflow-hidden">{c}</span>
                      )}
                      <div className="flex items-center shrink-0 gap-2 mr-3">
                        <button
                          type="button"
                          className="text-muted-foreground hover:text-foreground p-1 -m-1 rounded"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setEditingCategory(c);
                            setEditingCategoryValue(c);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="text-primary hover:underline p-1 -m-1 rounded"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setAddingSubFor(c);
                            setOpenItem(c);
                            setTimeout(() => {
                              const el = document.getElementById(`new-sub-input-${c}`) as HTMLInputElement | null;
                              el?.focus();
                            }, 0);
                          }}
                          aria-label="Add subcategory"
                        >
                          <Plus className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          className="text-destructive hover:underline p-1 -m-1 rounded"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setConfirmData({ type: "category", name: c });
                            setConfirmOpen(true);
                          }}
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="px-3 pt-4">
                    {addingSubFor === c && (
                      <div className="flex flex-wrap items-center gap-2 mb-2 mt-1 w-full">
                        <Input
                          id={`new-sub-input-${c}`}
                          placeholder="New Subcategory"
                          value={newSubName}
                          onChange={(e) => setNewSubName(e.target.value.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 50))}
                          maxLength={50}
                          className="h-9 min-w-[120px] flex-1 text-foreground"
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const name = newSubName.trim();
                            if (!name) return;
                            addSubMutation.mutate({ category: c, name });
                          }}
                        >Add</Button>
                        <Button size="sm" variant="ghost" onClick={() => { setAddingSubFor(null); setNewSubName(""); }}>Cancel</Button>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {(subsByCat[c] || []).map((s) => (
                        <span key={s} className="text-xs rounded-md border px-2 py-1 flex items-center gap-1 min-w-0 max-w-full break-words-safe">
                          {editingSub && editingSub.category === c && editingSub.name === s ? (
                            <>
                              <Input value={editingSubValue} onChange={(e) => setEditingSubValue(e.target.value.replace(/[^a-zA-Z0-9 ]/g, "").slice(0, 50))} maxLength={50} className="h-7 min-w-[120px] w-40 text-xs text-foreground" />
                              <Button
                                size="sm"
                                className="h-7 px-2"
                                onClick={() => {
                                  const v = editingSubValue.trim();
                                  if (!v || v === s) { setEditingSub(null); return; }
                                  updateSubMutation.mutate({ category: c, oldName: s, newName: v });
                                  setEditingSub(null);
                                }}
                              >Save</Button>
                              <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => setEditingSub(null)}>Cancel</Button>
                            </>
                          ) : (
                            <>
                              <span className="min-w-0 break-words-safe">{s}</span>
                              <button
                                type="button"
                                className="ml-1 text-muted-foreground hover:text-foreground"
                                onClick={() => { setEditingSub({ category: c, name: s }); setEditingSubValue(s); }}
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                              <button
                                type="button"
                                className="ml-1 text-muted-foreground hover:text-destructive"
                                onClick={() => {
                                  setConfirmData({ type: "sub", category: c, name: s });
                                  setConfirmOpen(true);
                                }}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </>
                          )}
                        </span>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </div>
      )}
      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmData
                ? `Delete ${confirmData.type === "category" ? "category" : "subcategory"} "${confirmData.name}"?`
                : ""}
            </AlertDialogTitle>
          </AlertDialogHeader>
          <p className="text-sm text-muted-foreground break-words-safe min-w-0">
            Are you sure you want to delete? Deleting this will remove {confirmData?.type === "category" ? "this category and all its subcategories" : "this subcategory"}.
          </p>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!confirmData) return;
                if (confirmData.type === "category") {
                  delCategoryMutation.mutate(confirmData.name);
                } else {
                  delSubMutation.mutate({ category: confirmData.category, name: confirmData.name });
                }
                setConfirmOpen(false);
                setConfirmData(null);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={cropImage !== null} onOpenChange={(open) => !open && handleProductCropCancel()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Crop image (portrait, ~3.3:4)</DialogTitle>
            <DialogDescription>Adjust the crop to fit the full product in frame — no excessive zoom. Grid lines are hidden.</DialogDescription>
          </DialogHeader>
          <div className="relative h-[320px] w-full rounded-md overflow-hidden bg-muted/30">
            {cropImage && (
              <Cropper
                image={cropImage}
                crop={crop}
                zoom={cropZoom}
                aspect={PRODUCT_IMAGE_ASPECT}
                onCropChange={setCrop}
                onZoomChange={setCropZoom}
                onCropComplete={onProductCropComplete}
                showGrid={false}
              />
            )}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={handleProductCropCancel}>Cancel</Button>
            <Button onClick={handleProductCropApply}>Apply crop</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Admin;