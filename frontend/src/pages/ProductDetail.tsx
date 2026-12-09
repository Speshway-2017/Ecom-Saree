import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { Heart, Share2, ShoppingCart, ChevronLeft, ChevronRight, Loader2, Check, Truck, ArrowLeft, X, ZoomIn, ZoomOut, Star, MessageSquarePlus, ShieldCheck } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProduct, getProducts } from "@/lib/api";
import { apiBase, authFetch, getToken } from "@/lib/auth";
import { sanitizeUrl } from "@/lib/utils";
import type { Product, Review } from "@/types/product";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import ProductCard from "@/components/ProductCard";
import { addToCart, getCart, buyNow } from "@/lib/cart";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
const ProductDetail = () => {
  const { id: rawId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const stateFrom = (location.state as { from?: string } | null)?.from;
  const storedFrom = (() => {
    try {
      return sessionStorage.getItem("productsReturnUrl");
    } catch {
      return null;
    }
  })();
  const returnTo = stateFrom || storedFrom;
  // Decode the ID from URL (React Router should handle this, but we'll ensure it's decoded)
  const id = rawId ? decodeURIComponent(rawId) : undefined;
  
  const { data: product, isLoading } = useQuery<Product | undefined>({
    queryKey: ["product", id],
    queryFn: async () => {
      if (!id) return undefined;
      try {
        return await getProduct(id);
      } catch (error) {
        return undefined;
      }
    },
    enabled: !!id,
    refetchOnWindowFocus: true, // Refetch when user returns to tab so stock stays in sync
  });
  const { data: all } = useQuery<Product[]>({ queryKey: ["products"], queryFn: getProducts });
  const { data: subsByCat = {} as Record<string, string[]> } = useQuery<Record<string, string[]>>({
    queryKey: ["subcategories-all"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/subcategories`);
      return res.json();
    },
  });
  const [selectedImage, setSelectedImage] = useState(0);
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<"fabric" | "care" | "shipping">("fabric");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryZoom, setGalleryZoom] = useState(1);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [addedReviews, setAddedReviews] = useState<Review[]>([]);
  const [reviewFilter, setReviewFilter] = useState<"all" | "5" | "4">("all");
  const [reviewSort, setReviewSort] = useState<"recent" | "highest">("recent");
  const queryClient = useQueryClient();
  const [wish, setWish] = useState(false);
  const [cartQuantity, setCartQuantity] = useState(0); // quantity in cart for this product (from getCart)
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const relatedScrollRef = useRef<HTMLDivElement>(null);

  const syncCartQuantity = () => {
    if (!product?.id) {
      setCartQuantity(0);
      return;
    }
    const items = getCart();
    const item = items.find((i) => i.product.id === product.id);
    setCartQuantity(item?.quantity ?? 0);
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    if (product && product.id) {
      setWish(isWishlisted(String(product.id)));
    } else {
      setWish(false);
    }
    syncCartQuantity();
  }, [id, product]);

  useEffect(() => {
    const handler = () => syncCartQuantity();
    window.addEventListener("cart:update", handler);
    return () => window.removeEventListener("cart:update", handler);
  }, [product?.id]);

  useEffect(() => {
    if (product && product.images && Array.isArray(product.images)) {
      const len = product.images.filter((u) => typeof u === "string" && u && !u.startsWith("blob:")).length;
      setSelectedImage((i) => (i >= len ? 0 : i));
    }
  }, [product]);

  useEffect(() => {
    const handler = () => {
      if (product && product.id) {
        setWish(isWishlisted(String(product.id)));
      } else {
        setWish(false);
      }
    };
    window.addEventListener("wishlist:update", handler as EventListener);
    return () => {
      window.removeEventListener("wishlist:update", handler as EventListener);
    };
  }, [product]);

  const imagesLength = (product?.images && Array.isArray(product.images) ? product.images : []).filter(
    (u) => typeof u === "string" && u && !u.startsWith("blob:")
  ).length;

  // Gallery lightbox: body scroll lock, keyboard nav
  useEffect(() => {
    if (!galleryOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGalleryOpen(false);
        setGalleryZoom(1);
      } else if (e.key === "ArrowLeft" && imagesLength > 0) {
        setSelectedImage((i) => (i <= 0 ? imagesLength - 1 : i - 1));
      } else if (e.key === "ArrowRight" && imagesLength > 0) {
        setSelectedImage((i) => (i >= imagesLength - 1 ? 0 : i + 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [galleryOpen, imagesLength]);

  if (isLoading) {
    return (
      <div className="container px-0 md:px-4 py-16">
        <div className="grid md:grid-cols-[88px_minmax(0,520px)_1fr] gap-4 mb-16">
          <div className="hidden md:flex md:flex-col gap-1">
            {[...Array(4)].map((_, index) => (
              <Skeleton key={index} className="w-[66px] aspect-[33/42] rounded-md" />
            ))}
          </div>
          <div>
            <Skeleton className="mb-4 aspect-[33/42] max-w-[520px] rounded-lg" />
            <div className="md:hidden flex gap-2 overflow-x-auto pb-2">
              {[...Array(4)].map((_, index) => (
                <Skeleton key={index} className="flex-shrink-0 w-14 aspect-[33/42] rounded-md" />
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <div>
              <Skeleton className="h-10 w-3/4 mb-2" />
              <Skeleton className="h-5 w-1/2" />
            </div>
            <div className="flex items-center gap-4">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-4 w-32" />
            </div>
            <Skeleton className="h-8 w-40" />
            <div className="space-y-4">
              <Skeleton className="h-6 w-48" />
              <div className="flex gap-2 max-w-sm">
                <Skeleton className="h-10 flex-1" />
                <Skeleton className="h-10 w-20" />
              </div>
            </div>
            <div className="flex gap-3">
              <Skeleton className="h-12 flex-1" />
              <Skeleton className="h-12 w-12" />
              <Skeleton className="h-12 w-12" />
            </div>
          </div>
        </div>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  // Show "Product not found" only when loading is complete and product is undefined
  if (!isLoading && !product) {
    return (
      <div className="container px-0 md:px-4 py-16 text-center">
        <h1 className="text-2xl font-bold mb-4">Product not found</h1>
        <Button
        variant="outline"
        onClick={() => {
          if (returnTo) {
            try {
              sessionStorage.removeItem("productsReturnUrl");
            } catch {}
            navigate(returnTo, { replace: true });
          } else {
            navigate(-1);
          }
        }}
      >
        Back
      </Button>
      </div>
    );
  }

  const relatedProducts = Array.isArray(all) ? all.filter((p) => p && String(p.id) !== String(id)).slice(0, 30) : [];

  const handleWishlistToggle = () => {
    toggleWishlist(product);
    if (product && product.id) setWish(isWishlisted(String(product.id)));
    else setWish(false);
  };

  const handleShare = async () => {
    const url = window.location.href;
    const title = product?.name ?? document.title;
    const text = `${title} - ${url}`;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      (window.matchMedia && window.matchMedia("(max-width: 768px)").matches);
    const hasShareAPI = "share" in navigator && typeof (navigator as Navigator & { share?: (d: ShareData) => Promise<void> }).share === "function";

    if (isMobile || hasShareAPI) {
      try {
        await (navigator as Navigator & { share: (d: ShareData) => Promise<void> }).share({ title, text, url });
        return;
      } catch (e: unknown) {
        const err = e as { name?: string; message?: string };
        if (err?.name === "AbortError" || err?.message?.toLowerCase().includes("cancel") || err?.message?.toLowerCase().includes("abort")) {
          return;
        }
      }
    }

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied to clipboard");
      } else {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        textarea.style.left = "-999999px";
        textarea.style.top = "0";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        try {
          if (document.execCommand("copy")) {
            toast.success("Link copied to clipboard");
          } else {
            throw new Error("Copy command failed");
          }
        } catch {
          setShareUrl(url);
          setShowShareDialog(true);
        }
        document.body.removeChild(textarea);
      }
    } catch {
      setShareUrl(url);
      setShowShareDialog(true);
    }
  };
  const images = (product?.images && Array.isArray(product.images) ? product.images : []).filter((u) => typeof u === "string" && u && !u.startsWith("blob:"));
  const mainImageUrl = (images[selectedImage] ?? images[0]) || "/placeholder.svg";
  const price = Number(product?.price) ?? 0;
  const stock = Number(product?.stock) ?? 0;

  const handleAddToCart = () => {
    addToCart(product, qty);
    toast.success("Product added to cart");
    syncCartQuantity();
  };
  const handleBuyNow = async () => {
    try {
      await buyNow(product, qty);
      navigate("/checkout");
    } catch {
      toast.error("Failed to proceed. Please try again.");
    }
  };

  return (
    <div>
      <div className="container px-0 md:px-4 pt-0 pb-24 md:py-8">
        <div className="hidden md:block">
          <button
            type="button"
            onClick={() => {
              if (returnTo) {
                try {
                  sessionStorage.removeItem("productsReturnUrl");
                } catch {}
                navigate(returnTo, { replace: true });
              } else {
                navigate(-1);
              }
            }}
            className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-6 group"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform" />
            <span className="text-sm font-medium">Back</span>
          </button>
        </div>
        <div className="grid md:grid-cols-[minmax(360px,500px)_minmax(0,1fr)] md:gap-12 md:max-w-6xl md:mx-auto gap-x-0 gap-y-4 mb-12 md:mb-16 md:px-0 md:items-start">
          {/* Main image — clickable to open gallery lightbox */}
          <div className="min-w-0 relative z-10 flex flex-col items-center md:items-stretch">
            <div className="relative w-full md:max-h-[calc(100vh-8rem)]">
              <button
                type="button"
                onClick={() => images.length > 0 && setGalleryOpen(true)}
                className="relative block w-full md:rounded-2xl md:border md:border-border/60 md:shadow-sm overflow-hidden cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                <img
                  src={mainImageUrl}
                  alt={product.name}
                  className="block w-full aspect-square md:aspect-[4/4.2] md:max-h-[calc(100vh-10rem)] object-cover object-top align-top"
                  onError={() => setSelectedImage(0)}
                />
                <span className="hidden md:inline-flex items-center absolute top-3 left-3 z-20 rounded-full bg-white/95 backdrop-blur-sm border border-black/5 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-foreground shadow-sm pointer-events-none">
                  Handloom Collection
                </span>
                {product.discount && (
                  <Badge className="hidden md:inline-flex absolute top-3 right-3 z-20 rounded-full bg-secondary text-secondary-foreground px-3 py-1 text-[11px] font-bold uppercase tracking-wider shadow-sm pointer-events-none">
                    {product.discount}% OFF
                  </Badge>
                )}
              </button>
              <button
                type="button"
                aria-label="Back"
                onClick={() => {
                  if (returnTo) {
                    try {
                      sessionStorage.removeItem("productsReturnUrl");
                    } catch {}
                    navigate(returnTo, { replace: true });
                  } else {
                    navigate(-1);
                  }
                }}
                className="md:hidden absolute top-3 left-3 z-20 h-9 w-9 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-md flex items-center justify-center hover:bg-white transition-colors"
              >
                <ChevronLeft className="h-5 w-5 text-foreground" />
              </button>
              <div className="absolute top-3 right-3 md:top-auto md:bottom-3 md:right-3 z-20 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleWishlistToggle}
                  aria-label={wish ? "Remove from wishlist" : "Add to wishlist"}
                  className="h-9 w-9 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-md flex items-center justify-center hover:bg-white transition-colors"
                >
                  <Heart className={`h-4 w-4 ${wish ? "text-red-500 fill-red-500" : "text-foreground"}`} />
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share product"
                  className="md:hidden h-9 w-9 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-md flex items-center justify-center hover:bg-white transition-colors"
                >
                  <Share2 className="h-4 w-4 text-foreground" />
                </button>
              </div>
              <div className="md:hidden absolute bottom-6 left-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 px-2.5 py-1 shadow-md text-xs font-semibold text-foreground pointer-events-none">
                <span>
                  {(() => {
                    const revs = Array.isArray(product?.reviews) ? product.reviews : [];
                    if (!revs.length) return "4.7";
                    return (revs.reduce((s, r) => s + Number(r.rating || 0), 0) / revs.length).toFixed(1);
                  })()}
                </span>
                <Star className="h-3.5 w-3.5 fill-secondary text-secondary" />
                <span className="text-muted-foreground font-normal">
                  | {Array.isArray(product?.reviews) && product.reviews.length > 0 ? product.reviews.length : 3}
                </span>
              </div>
            </div>
            {images.length > 1 && (
              <>
                <div className="md:hidden flex gap-2 overflow-x-auto pb-1 mt-3">
                  {images.map((image, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setSelectedImage(index)}
                      className={`flex-shrink-0 w-14 aspect-[33/42] rounded-md overflow-hidden bg-background flex items-center justify-center ${
                        selectedImage === index ? "ring-2 ring-primary ring-inset" : ""
                      }`}
                    >
                      <img
                        src={image || "/placeholder.svg"}
                        alt={`${product.name} ${index + 1}`}
                        className="w-full h-full object-contain"
                      />
                    </button>
                  ))}
                </div>
                <div className="hidden md:grid md:grid-cols-4 gap-3 mt-4 w-full">
                  {images.slice(0, 4).map((image, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => setSelectedImage(index)}
                      className={`aspect-square rounded-xl overflow-hidden bg-card border transition-all ${
                        selectedImage === index
                          ? "ring-2 ring-secondary border-secondary shadow-sm"
                          : "border-border/70 opacity-80 hover:opacity-100"
                      }`}
                    >
                      <img
                        src={image || "/placeholder.svg"}
                        alt={`${product.name} ${index + 1}`}
                        className="w-full h-full object-cover object-top"
                      />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Product Info — elevated sheet on mobile */}
          <div className="space-y-4 md:space-y-5 min-w-0 overflow-hidden -mt-4 relative z-20 rounded-t-3xl bg-background pt-5 px-4 md:mt-0 md:rounded-none md:pt-0 md:px-0">
            <div className="hidden md:flex items-center justify-between gap-4">
              <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-secondary">
                Savitri Signature Series
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleShare}
                className="rounded-full px-4 h-8 text-[11px] font-semibold uppercase tracking-[0.14em] border-border/80 hover:bg-muted/60"
              >
                <Share2 className="h-3.5 w-3.5 mr-1.5" />
                Share
              </Button>
            </div>

            <div>
              <h1 className="font-serif text-xl sm:text-2xl md:text-4xl font-bold md:font-normal uppercase tracking-wide md:leading-[1.12]">
                <span className="break-words-safe">{product.name}</span>
              </h1>
            </div>

            <div className="hidden md:flex items-center gap-2 text-sm">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star key={i} className="h-4 w-4 fill-secondary text-secondary" />
                ))}
              </div>
              <span className="font-semibold text-foreground">
                {(() => {
                  const revs = Array.isArray(product?.reviews) ? product.reviews : [];
                  if (!revs.length) return "4.7";
                  return (revs.reduce((s, r) => s + Number(r.rating || 0), 0) / revs.length).toFixed(1);
                })()}
              </span>
              <span className="text-muted-foreground text-xs">
                ({Array.isArray(product?.reviews) && product.reviews.length > 0 ? product.reviews.length : 3} Customer Reviews)
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 md:gap-3 flex-wrap">
              <span className="text-2xl md:text-3xl font-bold md:text-secondary">
                ₹{price.toLocaleString()}
              </span>
              {product?.originalPrice != null && (
                <span className="text-base text-muted-foreground line-through">
                  ₹{Number(product.originalPrice).toLocaleString()}
                </span>
              )}
              {product?.discount ? (
                <span className="md:hidden text-xs font-bold text-green-700 uppercase">
                  {product.discount}% OFF
                </span>
              ) : null}
              {(product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0)) > 0 && (
                <Badge
                  variant="secondary"
                  className="hidden md:inline-flex rounded-full bg-secondary/15 text-secondary border border-secondary/30 hover:bg-secondary/15 font-semibold px-3 py-0.5 text-xs"
                >
                  Save ₹{((product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0))).toLocaleString()}
                  {product?.discount ? ` (${product.discount}%)` : ""}
                </Badge>
              )}
            </div>
            <p className="hidden md:block text-xs text-muted-foreground">
              Inclusive of all taxes. Free express shipping nationwide.
            </p>
            <div className="hidden md:block border-t border-border/70 pt-4 text-sm text-muted-foreground leading-relaxed">
              {product.description?.trim()
                ? product.description
                : "Handwoven from fine silk and traditional zari threads with intricate heritage motifs. Features a graceful drape, rich pallu detailing, and an unstitched matching blouse piece for timeless festive elegance."}
            </div>

            <div className="hidden md:block pt-1">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground mb-2">
                Quantity
              </p>
              <div className="inline-flex items-center border border-border rounded-lg bg-card h-10">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3.5 h-full text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <span className="px-4 text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, stock), q + 1))}
                  className="px-3.5 h-full text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>
            </div>

            <div className="hidden md:grid md:grid-cols-2 gap-3 pt-1">
              <Button
                className="w-full h-12 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/90 font-semibold uppercase tracking-[0.14em] text-xs"
                onClick={handleAddToCart}
                disabled={stock < 1 || cartQuantity > 0}
              >
                {cartQuantity > 0 ? (
                  <>
                    <Check className="h-4 w-4 mr-2" />
                    Added to Cart
                  </>
                ) : (
                  <>
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Add to Cart
                  </>
                )}
              </Button>
              <Button
                variant="outline"
                className="w-full h-12 rounded-lg bg-card border-border hover:bg-muted/60 font-semibold uppercase tracking-[0.14em] text-xs"
                disabled={stock < 1}
                onClick={handleBuyNow}
              >
                Buy Now
              </Button>
            </div>

            {/* Trust & Delivery Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl border bg-card p-3 shadow-sm text-center md:w-full md:rounded-none md:border-0 md:border-t md:border-border/70 md:bg-transparent md:shadow-none md:px-0 md:pt-5">
              <div className="flex flex-col items-center gap-1">
                <Truck className="h-4 w-4 text-secondary" />
                <span className="text-[11px] font-semibold text-foreground">Fast Dispatch</span>
                <span className="hidden md:inline text-[10px] text-muted-foreground">24–48h Express Ship</span>
              </div>
              <div className="flex flex-col items-center gap-1 border-x md:border-x-0 px-1">
                <ShieldCheck className="h-4 w-4 text-secondary" />
                <span className="text-[11px] font-semibold text-foreground">Pure Handloom</span>
                <span className="hidden md:inline text-[10px] text-muted-foreground">Certified Heritage Silk</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <Check className={`h-4 w-4 ${stock > 0 ? "text-secondary" : "text-destructive"}`} />
                <span className={`text-[11px] font-semibold ${stock > 0 ? "text-foreground" : "text-destructive"}`}>
                  {stock > 0 ? `${stock} in Stock` : "Sold Out"}
                </span>
                <span className="hidden md:inline text-[10px] text-muted-foreground">7-Day Easy Exchange</span>
              </div>
            </div>

            {Array.isArray(product.colorLinks) && product.colorLinks.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2 text-sm">Color</h3>
                <div className="flex gap-2">
                  {product.colorLinks.map((c) => {
                    const safeUrl = sanitizeUrl(c.url);
                    const isExternal = /^https?:\/\//i.test(safeUrl);
                    return (
                      <a
                        key={c.image + c.url}
                        href={safeUrl}
                        {...(isExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        className="w-10 h-10 rounded-md overflow-hidden border bg-card flex items-center justify-center"
                      >
                        <img src={c.image || "/placeholder.svg"} alt="color" className="w-full h-full object-cover" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="md:hidden rounded-2xl border bg-card px-4 shadow-sm">
              <Accordion type="single" collapsible defaultValue="product-details" className="w-full">
              <AccordionItem value="product-details">
                <AccordionTrigger className="py-4 font-semibold text-left">Product Details</AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4">
                  <p><strong className="text-foreground">Product Code</strong>: {product?.id}</p>
                  <p className="text-xs mt-3">Note: Product color may slightly vary due to lighting or monitor settings.</p>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="care">
                <AccordionTrigger className="py-4 font-semibold text-left">Care Instructions</AccordionTrigger>
                <AccordionContent className="text-muted-foreground text-sm pb-4">
                  {product?.care ? (
                    <div className="leading-relaxed whitespace-pre-wrap break-words">{product.care}</div>
                  ) : null}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
            </div>
          </div>
        </div>

        {/* Desktop Tabbed Specifications */}
        <div className="hidden md:block md:max-w-6xl md:mx-auto mb-16">
          <div className="flex items-center gap-8 border-b border-border">
            {[
              { id: "fabric" as const, label: "Fabric & Craftsmanship" },
              { id: "care" as const, label: "Draping & Care Guide" },
              { id: "shipping" as const, label: "Shipping & Returns" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3.5 text-xs font-semibold uppercase tracking-[0.16em] border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? "border-secondary text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="mt-6 rounded-xl border border-border/80 bg-card p-6 md:p-8 shadow-sm text-sm text-muted-foreground leading-relaxed">
            {activeTab === "fabric" && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-foreground mb-3">
                    Weave &amp; Fabric
                  </h4>
                  <p>• <strong className="text-foreground">Fabric:</strong> Pure Handloom Silk &amp; Traditional Zari Blend</p>
                  <p>• <strong className="text-foreground">Length:</strong> 5.5 Meters Saree + 0.8m Unstitched Blouse Piece</p>
                  <p>• <strong className="text-foreground">Product Code:</strong> {product?.id}{product?.category ? ` (${product.category})` : ""}</p>
                </div>
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-foreground mb-3">
                    Features &amp; Finish
                  </h4>
                  <p>• <strong className="text-foreground">Border &amp; Pallu:</strong> Intricate heritage zari weaving</p>
                  <p>• <strong className="text-foreground">Drape:</strong> Breathable, lightweight &amp; graceful fall</p>
                  <p>• <strong className="text-foreground">Colorfastness:</strong> Artisanal dyeing engineered for lasting luster</p>
                </div>
              </div>
            )}
            {activeTab === "care" && (
              <div className="space-y-2.5 max-w-3xl">
                <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-foreground mb-2">
                  Draping &amp; Care Instructions
                </h4>
                {product?.care ? (
                  <p className="whitespace-pre-wrap break-words">{product.care}</p>
                ) : (
                  <p>
                    Dry clean only for the first few washes to preserve zari sheen and fabric luster. Store wrapped in a soft muslin cloth away from direct sunlight and moisture.
                  </p>
                )}
              </div>
            )}
            {activeTab === "shipping" && (
              <div className="space-y-2.5 max-w-3xl">
                <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-foreground mb-2">
                  Shipping &amp; Easy Returns
                </h4>
                <p>
                  Complimentary insured express shipping across India within 5–6 business days. Orders placed before 2 PM IST are dispatched within 24–48 hours.
                </p>
                <p>
                  7-day hassle-free exchange or return for unworn sarees with original tags and folding intact.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Customer Reviews */}
        {(() => {
          const demoReviews: Review[] = [
            {
              id: "demo-1",
              author: "Ananya Reddy",
              rating: 5,
              comment:
                "Absolutely gorgeous saree! The silk texture feels rich, drapes effortlessly, and the zari border looks even better in person.",
              date: "2026-11-18",
            },
            {
              id: "demo-2",
              author: "Priya Sharma",
              rating: 5,
              comment:
                "Wore this for a family wedding and received so many compliments. Color matches the photos and delivery was super quick.",
              date: "2026-11-09",
            },
            {
              id: "demo-3",
              author: "Lakshmi Devi",
              rating: 4,
              comment:
                "Very elegant weave and comfortable to wear all day. Packaging from Savitri Sarees was neat and festive.",
              date: "2026-10-27",
            },
          ];
          const baseReviews = Array.isArray(product?.reviews) ? product.reviews : [];
          const sourceReviews = baseReviews.length > 0 ? baseReviews : demoReviews;
          const existingIds = new Set(sourceReviews.map((r) => r.id));
          const allReviews = [
            ...addedReviews.filter((r) => !existingIds.has(r.id)),
            ...sourceReviews,
          ];
          const avgRating = allReviews.length
            ? (
                allReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) /
                allReviews.length
              ).toFixed(1)
            : null;

          const handleSubmitReview = async (e: React.FormEvent) => {
            e.preventDefault();
            if (!getToken()) {
              toast.error("Please sign in to write a review");
              navigate("/login");
              return;
            }
            if (!reviewComment.trim()) {
              toast.error("Please enter your review comment");
              return;
            }
            setSubmittingReview(true);
            try {
              const res = await authFetch(`/api/products/${encodeURIComponent(product.id)}/reviews`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  rating: reviewRating,
                  comment: reviewComment.trim(),
                }),
              });
              const data = await res.json();
              if (!res.ok) {
                toast.error(data?.error || "Failed to submit review");
                return;
              }
              setAddedReviews((prev) => [data as Review, ...prev]);
              setReviewComment("");
              setReviewRating(5);
              setReviewFormOpen(false);
              queryClient.invalidateQueries({ queryKey: ["product", id] });
              toast.success("Thank you for your review!");
            } catch {
              toast.error("Failed to submit review");
            } finally {
              setSubmittingReview(false);
            }
          };

          const fiveStarCount = allReviews.filter((r) => Math.round(Number(r.rating || 0)) === 5).length;
          const fourStarCount = allReviews.filter((r) => Math.round(Number(r.rating || 0)) === 4).length;
          const filteredReviews = allReviews
            .filter((r) => {
              if (reviewFilter === "5") return Math.round(Number(r.rating || 0)) === 5;
              if (reviewFilter === "4") return Math.round(Number(r.rating || 0)) === 4;
              return true;
            })
            .slice()
            .sort((a, b) => {
              if (reviewSort === "highest") {
                return Number(b.rating || 0) - Number(a.rating || 0);
              }
              return String(b.date || "").localeCompare(String(a.date || ""));
            });

          return (
            <section className="mt-10 md:mt-16 px-4 md:px-0 md:max-w-6xl md:mx-auto">
              <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-secondary mb-1">
                    Verified Buyer Feedback
                  </p>
                  <h2 className="font-serif text-2xl md:text-3xl font-bold md:font-normal uppercase tracking-wide">
                    Customer Reviews
                  </h2>
                </div>
                <Button
                  type="button"
                  size="sm"
                  className="rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/90 px-4 h-10 text-xs font-semibold uppercase tracking-[0.14em]"
                  onClick={() => {
                    if (!getToken()) {
                      toast.error("Please sign in to write a review");
                      navigate("/login");
                      return;
                    }
                    setReviewFormOpen((prev) => !prev);
                  }}
                >
                  <MessageSquarePlus className="h-4 w-4 mr-1.5" />
                  Write a Review
                </Button>
              </div>

              {/* Rating Summary & Distribution Card */}
              <div className="rounded-2xl border border-border/80 bg-card p-6 md:p-8 shadow-sm mb-6 grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 md:gap-10 items-center">
                <div className="flex flex-col items-center justify-center text-center md:border-r md:border-border/70 md:pr-8">
                  <span className="text-4xl md:text-5xl font-bold text-secondary tabular-nums">
                    {avgRating || "4.7"}
                  </span>
                  <div className="flex items-center gap-1 my-2">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className="h-4 w-4 fill-secondary text-secondary" />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Based on {allReviews.length} Verified Customer {allReviews.length === 1 ? "Review" : "Reviews"}
                  </p>
                </div>

                <div className="space-y-2">
                  {[5, 4, 3, 2, 1].map((stars) => {
                    const count = allReviews.filter((r) => Math.round(Number(r.rating || 0)) === stars).length;
                    const pct = allReviews.length > 0 ? Math.round((count / allReviews.length) * 100) : 0;
                    return (
                      <div key={stars} className="flex items-center gap-3 text-xs">
                        <span className="w-12 text-muted-foreground font-medium shrink-0">
                          {stars} {stars === 1 ? "Star" : "Stars"}
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
                          <div
                            className="h-full rounded-full bg-secondary transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-muted-foreground tabular-nums shrink-0">
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Filter & Sort Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-4 py-3 mb-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground mr-1">
                    Filter:
                  </span>
                  {[
                    { id: "all" as const, label: `All (${allReviews.length})` },
                    { id: "5" as const, label: `★ 5 Stars (${fiveStarCount})` },
                    { id: "4" as const, label: `★ 4 Stars (${fourStarCount})` },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setReviewFilter(chip.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        reviewFilter === chip.id
                          ? "bg-secondary text-secondary-foreground border-secondary"
                          : "bg-background text-foreground border-border hover:bg-muted/60"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Sort By:
                  </span>
                  <select
                    value={reviewSort}
                    onChange={(e) => setReviewSort(e.target.value as "recent" | "highest")}
                    aria-label="Sort reviews"
                    className="h-8 rounded-lg border border-border bg-background px-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-secondary"
                  >
                    <option value="recent">Most Recent</option>
                    <option value="highest">Highest Rated</option>
                  </select>
                </div>
              </div>

              {reviewFormOpen && (
                <form
                  onSubmit={handleSubmitReview}
                  className="rounded-2xl border bg-card p-4 sm:p-5 shadow-sm mb-5 space-y-3.5"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                      Your Rating
                    </p>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setReviewRating(star)}
                          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                          className="p-1"
                        >
                          <Star
                            className={`h-6 w-6 transition-colors ${
                              star <= reviewRating
                                ? "fill-secondary text-secondary"
                                : "text-muted-foreground/40"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <textarea
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      rows={3}
                      placeholder="Share your experience with the fabric, drape, and quality..."
                      className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setReviewFormOpen(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={submittingReview}
                      className="rounded-xl"
                    >
                      {submittingReview ? "Submitting..." : "Submit Review"}
                    </Button>
                  </div>
                </form>
              )}

              {filteredReviews.length > 0 ? (
                <div className="space-y-4">
                  {filteredReviews.map((review) => {
                    const authorName = review.author || "Customer";
                    const initial = authorName.trim().charAt(0).toUpperCase() || "C";
                    return (
                      <div
                        key={review.id}
                        className="rounded-xl border border-border/80 bg-card p-5 md:p-6 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="h-9 w-9 rounded-full bg-secondary/15 text-secondary font-semibold text-sm flex items-center justify-center shrink-0">
                              {initial}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-sm text-foreground truncate">
                                  {authorName}
                                </span>
                                <span className="inline-flex items-center rounded-full border border-secondary/30 bg-secondary/10 px-2 py-0.5 text-[10px] font-semibold text-secondary">
                                  Verified Buyer
                                </span>
                              </div>
                              <p className="text-[11px] text-muted-foreground mt-0.5">
                                {review.date}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {[1, 2, 3, 4, 5].map((s) => (
                              <Star
                                key={s}
                                className={`h-3.5 w-3.5 ${
                                  s <= Number(review.rating || 0)
                                    ? "fill-secondary text-secondary"
                                    : "text-muted-foreground/30"
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        {review.comment && (
                          <p className="text-sm text-muted-foreground leading-relaxed">
                            {review.comment}
                          </p>
                        )}
                        <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>Helpful Review</span>
                          <span>Savitri Verified Review</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground">
                  No customer reviews yet.
                </div>
              )}
            </section>
          );
        })()}

        {/* Related Products */}
        <div className="relative mt-12 md:mt-16 px-4 md:px-0 md:max-w-6xl md:mx-auto">
          <div className="flex items-center justify-between gap-4 mb-6">
            <h2 className="font-serif text-2xl md:text-3xl font-bold">You May Also Like</h2>
            <Link
              to="/products"
              className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.14em] text-secondary hover:text-secondary/80 transition-colors shrink-0"
            >
              View All
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="flex items-stretch gap-4 overflow-x-auto overflow-y-hidden scroll-smooth scrollbar-hide snap-x snap-mandatory pb-2" ref={relatedScrollRef}>
            {relatedProducts.map((product) => (
              <div key={product.id} className="flex-shrink-0 w-[calc(55%-0.5rem)] sm:w-[calc(33.333%-0.67rem)] md:w-[calc(25%-0.75rem)] snap-start">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </div>
      
      {/* Image Gallery Lightbox — zoom, popup, toggle images */}
      {galleryOpen && images.length > 0 && (
        <div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-white"
          role="dialog"
          aria-modal="true"
          aria-label="Product image gallery"
        >
          <button
            type="button"
            onClick={() => { setGalleryOpen(false); setGalleryZoom(1); }}
            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
            aria-label="Close gallery"
          >
            <X className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSelectedImage((i) => (i <= 0 ? images.length - 1 : i - 1))}
                className="absolute left-4 top-1/2 -translate-y-1/2 z-10 p-3 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
                aria-label="Previous image"
              >
                <ChevronLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                onClick={() => setSelectedImage((i) => (i >= images.length - 1 ? 0 : i + 1))}
                className="absolute right-4 top-1/2 -translate-y-1/2 z-10 p-3 rounded-full bg-black/5 hover:bg-black/10 transition-colors"
                aria-label="Next image"
              >
                <ChevronRight className="h-8 w-8" />
              </button>
            </>
          )}

          <div className="absolute top-4 left-4 flex items-center gap-1 z-10">
            <button
              type="button"
              onClick={() => setGalleryZoom((z) => Math.min(3, z + 0.5))}
              disabled={galleryZoom >= 3}
              className="p-2 rounded-full bg-black/5 hover:bg-black/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setGalleryZoom((z) => Math.max(0.5, z - 0.5))}
              disabled={galleryZoom <= 0.5}
              className="p-2 rounded-full bg-black/5 hover:bg-black/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 flex items-center justify-center overflow-auto min-h-0 p-16 scrollbar-hide">
            <img
              src={images[selectedImage] || "/placeholder.svg"}
              alt={`${product.name} ${selectedImage + 1}`}
              className="max-w-full max-h-[85vh] object-contain transition-transform duration-200"
              style={{ transform: `scale(${galleryZoom})` }}
              draggable={false}
            />
          </div>

          {images.length > 1 && (
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-sm text-muted-foreground">
              {selectedImage + 1} / {images.length}
            </div>
          )}
        </div>
      )}

      {/* Share Dialog Fallback */}
      <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Product</DialogTitle>
            <DialogDescription>
              Copy this link to share the product:
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input 
              value={shareUrl} 
              readOnly 
              className="flex-1"
              onClick={(e) => (e.target as HTMLInputElement).select()}
            />
            <Button
              onClick={async () => {
                try {
                  if (navigator.clipboard && navigator.clipboard.writeText) {
                    await navigator.clipboard.writeText(shareUrl);
                    toast.success("Link copied to clipboard");
                  } else {
                    const textarea = document.createElement("textarea");
                    textarea.value = shareUrl;
                    textarea.style.position = "fixed";
                    textarea.style.opacity = "0";
                    document.body.appendChild(textarea);
                    textarea.select();
                    document.execCommand("copy");
                    document.body.removeChild(textarea);
                    toast.success("Link copied to clipboard");
                  }
                  setShowShareDialog(false);
                } catch (error) {
                  toast.error("Failed to copy link");
                }
              }}
            >
              Copy
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Mobile Sticky Bottom Action Bar */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
        <div className="grid grid-cols-2 gap-3">
          <Button
            variant="outline"
            className="w-full h-11 rounded-xl bg-card border-border hover:bg-primary/10 hover:text-primary font-semibold"
            onClick={handleAddToCart}
            disabled={stock < 1 || cartQuantity > 0}
          >
            {cartQuantity > 0 ? (
              <>
                <Check className="h-4 w-4 mr-1.5" />
                Added
              </>
            ) : (
              <>
                <ShoppingCart className="h-4 w-4 mr-1.5" />
                Add to cart
              </>
            )}
          </Button>
          <Button
            className="w-full h-11 rounded-xl bg-secondary text-secondary-foreground hover:bg-secondary/90 font-semibold"
            disabled={stock < 1}
            onClick={handleBuyNow}
          >
            Buy now
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
