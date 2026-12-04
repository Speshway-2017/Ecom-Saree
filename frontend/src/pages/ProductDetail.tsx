import { useEffect, useRef, useState } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { Heart, Share2, ShoppingCart, ChevronLeft, ChevronRight, Loader2, Check, Truck, ArrowLeft, X, ZoomIn, ZoomOut, Star, MessageSquarePlus, ShieldCheck } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getProduct, getProducts } from "@/lib/api";
import { apiBase, authFetch, getToken } from "@/lib/auth";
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
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [galleryZoom, setGalleryZoom] = useState(1);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [addedReviews, setAddedReviews] = useState<Review[]>([]);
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
    addToCart(product, 1);
    toast.success("Product added to cart");
    syncCartQuantity();
  };
  const handleBuyNow = async () => {
    try {
      await buyNow(product, 1);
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
        <div className="grid md:grid-cols-[calc(0.5in+66px)_minmax(320px,491px)_minmax(0,1fr)] gap-x-0 gap-y-4 mb-16 md:px-0 md:items-start">
          {/* Desktop: thumbnails column — 0.5in from left, then tight gap to main image */}
          <div className="hidden md:flex md:flex-col gap-1 shrink-0 md:ml-[0.5in]">
            {images.length > 0 && images.map((image, index) => (
              <button
                key={index}
                type="button"
                onClick={() => setSelectedImage(index)}
                className={`w-[66px] aspect-[33/42] shrink-0 rounded-md overflow-hidden flex items-center justify-center bg-background ${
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

          {/* Main image — clickable to open gallery lightbox */}
          <div className="min-w-0 relative z-10 flex flex-col items-center">
            <div className="relative w-full md:w-auto md:inline-block md:max-w-[491px] md:max-h-[calc(100vh-8rem)]">
              <button
                type="button"
                onClick={() => images.length > 0 && setGalleryOpen(true)}
                className="relative block w-full md:w-auto md:rounded-lg overflow-hidden cursor-zoom-in focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
              >
                <img
                  src={mainImageUrl}
                  alt={product.name}
                  className="block w-full aspect-square md:aspect-auto md:w-auto md:h-auto md:max-w-full md:max-h-[calc(100vh-8rem)] object-cover object-top md:object-contain align-top"
                  onError={() => setSelectedImage(0)}
                />
                {product.discount && (
                  <Badge className="hidden md:inline-flex absolute top-2 left-2 z-20 bg-primary text-primary-foreground shadow-md pointer-events-none">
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
              <div className="absolute top-3 right-3 md:top-2 md:right-2 z-20 flex flex-col gap-2">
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
                  className="h-9 w-9 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-md flex items-center justify-center hover:bg-white transition-colors"
                >
                  <Share2 className="h-4 w-4 text-foreground" />
                </button>
              </div>
              <div className="absolute bottom-6 left-3 md:bottom-3 md:left-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 px-2.5 py-1 shadow-md text-xs font-semibold text-foreground pointer-events-none">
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
            )}
          </div>

          {/* Product Info — elevated sheet on mobile */}
          <div className="space-y-4 md:space-y-5 min-w-0 overflow-hidden -mt-4 relative z-20 rounded-t-3xl bg-background pt-5 px-4 md:mt-0 md:rounded-none md:pt-0 md:px-0">
            <div>
              <h1 className="font-serif text-xl sm:text-2xl md:text-3xl font-bold uppercase tracking-wide">
                <span className="break-words-safe">{product.name}</span>
              </h1>
            </div>

            <div className="flex items-baseline gap-2.5 flex-wrap">
              <span className="text-2xl font-bold">
                ₹{price.toLocaleString()}
              </span>
              {product?.originalPrice != null && (
                <span className="text-base text-muted-foreground line-through">
                  ₹{Number(product.originalPrice).toLocaleString()}
                </span>
              )}
              {product?.discount ? (
                <span className="text-xs font-bold text-green-700 uppercase">
                  {product.discount}% OFF
                </span>
              ) : null}
              {(product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0)) > 0 && (
                <Badge variant="secondary" className="hidden md:inline-flex">Save ₹{((product?.saveAmount ?? (product?.originalPrice != null ? Number(product.originalPrice) - price : 0))).toLocaleString()}</Badge>
              )}
            </div>
            <p className="hidden md:block text-xs text-muted-foreground">Tax included. Shipping calculated at checkout.</p>

            <div className="hidden md:flex md:flex-col md:gap-2">
              <Button
                variant="outline"
                className="w-full md:w-[60%] h-11 rounded-xl bg-card border-border hover:bg-primary/10 hover:text-primary font-semibold"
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
                className="w-full md:w-[60%] h-11 rounded-xl bg-secondary text-secondary-foreground hover:bg-secondary/90 font-semibold"
                disabled={stock < 1}
                onClick={handleBuyNow}
              >
                Buy now
              </Button>
            </div>

            {/* Trust & Delivery Strip */}
            <div className="grid grid-cols-3 gap-2 rounded-2xl border bg-card p-3 shadow-sm text-center md:w-[60%]">
              <div className="flex flex-col items-center gap-1">
                <Check className={`h-4 w-4 ${stock > 0 ? "text-green-700" : "text-destructive"}`} />
                <span className={`text-[11px] font-medium ${stock > 0 ? "text-foreground" : "text-destructive"}`}>
                  {stock > 0 ? `${stock} in Stock` : "Sold Out"}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1 border-x px-1">
                <Truck className="h-4 w-4 text-primary" />
                <span className="text-[11px] font-medium text-foreground">5–6 Day Delivery</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span className="text-[11px] font-medium text-foreground">Pure Handloom</span>
              </div>
            </div>

            {Array.isArray(product.colorLinks) && product.colorLinks.length > 0 && (
              <div>
                <h3 className="font-semibold mb-2 text-sm">Color</h3>
                <div className="flex gap-2">
                  {product.colorLinks.map((c) => (
                    <a key={c.image + c.url} href={c.url} className="w-10 h-10 rounded-md overflow-hidden border bg-card flex items-center justify-center">
                      <img src={c.image || "/placeholder.svg"} alt="color" className="w-full h-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="rounded-2xl border bg-card px-4 shadow-sm">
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

        {/* Related Products */}
        <div className="relative px-4 md:px-0">
          <h2 className="font-serif text-3xl font-bold mb-6">You May Also Like</h2>
          <div className="flex items-stretch gap-3 overflow-x-auto overflow-y-hidden scroll-smooth scrollbar-hide snap-x snap-mandatory pb-2 -mx-4 md:mx-0 px-4 md:px-0" ref={relatedScrollRef}>
            {relatedProducts.map((product) => (
              <div key={product.id} className="flex-shrink-0 w-[calc(50%-0.375rem)] sm:w-[calc(25%-0.56rem)] md:w-[calc(20%-0.6rem)] lg:w-[calc(12.5%-0.66rem)] xl:w-[calc(12.5%-0.66rem)] snap-center">
                <ProductCard product={product} compact />
              </div>
            ))}
          </div>
          {relatedProducts.length > 2 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 z-10 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-background/90 shadow-md border flex"
                onClick={() => relatedScrollRef.current?.scrollBy({ left: -relatedScrollRef.current.clientWidth, behavior: "smooth" })}
              >
                <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1 z-10 h-9 w-9 sm:h-10 sm:w-10 rounded-full bg-background/90 shadow-md border flex"
                onClick={() => relatedScrollRef.current?.scrollBy({ left: relatedScrollRef.current.clientWidth, behavior: "smooth" })}
              >
                <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
              </Button>
            </>
          )}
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

          return (
            <section className="mt-10 md:mt-14 px-4 md:px-0">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="font-serif text-2xl md:text-3xl font-bold">
                    Customer Reviews
                  </h2>
                  <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                    {avgRating ? (
                      <>
                        <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                          <Star className="h-4 w-4 fill-secondary text-secondary" />
                          {avgRating}
                        </span>
                        <span>•</span>
                        <span>
                          {allReviews.length} {allReviews.length === 1 ? "review" : "reviews"}
                        </span>
                      </>
                    ) : (
                      <span>Be the first to review this saree</span>
                    )}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl border-primary/30 text-primary hover:bg-primary/10"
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

              {allReviews.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {allReviews.map((review) => (
                    <div
                      key={review.id}
                      className="rounded-2xl border bg-card p-4 shadow-sm space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm truncate">
                          {review.author || "Customer"}
                        </span>
                        <span className="text-[11px] text-muted-foreground shrink-0">
                          {review.date}
                        </span>
                      </div>
                      <div className="flex items-center gap-0.5">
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
                      {review.comment && (
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {review.comment}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground">
                  No customer reviews yet.
                </div>
              )}
            </section>
          );
        })()}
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
