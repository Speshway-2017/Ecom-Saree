import { Link, useNavigate } from "react-router-dom";
import { Heart } from "lucide-react";
import { Product } from "@/types/product";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { addToCart, buyNow, getCart } from "@/lib/cart";
import { toast } from "@/components/ui/sonner";
import { useState, useEffect } from "react";

interface ProductCardProps {
  product: Product;
  compact?: boolean;
  /** URL to return to when navigating back from product detail (e.g. /products?page=15) */
  returnTo?: string;
}

const ProductCard = ({ product, compact, returnTo }: ProductCardProps) => {
  const navigate = useNavigate();
  const [wish, setWish] = useState(false);
  const [inCart, setInCart] = useState(false);
  const [buying, setBuying] = useState(false);

  const syncCartState = () => {
    if (product && product.id) {
      const items = getCart();
      setInCart(items.some((it) => String(it.product.id) === String(product.id)));
    } else {
      setInCart(false);
    }
  };
  
  const updateWishState = () => {
    if (product && product.id) {
      setWish(isWishlisted(String(product.id)));
    } else {
      setWish(false);
    }
  };
  
  useEffect(() => {
    updateWishState();
    syncCartState();
  }, [product?.id]);
  
  useEffect(() => {
    const handler = () => {
      updateWishState();
    };
    const cartHandler = () => {
      syncCartState();
    };
    window.addEventListener("wishlist:update", handler as EventListener);
    window.addEventListener("cart:update", cartHandler as EventListener);
    return () => {
      window.removeEventListener("wishlist:update", handler as EventListener);
      window.removeEventListener("cart:update", cartHandler as EventListener);
    };
  }, [product?.id]);
  
  // Ensure product ID is valid and properly encoded
  if (!product || !product.id) return null;
  
  const productId = String(product.id);
  
  const handleWishlistToggle = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product);
    // Update state immediately - the write() function already updated localStorage
    updateWishState();
  };
  
  const handleProductClick = () => {
    if (returnTo) {
      try {
        sessionStorage.setItem("productsReturnUrl", returnTo);
      } catch {}
    }
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addToCart(product, 1);
    setInCart(true);
    toast.success("Added to cart");
  };

  const handleBuyNow = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (buying) return;
    setBuying(true);
    try {
      await buyNow(product, 1);
      navigate("/checkout");
    } catch {
      toast.error("Failed to proceed. Please try again.");
    } finally {
      setBuying(false);
    }
  };

  return (
    <div className="group relative flex flex-col h-full rounded-2xl bg-card border border-border/60 overflow-hidden shadow-[0_2px_12px_-4px_rgba(62,20,27,0.06)] hover:border-secondary/60 hover:shadow-[0_12px_28px_-8px_rgba(62,20,27,0.14)] transition-all duration-300">
      <Link
        to={`/product/${encodeURIComponent(productId)}`}
        state={returnTo ? { from: returnTo } : undefined}
        onClick={handleProductClick}
        className="block relative overflow-hidden bg-muted/20"
      >
        <div className={`relative overflow-hidden ${compact ? "aspect-[3/4]" : "aspect-[4/5]"}`}>
          <img
            src={(product.images?.[0] && !String(product.images?.[0]).startsWith("blob:")) ? product.images![0] : "/placeholder.svg"}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/25 via-black/5 to-transparent" />
          {product.discount && (
            <Badge className="absolute top-2.5 left-2.5 rounded-full text-[10px] font-semibold px-2.5 py-0.5 bg-primary/95 text-primary-foreground border-0 shadow-sm">
              {product.discount}% OFF
            </Badge>
          )}
          <button
            type="button"
            onClick={handleWishlistToggle}
            className="cursor-pointer absolute top-2.5 right-2.5 h-8 w-8 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-sm flex items-center justify-center hover:bg-white hover:scale-105 transition-all"
            aria-label="Add to wishlist"
          >
            <Heart className={`h-4 w-4 ${wish ? "text-red-500 fill-red-500" : "text-foreground"}`} />
          </button>
        </div>
      </Link>

      <div className="flex flex-col flex-1 justify-between gap-3 p-3.5 min-w-0">
        <div className="space-y-1 min-w-0">
          <Link to={`/product/${encodeURIComponent(productId)}`} className="block min-w-0">
            <h3
              className={`font-serif ${compact ? "text-sm sm:text-[15px]" : "text-base"} font-semibold leading-snug capitalize hover:text-primary transition-colors break-words-safe line-clamp-1 min-w-0`}
              title={product.name}
            >
              {product.name}
            </h3>
          </Link>
          <div className="flex items-baseline gap-2 pt-0.5">
            <span className="text-base font-bold text-foreground">
              ₹{(Number(product.price) ?? 0).toLocaleString()}
            </span>
            {product.originalPrice && (
              <span className="text-xs text-muted-foreground line-through">
                ₹{product.originalPrice.toLocaleString()}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddToCart}
            className={`h-9 px-1.5 gap-1 rounded-xl text-[10px] sm:text-[11px] font-semibold whitespace-nowrap transition-colors ${
              inCart
                ? "bg-primary/10 text-primary border-primary/50"
                : "border-primary/25 bg-background/80 text-primary hover:bg-primary/5 hover:border-primary/50"
            }`}
          >
            {inCart ? <span>Added</span> : <span>Add to Cart</span>}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={buying}
            onClick={handleBuyNow}
            className="h-9 px-1.5 rounded-xl text-[10px] sm:text-[11px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm whitespace-nowrap"
          >
            <span>{buying ? "..." : "Buy Now"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
