import { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/SearchInput";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { authFetch, getRole, getToken, apiBase } from "@/lib/auth";
import type { Product } from "@/types/product";
import { ImagePlus, Trash, X, Pencil, Plus, ArrowLeft } from "lucide-react";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Slider } from "@/components/ui/slider";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";

const AdminLanderAssets = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [role, setRole] = useState<string | null>(getRole());
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [bannerToDelete, setBannerToDelete] = useState<string | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }
      const currentRole = getRole();
      if (currentRole === "admin") {
        setIsAuthorized(true);
        setIsChecking(false);
      }
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const backendRole = data.role || data.user?.role || null;
          if (backendRole && backendRole !== "undefined") {
            localStorage.setItem("auth_role", backendRole);
            setRole(backendRole);
            if (backendRole === "admin") setIsAuthorized(true);
            else navigate("/login");
          }
        }
        setIsChecking(false);
      } catch (e) {
        if (currentRole === "admin") setIsAuthorized(true);
        setIsChecking(false);
      }
    };
    checkAuth();
  }, [navigate]);

  const currentRole = getRole();
  const hasToken = getToken();
  const isAdmin = currentRole === "admin" || isAuthorized;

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
        <Button onClick={() => navigate("/account")}>Go to Account</Button>
      </div>
    );
  }

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const res = await authFetch("/api/products");
      return res.json();
    },
  });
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
  const topCategories = useMemo(() => {
    const allSubs = new Set(Object.values(subsByCat || {}).flat());
    return (categoriesData || []).filter((c) => !allSubs.has(c));
  }, [categoriesData, subsByCat]);

  const { data: banners = [] } = useQuery<string[]>({
    queryKey: ["banners"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/banners`);
      return res.json();
    },
  });
  const [bannerCropImage, setBannerCropImage] = useState<string | null>(null);
  const [bannerCrop, setBannerCrop] = useState({ x: 0, y: 0 });
  const [bannerZoom, setBannerZoom] = useState(1);
  const [bannerCroppedAreaPixels, setBannerCroppedAreaPixels] = useState<Area | null>(null);

  const onBannerCropComplete = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
    setBannerCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const createBannerImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      if (url.startsWith("https://") && !url.startsWith("blob:")) image.crossOrigin = "anonymous";
      const timeout = setTimeout(() => reject(new Error("Image load timeout")), 10000);
      image.addEventListener("load", () => {
        clearTimeout(timeout);
        if (image.naturalWidth === 0 || image.naturalHeight === 0) reject(new Error("Image failed to load"));
        else resolve(image);
      });
      image.addEventListener("error", () => { clearTimeout(timeout); reject(new Error("Failed to load image")); });
      image.src = url;
    });

  const getBannerCroppedImg = async (imageSrc: string, pixelCrop: Area): Promise<Blob> => {
    const image = await createBannerImage(imageSrc);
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
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Failed to create blob"))), "image/jpeg", 0.95);
    });
  };

  const handleBannerCropComplete = async () => {
    if (!bannerCropImage || !bannerCroppedAreaPixels) return;
    try {
      const croppedBlob = await getBannerCroppedImg(bannerCropImage, bannerCroppedAreaPixels);
      const croppedFile = new File([croppedBlob], `banner-${Date.now()}.jpg`, { type: "image/jpeg" });
      const fd = new FormData();
      fd.append("files", croppedFile);
      const res = await authFetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) { toast.error("Failed to upload"); return; }
      const data = await res.json();
      const urls = data.urls || [];
      if (urls.length) {
        if (banners.length > 0) {
          await Promise.all(banners.map((banner) =>
            authFetch("/api/banners", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: banner }) })
          ));
        }
        addBannersMutation.mutate([urls[0]]);
        toast.success("Banner uploaded successfully");
      }
      if (bannerCropImage.startsWith("blob:")) URL.revokeObjectURL(bannerCropImage);
      setBannerCropImage(null);
      setBannerCroppedAreaPixels(null);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to crop banner");
    }
  };

  const handleBannerCropCancel = () => {
    if (bannerCropImage?.startsWith("blob:")) URL.revokeObjectURL(bannerCropImage);
    setBannerCropImage(null);
    setBannerCroppedAreaPixels(null);
  };

  const handleBannerFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerCropImage(URL.createObjectURL(file));
    setBannerCrop({ x: 0, y: 0 });
    setBannerZoom(1);
    setBannerCroppedAreaPixels(null);
    e.target.value = "";
  };

  const { data: carousel = [] } = useQuery<string[]>({
    queryKey: ["carousel"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/carousel`);
      return res.json();
    },
  });
  const saveCarouselMutation = useMutation({
    mutationFn: async (images: string[]) => {
      const res = await authFetch("/api/carousel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ images }) });
      if (!res.ok) throw new Error("Save carousel failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["carousel"] });
      qc.refetchQueries({ queryKey: ["carousel"] });
      toast("Carousel updated");
    },
  });

  const { data: settingsData } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/settings`);
      if (!res.ok) return null;
      return res.json();
    },
  });
  const emptyHeroArr = ["", "", "", "", ""];
  const [heroTitles, setHeroTitles] = useState<string[]>(emptyHeroArr);
  const [heroSubtitles, setHeroSubtitles] = useState<string[]>(emptyHeroArr);
  const [heroButtonLabels, setHeroButtonLabels] = useState<string[]>(emptyHeroArr);
  const [heroButtonLinks, setHeroButtonLinks] = useState<string[]>(emptyHeroArr);
  const [heroHeadingEnableds, setHeroHeadingEnableds] = useState<boolean[]>([true, true, true, true, true]);
  const [heroSubtitleEnableds, setHeroSubtitleEnableds] = useState<boolean[]>([true, true, true, true, true]);
  const [heroButtonEnableds, setHeroButtonEnableds] = useState<boolean[]>([true, true, true, true, true]);
  const [activeHeroSlide, setActiveHeroSlide] = useState(0);

  useEffect(() => {
    if (settingsData) {
      const titlesSrc = Array.isArray(settingsData.heroTitles)
        ? settingsData.heroTitles
        : (settingsData.heroTitle ? [settingsData.heroTitle] : []);
      const subtitlesSrc = Array.isArray(settingsData.heroSubtitles)
        ? settingsData.heroSubtitles
        : (settingsData.heroSubtitle ? [settingsData.heroSubtitle] : []);
      const btnLabelsSrc = Array.isArray(settingsData.heroButtonLabels)
        ? settingsData.heroButtonLabels
        : (settingsData.heroButtonLabel ? [settingsData.heroButtonLabel] : ["Shop Now"]);
      const btnLinksSrc = Array.isArray(settingsData.heroButtonLinks)
        ? settingsData.heroButtonLinks
        : (settingsData.heroButtonLink ? [settingsData.heroButtonLink] : ["/products"]);
      const headingEnabledSrc = Array.isArray(settingsData.heroHeadingEnableds)
        ? settingsData.heroHeadingEnableds
        : [true, true, true, true, true];
      const subtitleEnabledSrc = Array.isArray(settingsData.heroSubtitleEnableds)
        ? settingsData.heroSubtitleEnableds
        : [true, true, true, true, true];
      const buttonEnabledSrc = Array.isArray(settingsData.heroButtonEnableds)
        ? settingsData.heroButtonEnableds
        : [true, true, true, true, true];

      setHeroTitles([...titlesSrc, ...emptyHeroArr].slice(0, 5));
      setHeroSubtitles([...subtitlesSrc, ...emptyHeroArr].slice(0, 5));
      setHeroButtonLabels([...btnLabelsSrc, ...emptyHeroArr].slice(0, 5));
      setHeroButtonLinks([...btnLinksSrc, ...emptyHeroArr].slice(0, 5));
      setHeroHeadingEnableds([...headingEnabledSrc, true, true, true, true, true].slice(0, 5));
      setHeroSubtitleEnableds([...subtitleEnabledSrc, true, true, true, true, true].slice(0, 5));
      setHeroButtonEnableds([...buttonEnabledSrc, true, true, true, true, true].slice(0, 5));
    }
  }, [settingsData]);

  const saveHeroTextMutation = useMutation({
    mutationFn: async () => {
      const existing = settingsData || {};
      const normalizedTitles = [...heroTitles];
      const normalizedSubtitles = [...heroSubtitles];
      const normalizedButtonLabels = [...heroButtonLabels];
      const normalizedButtonLinks = [...heroButtonLinks];
      const normalizedHeadingEnableds = [...heroHeadingEnableds];
      const normalizedSubtitleEnableds = [...heroSubtitleEnableds];
      const normalizedButtonEnableds = [...heroButtonEnableds];

      const firstTitle = normalizedTitles.find((t) => t && t.trim().length > 0) || existing.heroTitle || "";
      const firstSubtitle = normalizedSubtitles.find((t) => t && t.trim().length > 0) || existing.heroSubtitle || "";
      const firstLabel = normalizedButtonLabels.find((t) => t && t.trim().length > 0) || existing.heroButtonLabel || "Shop Now";
      const rawFirstLink = normalizedButtonLinks.find((t) => t && t.trim().length > 0) || existing.heroButtonLink || "/products";
      const firstLink = rawFirstLink && !/^https?:\/\//.test(rawFirstLink)
        ? (rawFirstLink.startsWith("/") ? rawFirstLink : `/${rawFirstLink}`)
        : rawFirstLink || "/products";

      // Normalize button links to ensure they start with / if they're relative paths
      const normalizedButtonLinksFixed = normalizedButtonLinks.map(link => {
        if (!link || !link.trim()) return link;
        if (/^https?:\/\//.test(link)) return link;
        return link.startsWith("/") ? link : `/${link}`;
      });

      const payload = {
        ...existing,
        heroTitles: normalizedTitles,
        heroSubtitles: normalizedSubtitles,
        heroButtonLabels: normalizedButtonLabels,
        heroButtonLinks: normalizedButtonLinksFixed,
        heroHeadingEnableds: normalizedHeadingEnableds,
        heroSubtitleEnableds: normalizedSubtitleEnableds,
        heroButtonEnableds: normalizedButtonEnableds,
        // single-value fallbacks for older consumers
        heroTitle: firstTitle,
        heroSubtitle: firstSubtitle,
        heroButtonLabel: firstLabel,
        heroButtonLink: firstLink,
      };
      const res = await authFetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        let errorMessage = `Failed to save hero text (Status: ${res.status})`;
        try {
          const errorData = await res.json();
          if (errorData.error) {
            errorMessage = errorData.error;
          } else if (errorData.message) {
            errorMessage = errorData.message;
          }
        } catch (e) {
          // If JSON parsing fails, try to get text response
          try {
            const textError = await res.text();
            if (textError) errorMessage = textError;
          } catch (e2) {
            // Ignore
          }
        }
        console.error("Save hero text failed:", {
          status: res.status,
          statusText: res.statusText,
          errorMessage,
          payload: JSON.stringify(payload).substring(0, 200)
        });
        throw new Error(errorMessage);
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Hero text updated");
    },
    onError: (e: Error) => {
      console.error("Save hero text error:", e);
      toast.error(e.message || "Failed to save hero text");
    },
  });

  const [carouselCropImage, setCarouselCropImage] = useState<string | null>(null);
  const [carouselCropIndex, setCarouselCropIndex] = useState<number | null>(null);
  const [carouselCrop, setCarouselCrop] = useState({ x: 0, y: 0 });
  const [carouselZoom, setCarouselZoom] = useState(1);
  const [carouselCroppedAreaPixels, setCarouselCroppedAreaPixels] = useState<Area | null>(null);
  const [carouselRemoveConfirmIndex, setCarouselRemoveConfirmIndex] = useState<number | null>(null);

  const onCarouselCropComplete = useCallback((_a: Area, pixels: Area) => setCarouselCroppedAreaPixels(pixels), []);

  const createCarouselImage = (url: string): Promise<HTMLImageElement> =>
    new Promise((resolve, reject) => {
      const image = new Image();
      if (url.startsWith("https://") && !url.startsWith("blob:")) image.crossOrigin = "anonymous";
      const t = setTimeout(() => reject(new Error("Image load timeout")), 10000);
      image.onload = () => { clearTimeout(t); resolve(image); };
      image.onerror = () => { clearTimeout(t); reject(new Error("Failed to load")); };
      image.src = url;
    });

  const getCarouselCroppedImg = async (imageSrc: string, pixelCrop: Area): Promise<Blob> => {
    const image = await createCarouselImage(imageSrc);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2d context");
    const sx = Math.max(0, Math.min(Math.round(pixelCrop.x), image.naturalWidth - 1));
    const sy = Math.max(0, Math.min(Math.round(pixelCrop.y), image.naturalHeight - 1));
    const sWidth = Math.max(1, Math.min(Math.round(pixelCrop.width), image.naturalWidth - sx));
    const sHeight = Math.max(1, Math.min(Math.round(pixelCrop.height), image.naturalHeight - sy));
    canvas.width = sWidth;
    canvas.height = sHeight;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Blob failed"))), "image/jpeg", 0.95);
    });
  };

  const handleCarouselCropComplete = async () => {
    if (!carouselCropImage || !carouselCroppedAreaPixels || carouselCropIndex === null) return;
    try {
      const blob = await getCarouselCroppedImg(carouselCropImage, carouselCroppedAreaPixels);
      const file = new File([blob], `carousel-${Date.now()}.jpg`, { type: "image/jpeg" });
      const fd = new FormData();
      fd.append("files", file);
      const res = await authFetch("/api/upload", { method: "POST", body: fd });
      if (!res.ok) { toast.error("Upload failed"); return; }
      const data = await res.json();
      const url = (data.urls || [])[0];
      if (url) {
        const next = [...carousel];
        next[carouselCropIndex] = url;
        saveCarouselMutation.mutate(next);
        toast.success("Carousel image updated");
      }
      if (carouselCropImage.startsWith("blob:")) URL.revokeObjectURL(carouselCropImage);
      setCarouselCropImage(null);
      setCarouselCroppedAreaPixels(null);
      setCarouselCropIndex(null);
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Crop failed");
    }
  };

  const handleCarouselCropCancel = () => {
    if (carouselCropImage?.startsWith("blob:")) URL.revokeObjectURL(carouselCropImage);
    setCarouselCropImage(null);
    setCarouselCroppedAreaPixels(null);
    setCarouselCropIndex(null);
  };

  const handleCarouselFileSelect = (e: React.ChangeEvent<HTMLInputElement>, index: number) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCarouselCropImage(URL.createObjectURL(file));
    setCarouselCrop({ x: 0, y: 0 });
    setCarouselZoom(1);
    setCarouselCroppedAreaPixels(null);
    setCarouselCropIndex(index);
    e.target.value = "";
  };

  const addBannersMutation = useMutation({
    mutationFn: async (urls: string[]) => {
      const res = await authFetch("/api/banners", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls }) });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Add banners failed");
      }
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["banners"] });
      qc.refetchQueries({ queryKey: ["banners"] });
    },
    onError: (e: Error) => toast.error(e.message || "Failed to add banners"),
  });
  const deleteBannerMutation = useMutation({
    mutationFn: async (url: string) => {
      const res = await authFetch("/api/banners", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      if (!res.ok) throw new Error("Delete banner failed");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["banners"] });
      qc.refetchQueries({ queryKey: ["banners"] });
      toast.success("Banner removed");
      setBannerToDelete(null);
    },
    onError: (e: Error) => toast.error(e.message || "Failed to delete banner"),
  });

  function ProductSelectionDialog({ open, onOpenChange, onSelect, products, categoriesData }: { open: boolean; onOpenChange: (open: boolean) => void; onSelect: (productId: string) => void; products: Product[]; categoriesData: string[] }) {
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [searchTerm, setSearchTerm] = useState("");
    const { data: allSubcatsMap = {} } = useQuery<Record<string, string[]>>({
      queryKey: ["subcategories-all-map"],
      queryFn: async () => {
        const res = await fetch(`${apiBase}/api/subcategories`);
        return res.json();
      },
    });
    const productBelongsToParent = (p: Product, parent: string): boolean => {
      const pc = (p as Product & { parentCategory?: string }).parentCategory;
      if (pc && (pc || "").toLowerCase() === parent.toLowerCase()) return true;
      if (!pc && (p.category || "").toLowerCase() === parent.toLowerCase()) return true;
      if (!pc && p.category) {
        const lc = (p.category || "").toLowerCase();
        for (const [par, subs] of Object.entries(allSubcatsMap)) {
          if (Array.isArray(subs) && subs.some((s) => (s || "").toLowerCase() === lc)) {
            return par.toLowerCase() === parent.toLowerCase();
          }
        }
      }
      return false;
    };
    const filteredProducts = useMemo(() => {
      let filtered = products;
      if (selectedCategory) filtered = filtered.filter((p) => productBelongsToParent(p, selectedCategory));
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        filtered = filtered.filter((p) => [p.name, p.brand, p.category, (p as Product & { parentCategory?: string }).parentCategory].some((v) => (v || "").toLowerCase().includes(term)));
      }
      return filtered;
    }, [products, selectedCategory, searchTerm, allSubcatsMap]);
    const catCounts = useMemo(() => {
      const counts: Record<string, number> = {};
      (categoriesData || []).forEach((c) => { counts[c] = (products || []).filter((p) => productBelongsToParent(p, c)).length; });
      return counts;
    }, [products, categoriesData, allSubcatsMap]);
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Select a Product</DialogTitle>
            <DialogDescription>Choose a product to add. You can filter by category or search by name.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <SearchInput value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Search Products..." className="w-full" />
            <div className="min-w-0 overflow-hidden">
              <h3 className="text-sm font-semibold mb-2">Categories</h3>
              <div className="flex flex-wrap gap-2 min-w-0">
                <button onClick={() => setSelectedCategory(null)} className={`rounded-lg border px-3 py-2 text-sm shrink-0 ${selectedCategory === null ? "bg-primary/10 ring-1 ring-primary" : "bg-card"}`}>All [{products.length}]</button>
                {(categoriesData || []).map((c) => (
                  <button key={c} onClick={() => setSelectedCategory(c)} className={`flex items-center min-w-0 max-w-full rounded-lg border px-3 py-2 text-sm overflow-hidden shrink ${selectedCategory?.toLowerCase() === c.toLowerCase() ? "bg-primary/10 ring-1 ring-primary" : "bg-card"}`}>
                    <span className="text-sm truncate-ellipsis block min-w-0 w-full">{c} [{catCounts[c] ?? 0}]</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredProducts.map((product) => (
                <div key={product.id} className="border rounded-lg p-3 cursor-pointer hover:bg-accent transition-colors" onClick={() => { onSelect(product.id); onOpenChange(false); }}>
                  <img src={(product.images?.[0] && !String(product.images[0]).startsWith("blob:")) ? product.images[0] : "/placeholder.svg"} alt={product.name} className="w-full h-32 object-cover rounded-md mb-2" />
                  <p className="text-sm font-semibold truncate">{product.name}</p>
                  <p className="text-xs text-muted-foreground truncate-ellipsis min-w-0">{product.category}</p>
                  <p className="text-sm font-bold mt-1">₹{product.price.toLocaleString()}</p>
                </div>
              ))}
            </div>
            {filteredProducts.length === 0 && <div className="text-center py-8 text-muted-foreground">No products found.</div>}
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  function BestSellersManager({ products }: { products: Product[] }) {
    const qc = useQueryClient();
    const { data: current = [] } = useQuery<Product[]>({ queryKey: ["bestsellers"], queryFn: async () => { const res = await authFetch("/api/bestsellers"); return res.json(); } });
    const [slotIds, setSlotIds] = useState<string[]>(["", "", "", "", ""]);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
    const [confirmRemoveIndex, setConfirmRemoveIndex] = useState<number | null>(null);
    useEffect(() => { const ids = current.map((p) => p.id); setSlotIds((["", "", "", "", ""]).map((_, i) => ids[i] || "")); }, [current]);
    const saveListMutation = useMutation({
      mutationFn: async (ids: string[]) => {
        const res = await authFetch("/api/bestsellers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
        if (!res.ok) throw new Error("Save failed");
        return res.json();
      },
      onSuccess: () => { qc.invalidateQueries({ queryKey: ["bestsellers"] }); qc.refetchQueries({ queryKey: ["bestsellers"] }); toast("Bestsellers updated"); },
    });
    const handleProductSelect = (productId: string) => {
      if (selectedSlotIndex !== null) {
        const newSlotIds = [...slotIds];
        newSlotIds[selectedSlotIndex] = productId;
        setSlotIds(newSlotIds);
        saveListMutation.mutate(newSlotIds.filter(Boolean));
      }
    };
    const handleRemove = (index: number) => {
      const newSlotIds = [...slotIds];
      newSlotIds[index] = "";
      setSlotIds(newSlotIds);
      saveListMutation.mutate(newSlotIds.filter(Boolean));
      setConfirmRemoveIndex(null);
    };
    return (
      <>
        <AlertDialog open={confirmRemoveIndex !== null} onOpenChange={(open) => !open && setConfirmRemoveIndex(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove product from Best Sellers?</AlertDialogTitle>
            </AlertDialogHeader>
            <p className="text-sm text-muted-foreground">
              {confirmRemoveIndex !== null && slotIds[confirmRemoveIndex] ? (
                <>This will remove &quot;{current.find((p) => p.id === slotIds[confirmRemoveIndex])?.name || "this product"}&quot; from Best Sellers. You can add it again later.</>
              ) : (
                "This will remove the product from Best Sellers. You can add it again later."
              )}
            </p>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (confirmRemoveIndex !== null) handleRemove(confirmRemoveIndex);
                }}
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <div className="space-y-4">
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {[0, 1, 2, 3, 4].map((idx) => {
              const pid = slotIds[idx] || "";
              const p = pid ? current.find((x) => x.id === pid) : undefined;
              return (
                <div key={`slot-${idx}`} className="relative">
                  {p ? (
                    <div className="relative overflow-hidden rounded-lg bg-card aspect-[2/3] border">
                      <img src={(p.images?.[0] && !String(p.images[0]).startsWith("blob:")) ? p.images[0] : "/placeholder.svg"} alt={p.name} className="w-full h-full object-cover" />
                      <Button variant="destructive" size="icon" className="absolute top-2 right-2 h-6 w-6 md:h-8 md:w-8 rounded-full" onClick={(e) => { e.stopPropagation(); setConfirmRemoveIndex(idx); }}><X className="h-3 w-3 md:h-4 md:w-4" /></Button>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-lg bg-card aspect-[2/3] border-2 border-dashed flex items-center justify-center cursor-pointer hover:bg-accent transition-colors" onClick={() => { setSelectedSlotIndex(idx); setDialogOpen(true); }}>
                      <Plus className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <ProductSelectionDialog open={dialogOpen} onOpenChange={setDialogOpen} onSelect={handleProductSelect} products={products} categoriesData={categoriesData || []} />
      </>
    );
  }

  function FeaturedCollectionManager({ products }: { products: Product[] }) {
    const qc = useQueryClient();
    const { data: current = [] } = useQuery<Product[]>({ queryKey: ["featured"], queryFn: async () => { const res = await authFetch("/api/featured"); return res.json(); } });
    const [slotIds, setSlotIds] = useState<string[]>(["", "", "", "", ""]);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
    const [confirmRemoveIndex, setConfirmRemoveIndex] = useState<number | null>(null);
    useEffect(() => { const ids = current.map((p) => p.id); setSlotIds((["", "", "", "", ""]).map((_, i) => ids[i] || "")); }, [current]);
    const saveListMutation = useMutation({
      mutationFn: async (ids: string[]) => {
        const res = await authFetch("/api/featured", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) });
        if (!res.ok) throw new Error("Save failed");
        return res.json();
      },
      onSuccess: () => { qc.invalidateQueries({ queryKey: ["featured"] }); qc.refetchQueries({ queryKey: ["featured"] }); toast("Featured collection updated"); },
    });
    const handleProductSelect = (productId: string) => {
      if (selectedSlotIndex !== null) {
        const newSlotIds = [...slotIds];
        newSlotIds[selectedSlotIndex] = productId;
        setSlotIds(newSlotIds);
        saveListMutation.mutate(newSlotIds.filter(Boolean));
      }
    };
    const handleRemove = (index: number) => {
      const newSlotIds = [...slotIds];
      newSlotIds[index] = "";
      setSlotIds(newSlotIds);
      saveListMutation.mutate(newSlotIds.filter(Boolean));
      setConfirmRemoveIndex(null);
    };
    return (
      <>
        <AlertDialog open={confirmRemoveIndex !== null} onOpenChange={(open) => !open && setConfirmRemoveIndex(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove product from Featured Collection?</AlertDialogTitle>
            </AlertDialogHeader>
            <p className="text-sm text-muted-foreground">
              {confirmRemoveIndex !== null && slotIds[confirmRemoveIndex] ? (
                <>This will remove &quot;{current.find((p) => p.id === slotIds[confirmRemoveIndex])?.name || "this product"}&quot; from Featured Collection. You can add it again later.</>
              ) : (
                "This will remove the product from Featured Collection. You can add it again later."
              )}
            </p>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (confirmRemoveIndex !== null) handleRemove(confirmRemoveIndex);
                }}
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
        <div className="space-y-4">
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3">
            {[0, 1, 2, 3, 4].map((idx) => {
              const pid = slotIds[idx] || "";
              const p = pid ? current.find((x) => x.id === pid) : undefined;
              return (
                <div key={`slot-${idx}`} className="relative">
                  {p ? (
                    <div className="relative overflow-hidden rounded-lg bg-card aspect-[2/3] border">
                      <img src={(p.images?.[0] && !String(p.images[0]).startsWith("blob:")) ? p.images[0] : "/placeholder.svg"} alt={p.name} className="w-full h-full object-cover" />
                      <Button variant="destructive" size="icon" className="absolute top-2 right-2 h-6 w-6 md:h-8 md:w-8 rounded-full" onClick={(e) => { e.stopPropagation(); setConfirmRemoveIndex(idx); }}><X className="h-3 w-3 md:h-4 md:w-4" /></Button>
                    </div>
                  ) : (
                    <div className="relative overflow-hidden rounded-lg bg-card aspect-[2/3] border-2 border-dashed flex items-center justify-center cursor-pointer hover:bg-accent transition-colors" onClick={() => { setSelectedSlotIndex(idx); setDialogOpen(true); }}>
                      <Plus className="h-12 w-12 text-muted-foreground" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <ProductSelectionDialog open={dialogOpen} onOpenChange={setDialogOpen} onSelect={handleProductSelect} products={products} categoriesData={categoriesData || []} />
      </>
    );
  }

  function CategoryTilesManager({ categories }: { categories: string[] }) {
    const qc = useQueryClient();
    type CategoryTile = { category: string; image: string; position: number };
    const { data: tiles = [] } = useQuery<CategoryTile[]>({
      queryKey: ["category-tiles"],
      queryFn: async () => {
        const res = await authFetch("/api/category-tiles", { cache: "no-store" });
        return res.json();
      },
    });
    const [files, setFiles] = useState<(File | null)[]>([null, null, null, null, null, null]);
    const [previewUrls, setPreviewUrls] = useState<(string | null)[]>([null, null, null, null, null, null]);
    const [values, setValues] = useState<string[]>(["", "", "", "", "", ""]);
    const [cropImage, setCropImage] = useState<string | null>(null);
    const [crop, setCrop] = useState({ x: 0, y: 0 });
    const [zoom, setZoom] = useState(1);
    const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
    const [currentPosition, setCurrentPosition] = useState<number | null>(null);
    const [confirmRemovePos, setConfirmRemovePos] = useState<number | null>(null);
    const onCropComplete = useCallback((_a: Area, pixels: Area) => setCroppedAreaPixels(pixels), []);
    const createImage = (url: string): Promise<HTMLImageElement> =>
      new Promise((resolve, reject) => {
        const image = new Image();
        if (url.startsWith("https://") && !url.startsWith("blob:")) image.crossOrigin = "anonymous";
        const t = setTimeout(() => reject(new Error("Image load timeout")), 10000);
        image.onload = () => { clearTimeout(t); resolve(image); };
        image.onerror = () => { clearTimeout(t); reject(new Error("Failed to load")); };
        image.src = url;
      });
    const getCroppedImg = async (imageSrc: string, pixelCrop: Area): Promise<Blob> => {
      const image = await createImage(imageSrc);
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No 2d context");
      const scaleX = image.naturalWidth / image.width;
      const scaleY = image.naturalHeight / image.height;
      const sourceX = pixelCrop.x * scaleX;
      const sourceY = pixelCrop.y * scaleY;
      const sourceWidth = pixelCrop.width * scaleX;
      const sourceHeight = pixelCrop.height * scaleY;
      const outputWidth = Math.round(pixelCrop.width);
      const outputHeight = Math.round(pixelCrop.height);
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, Math.round(sourceX), Math.round(sourceY), Math.round(sourceWidth), Math.round(sourceHeight), 0, 0, outputWidth, outputHeight);
      return new Promise((resolve, reject) => { canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Blob failed"))), "image/jpeg", 0.95); });
    };
    const handleCropComplete = async () => {
      if (!cropImage || !croppedAreaPixels || currentPosition === null) return;
      try {
        const blob = await getCroppedImg(cropImage, croppedAreaPixels);
        const file = new File([blob], `tile-${Date.now()}.jpg`, { type: "image/jpeg" });
        const newFiles = [...files];
        newFiles[currentPosition] = file;
        setFiles(newFiles);
        if (cropImage.startsWith("blob:")) URL.revokeObjectURL(cropImage);
        setCropImage(null);
        setCroppedAreaPixels(null);
        setCurrentPosition(null);
        toast.success("Image cropped. Click Update to upload.");
      } catch (e: unknown) {
        toast.error(e instanceof Error ? e.message : "Crop failed");
      }
    };
    const handleCropCancel = () => {
      if (cropImage?.startsWith("blob:")) URL.revokeObjectURL(cropImage);
      setCropImage(null);
      setCroppedAreaPixels(null);
      setCurrentPosition(null);
    };
    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, pos: number) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setCropImage(URL.createObjectURL(file));
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
      setCurrentPosition(pos);
      e.target.value = "";
    };
    const addMutation = useMutation({
      mutationFn: async (pos: number) => {
        const category = values[pos];
        const file = files[pos];
        const existingTile = tileByPos[pos];
        if (!category) throw new Error("Select category");
        let image = existingTile?.image;
        if (file) {
          const fd = new FormData();
          fd.append("files", file);
          const upRes = await authFetch("/api/upload", { method: "POST", body: fd });
          if (!upRes.ok) throw new Error("Upload failed");
          const up = await upRes.json();
          image = (up.urls || [])[0];
          if (!image) throw new Error("No URL");
        } else if (!existingTile) throw new Error("Select and crop an image");
        const res = await authFetch("/api/category-tiles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, image, position: pos }) });
        if (!res.ok) throw new Error("Save failed");
        await res.json();
        return { category, image, position: pos };
      },
      onSuccess: (tile, pos) => {
        qc.setQueryData<CategoryTile[]>(["category-tiles"], (old) => {
          const list = old || [];
          const filtered = list.filter((t) => t.position !== pos);
          return [...filtered, tile].sort((a, b) => a.position - b.position);
        });
        toast.success("Category tile updated");
        setFiles((fs) => { const nf = [...fs]; nf[pos] = null; return nf; });
        setValues((v) => { const nv = [...v]; nv[pos] = tile.category; return nv; });
        setCurrentPosition(null);
      },
      onError: (e: Error) => toast.error(e.message),
    });
    const delMutation = useMutation({
      mutationFn: async (position: number) => {
        const res = await authFetch(`/api/category-tiles?position=${position}`, { method: "DELETE" });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || "Delete failed");
        }
        return res.json();
      },
      onSuccess: (_data, pos) => {
        qc.setQueryData<CategoryTile[]>(["category-tiles"], (old) =>
          (old || []).filter((t) => t.position !== pos)
        );
        setValues((v) => { const nv = [...v]; nv[pos] = ""; return nv; });
        setFiles((f) => { const nf = [...f]; nf[pos] = null; return nf; });
        setConfirmRemovePos(null);
        toast.success("Category tile removed");
      },
      onError: (e: Error) => toast.error(e.message || "Failed to remove tile"),
    });
    const tileByPos: Record<number, { category: string; image: string } | undefined> = {};
    for (const t of tiles) tileByPos[t.position] = { category: t.category, image: t.image };
    useEffect(() => {
      const next = ["", "", "", "", "", ""];
      tiles.forEach((t) => { if (t.position >= 0 && t.position < 6) next[t.position] = t.category || ""; });
      setValues(next);
    }, [tiles]);
    useEffect(() => {
      const urls = files.map((f) => (f ? URL.createObjectURL(f) : null));
      setPreviewUrls((prev) => {
        prev.forEach((url) => url && URL.revokeObjectURL(url));
        return urls;
      });
      return () => urls.forEach((url) => url && URL.revokeObjectURL(url));
    }, [files]);
    return (
      <div className="space-y-6">
        <AlertDialog open={confirmRemovePos !== null} onOpenChange={(open) => !open && setConfirmRemovePos(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove this category tile?</AlertDialogTitle>
            </AlertDialogHeader>
            <p className="text-sm text-muted-foreground">
              This will remove the tile image for position {confirmRemovePos !== null ? confirmRemovePos + 1 : ""}. You can add it again later.
            </p>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (confirmRemovePos !== null) delMutation.mutate(confirmRemovePos);
                }}
                disabled={delMutation.isPending}
              >
                {delMutation.isPending ? "Removing..." : "Remove"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {[0, 1, 2, 3, 4, 5].map((pos) => {
            const existing = tileByPos[pos];
            const file = files[pos];
            const preview = previewUrls[pos] || existing?.image || "";
            const selected = values[pos] || "";
            const canSave = Boolean(selected) && (Boolean(file) || Boolean(existing?.image));
            return (
              <div key={pos} className="rounded-lg overflow-hidden border bg-card">
                <div className="relative w-full aspect-[2/3]">
                  <img
                    src={preview || "/placeholder.svg"}
                    alt={selected || existing?.category || `Tile ${pos + 1}`}
                    className="w-full h-full object-cover"
                  />

                  <input
                    id={`tile-file-${pos}`}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, pos)}
                  />
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    className="absolute top-2 right-2 h-9 w-9 rounded-full bg-background/90 shadow-md border"
                    onClick={() => (document.getElementById(`tile-file-${pos}`) as HTMLInputElement | null)?.click()}
                    title={existing?.image ? "Replace image" : "Upload image"}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>

                <div className="p-2 space-y-2">
                  <select
                    className="w-full border rounded-md px-2 py-1 bg-background text-sm"
                    value={selected}
                    onChange={(e) => setValues((v) => { const nv = [...v]; nv[pos] = e.target.value; return nv; })}
                  >
                    <option value="">Select category</option>
                    {categories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <Button
                      className="flex-1 min-w-0"
                      onClick={() => addMutation.mutate(pos)}
                      disabled={!canSave || addMutation.isPending}
                    >
                      {(addMutation.isPending && addMutation.variables === pos) ? "Saving..." : (existing?.image ? "Update" : "Add")}
                    </Button>
                    <Button
                      className="flex-1 min-w-0"
                      variant="destructive"
                      onClick={() => setConfirmRemovePos(pos)}
                      disabled={!existing?.image}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <Dialog open={!!cropImage} onOpenChange={(open) => !open && handleCropCancel()}>
          <DialogContent className="w-[98vw] sm:w-[92vw] max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Crop Image for Category Tile</DialogTitle></DialogHeader>
            {cropImage && (
              <div className="space-y-4">
                <div className="relative w-full h-[55vh] max-h-[520px] min-h-[260px] bg-black rounded-lg overflow-hidden">
                  <Cropper
                    image={cropImage}
                    crop={crop}
                    zoom={zoom}
                    aspect={2 / 3}
                    onCropChange={setCrop}
                    onZoomChange={setZoom}
                    onCropComplete={onCropComplete}
                    cropShape="rect"
                    showGrid
                    restrictPosition={false}
                    minZoom={0.3}
                    maxZoom={5}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Zoom</Label>
                  <input
                    type="range"
                    value={zoom}
                    min={0.3}
                    max={5}
                    step={0.05}
                    onChange={(e) => setZoom(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={handleCropCancel}>Cancel</Button>
                  <Button onClick={handleCropComplete} disabled={!croppedAreaPixels}>Apply Crop</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="container max-w-[1400px] px-4 md:px-8 py-6">
      <div className="flex items-center justify-between gap-3 mb-6">
        <h1 className="font-serif text-2xl md:text-3xl font-bold">Lander Assets</h1>
      </div>

      <div className="space-y-8">
        <div className="bg-card rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-2xl font-bold">Carousel Images</h2>
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              Ideal image ratio: <span className="font-medium text-foreground">16:9 (landscape)</span>
            </span>
          </div>
          <p className="text-sm text-muted-foreground">Preview matches home page hero. Use + to add or replace; Remove clears the slot.</p>
          <AlertDialog open={carouselRemoveConfirmIndex !== null} onOpenChange={(open) => !open && setCarouselRemoveConfirmIndex(null)}>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove this carousel image?</AlertDialogTitle>
              </AlertDialogHeader>
              <p className="text-sm text-muted-foreground">
                This will clear slot {carouselRemoveConfirmIndex !== null ? carouselRemoveConfirmIndex + 1 : ""}. You can add a new image later.
              </p>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  onClick={() => {
                    if (carouselRemoveConfirmIndex !== null) {
                      const next = [...carousel];
                      next[carouselRemoveConfirmIndex] = "";
                      saveCarouselMutation.mutate(next.filter(Boolean));
                      setCarouselRemoveConfirmIndex(null);
                    }
                  }}
                >
                  Remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {[0, 1, 2, 3, 4].map((idx) => {
              const currentUrl = carousel[idx] || "";
              return (
                <div key={idx} className="rounded-lg overflow-hidden border bg-card">
                  <div className="relative w-full aspect-[16/9] bg-black/5">
                    <img
                      src={currentUrl || "/placeholder.svg"}
                      alt={`Carousel slot ${idx + 1}`}
                      className="w-full h-full object-cover object-center"
                    />
                    <input
                      id={`carousel-file-${idx}`}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleCarouselFileSelect(e, idx)}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="secondary"
                      className="absolute top-2 right-2 h-9 w-9 rounded-full bg-background/90 shadow-md border"
                      onClick={() => (document.getElementById(`carousel-file-${idx}`) as HTMLInputElement | null)?.click()}
                      title={currentUrl ? "Replace image" : "Add image"}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="p-2 flex gap-2">
                    <Button
                      variant="destructive"
                      size="sm"
                      className="flex-1"
                      onClick={() => setCarouselRemoveConfirmIndex(idx)}
                      disabled={!currentUrl}
                    >
                      Remove
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-4 border-t pt-4 space-y-4">
            <h3 className="font-semibold">Hero Text (Home Page)</h3>
            <p className="text-sm text-muted-foreground">
              Configure heading, subtitle and button for each carousel image on the home page.
            </p>

            <div className="flex flex-wrap gap-2 mb-3">
              {[0, 1, 2, 3, 4].map((idx) => (
                <Button
                  key={`hero-tab-${idx}`}
                  type="button"
                  variant={activeHeroSlide === idx ? "default" : "outline"}
                  size="sm"
                  className={activeHeroSlide === idx ? "bg-primary text-primary-foreground" : ""}
                  onClick={() => setActiveHeroSlide(idx)}
                >
                  Slide {idx + 1}
                </Button>
              ))}
            </div>

            <div className="space-y-2 rounded-md border bg-muted/30 p-4">
              <p className="text-xs font-medium text-muted-foreground mb-1">
                Editing content for <span className="font-semibold">Slide {activeHeroSlide + 1}</span>
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor={`hero-title-${activeHeroSlide}`}>Heading</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Show</span>
                      <Switch
                        checked={heroHeadingEnableds[activeHeroSlide] !== false}
                        onCheckedChange={(checked) =>
                          setHeroHeadingEnableds((prev) => {
                            const next = [...prev];
                            next[activeHeroSlide] = !!checked;
                            return next;
                          })
                        }
                      />
                    </div>
                  </div>
                  <Input
                    id={`hero-title-${activeHeroSlide}`}
                    value={heroTitles[activeHeroSlide] ?? ""}
                    className={heroHeadingEnableds[activeHeroSlide] === false ? "opacity-50" : ""}
                    disabled={heroHeadingEnableds[activeHeroSlide] === false}
                    onChange={(e) =>
                      setHeroTitles((prev) => {
                        const next = [...prev];
                        next[activeHeroSlide] = e.target.value;
                        return next;
                      })
                    }
                    placeholder="Luxury Redefined"
                  />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <Label htmlFor={`hero-subtitle-${activeHeroSlide}`}>Subtitle</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Show</span>
                      <Switch
                        checked={heroSubtitleEnableds[activeHeroSlide] !== false}
                        onCheckedChange={(checked) =>
                          setHeroSubtitleEnableds((prev) => {
                            const next = [...prev];
                            next[activeHeroSlide] = !!checked;
                            return next;
                          })
                        }
                      />
                    </div>
                  </div>
                  <Input
                    id={`hero-subtitle-${activeHeroSlide}`}
                    value={heroSubtitles[activeHeroSlide] ?? ""}
                    className={heroSubtitleEnableds[activeHeroSlide] === false ? "opacity-50" : ""}
                    disabled={heroSubtitleEnableds[activeHeroSlide] === false}
                    onChange={(e) =>
                      setHeroSubtitles((prev) => {
                        const next = [...prev];
                        next[activeHeroSlide] = e.target.value;
                        return next;
                      })
                    }
                    placeholder="Experience the finest sarees for every occasion"
                  />
                </div>
              </div>
              <div className="space-y-3">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`hero-button-label-${activeHeroSlide}`}>Show button</Label>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={heroButtonEnableds[activeHeroSlide] !== false}
                          onCheckedChange={(checked) =>
                            setHeroButtonEnableds((prev) => {
                              const next = [...prev];
                              next[activeHeroSlide] = !!checked;
                              return next;
                            })
                          }
                        />
                        <span className="text-xs text-muted-foreground">
                          {heroButtonEnableds[activeHeroSlide] !== false ? "On" : "Off"}
                        </span>
                      </div>
                      <Input
                        id={`hero-button-label-${activeHeroSlide}`}
                        value={heroButtonLabels[activeHeroSlide] ?? ""}
                        className={
                          (heroButtonEnableds[activeHeroSlide] === false ? "opacity-50 " : "") +
                          "flex-1 ml-1"
                        }
                        disabled={heroButtonEnableds[activeHeroSlide] === false}
                        onChange={(e) =>
                          setHeroButtonLabels((prev) => {
                            const next = [...prev];
                            next[activeHeroSlide] = e.target.value;
                            return next;
                          })
                        }
                        placeholder="Shop Now"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`hero-button-link-${activeHeroSlide}`}>Button link</Label>
                    <Input
                      id={`hero-button-link-${activeHeroSlide}`}
                      value={heroButtonLinks[activeHeroSlide] ?? ""}
                      className={heroButtonEnableds[activeHeroSlide] === false ? "opacity-50" : ""}
                      disabled={heroButtonEnableds[activeHeroSlide] === false}
                      onChange={(e) =>
                        setHeroButtonLinks((prev) => {
                          const next = [...prev];
                          next[activeHeroSlide] = e.target.value;
                          return next;
                        })
                      }
                      placeholder="/products"
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                size="sm"
                onClick={() => saveHeroTextMutation.mutate()}
                disabled={saveHeroTextMutation.isPending}
              >
                {saveHeroTextMutation.isPending ? "Saving..." : "Save Hero Text"}
              </Button>
            </div>
          </div>
        </div>

        <Dialog open={!!carouselCropImage} onOpenChange={(open) => !open && handleCarouselCropCancel()}>
          <DialogContent className="w-[98vw] sm:w-[92vw] max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Crop Carousel Image (16:9 ratio)</DialogTitle></DialogHeader>
            {carouselCropImage && (
              <div className="space-y-4">
                <div className="relative w-full h-[55vh] max-h-[520px] min-h-[260px] bg-black rounded-lg overflow-hidden">
                  <Cropper
                    image={carouselCropImage}
                    crop={carouselCrop}
                    zoom={carouselZoom}
                    aspect={16 / 9}
                    onCropChange={setCarouselCrop}
                    onZoomChange={setCarouselZoom}
                    onCropComplete={onCarouselCropComplete}
                    cropShape="rect"
                    showGrid
                    restrictPosition={false}
                    minZoom={0.3}
                    maxZoom={5}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Zoom</Label>
                  <input
                    type="range"
                    value={carouselZoom}
                    min={0.3}
                    max={5}
                    step={0.05}
                    onChange={(e) => setCarouselZoom(Number(e.target.value))}
                    className="w-full"
                  />
                </div>
                <div className="flex gap-2 justify-end">
                  <Button variant="outline" onClick={handleCarouselCropCancel}>Cancel</Button>
                  <Button onClick={handleCarouselCropComplete} disabled={!carouselCroppedAreaPixels}>Apply Crop</Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <div className="bg-card rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-serif text-2xl font-bold">Category Tiles</h2>
            <span className="text-sm text-muted-foreground whitespace-nowrap">
              Ideal image ratio: <span className="font-medium text-foreground">2:3 (portrait)</span>
            </span>
          </div>
          <CategoryTilesManager categories={categoriesData} />
        </div>

        <div className="bg-card rounded-lg p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
            <h2 className="font-serif text-2xl font-bold">Banner Container</h2>
            <span className="text-sm text-muted-foreground">
              Ideal image ratio: <span className="font-medium text-foreground">16:5 (landscape)</span>
            </span>
          </div>
          {banners.length > 0 ? (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h3 className="text-lg font-semibold">Current Banner</h3>
                <div className="flex gap-2 flex-wrap">
                  <input id="banner-file-edit" type="file" accept="image/*" className="hidden" onChange={handleBannerFileSelect} />
                  <Button variant="outline" onClick={() => (document.getElementById("banner-file-edit") as HTMLInputElement | null)?.click()}>
                    <Pencil className="h-4 w-4 mr-2" />Edit Banner
                  </Button>
                  <Button variant="destructive" onClick={() => setBannerToDelete(banners[0])}>
                    <Trash className="h-4 w-4 mr-2" />Remove
                  </Button>
                </div>
              </div>
              <div className="rounded-lg overflow-hidden border bg-card w-full aspect-[16/5] min-h-[140px] md:min-h-[200px] flex items-center justify-center bg-muted/30">
                <img src={banners[0]} alt="Banner" className="w-full h-full md:object-cover object-contain object-center" />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <input id="banner-file" type="file" accept="image/*" className="hidden" onChange={handleBannerFileSelect} />
              <Button variant="secondary" onClick={() => (document.getElementById("banner-file") as HTMLInputElement | null)?.click()}>Upload Banner Image</Button>
              <div className="border-2 border-dashed rounded-lg p-12 text-center text-muted-foreground">
                <p>No banner image uploaded yet</p>
                <p className="text-sm mt-2">Click &quot;Upload Banner Image&quot; to add a banner</p>
              </div>
            </div>
          )}
        </div>

        <Dialog open={!!bannerCropImage} onOpenChange={(open) => !open && handleBannerCropCancel()}>
          <DialogContent className="w-[98vw] sm:w-[92vw] max-w-6xl h-[92vh] flex flex-col overflow-hidden p-4 sm:p-6">
            <DialogHeader className="flex-shrink-0"><DialogTitle>Crop Banner Image (16:5 ratio)</DialogTitle></DialogHeader>
            {bannerCropImage && (
              <div className="flex flex-col flex-1 min-h-0 gap-4 overflow-hidden">
                <div className="relative w-full flex-1 min-h-[260px] bg-black rounded-lg overflow-hidden">
                  <Cropper image={bannerCropImage} crop={bannerCrop} zoom={bannerZoom} aspect={16 / 5} onCropChange={setBannerCrop} onZoomChange={setBannerZoom} onCropComplete={onBannerCropComplete} cropShape="rect" showGrid restrictPosition={false} minZoom={0.5} maxZoom={3} />
                </div>
                <div className="flex-shrink-0 pt-3 border-t bg-background">
                  <div className="space-y-2"><Label>Zoom</Label><Slider value={[bannerZoom]} onValueChange={([v]) => setBannerZoom(v)} min={0.5} max={3} step={0.05} className="w-full" /></div>
                  <div className="mt-3 flex gap-2 justify-end">
                    <Button variant="outline" onClick={handleBannerCropCancel}>Cancel</Button>
                    <Button onClick={handleBannerCropComplete} disabled={!bannerCroppedAreaPixels}>Apply Crop & Upload</Button>
                  </div>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <div className="bg-card rounded-lg p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold">Featured Collection</h2>
          <FeaturedCollectionManager products={products} />
        </div>
        <div className="bg-card rounded-lg p-6 space-y-4">
          <h2 className="font-serif text-2xl font-bold">Best Sellers</h2>
          <BestSellersManager products={products} />
        </div>
      </div>

      <AlertDialog open={bannerToDelete !== null} onOpenChange={(open) => !open && setBannerToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete banner?</AlertDialogTitle></AlertDialogHeader>
          <p className="text-sm text-muted-foreground">Are you sure you want to remove this banner?</p>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (bannerToDelete) deleteBannerMutation.mutate(bannerToDelete); setBannerToDelete(null); }}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default AdminLanderAssets;
