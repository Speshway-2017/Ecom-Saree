import { Link, useNavigate } from "react-router-dom";
import { Heart, ShoppingCart, Check } from "lucide-react";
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

  const stock = Number(product.stock ?? 0);

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (stock < 1) return;
    addToCart(product, 1);
    setInCart(true);
    toast.success("Added to cart");
  };

  const handleBuyNow = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (stock < 1 || buying) return;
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
    <div className="group relative flex flex-col h-full rounded-xl bg-card border border-border/80 p-2 sm:p-3 shadow-sm hover:border-secondary/60 hover:shadow-md transition-all">
      <Link
        to={`/product/${encodeURIComponent(productId)}`}
        state={returnTo ? { from: returnTo } : undefined}
        onClick={handleProductClick}
        className="block"
      >
        <div className={`relative overflow-hidden rounded-lg bg-muted/20 md:bg-card ${compact ? "aspect-[3/4]" : "aspect-square"} mb-2.5 md:mb-3`}>
          <img
            src={(product.images?.[0] && !String(product.images?.[0]).startsWith("blob:")) ? product.images![0] : "/placeholder.svg"}
            alt={product.name}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
          />
          {product.discount && (
            <Badge className="absolute top-2 left-2 md:top-3 md:left-3 rounded-full md:rounded-md text-[10px] font-semibold px-2 py-0.5 md:text-xs md:px-2.5 bg-primary/95 md:bg-primary text-primary-foreground border-0 shadow-sm md:shadow-none">
              {product.discount}% OFF
            </Badge>
          )}
          <div className="absolute top-2 right-2 md:top-3 md:right-3 flex flex-col gap-2">
            <button
              onClick={handleWishlistToggle}
              className="cursor-pointer h-7 w-7 sm:h-8 sm:w-8 md:h-auto md:w-auto md:p-1 rounded-full md:rounded-none bg-white/90 md:bg-transparent backdrop-blur-sm md:backdrop-blur-none border border-black/10 md:border-0 shadow-sm md:shadow-none flex items-center justify-center hover:bg-white md:hover:bg-transparent md:hover:opacity-80 transition-all"
              aria-label="Add to wishlist"
            >
              <Heart className={`h-3.5 w-3.5 sm:h-4 sm:w-4 md:h-5 md:w-5 ${wish ? "text-red-500 fill-red-500" : "text-foreground md:text-white md:drop-shadow-lg"}`} />
            </button>
          </div>
        </div>
      </Link>

      <div className="flex flex-col flex-1 justify-between gap-1.5 px-0.5 md:block md:space-y-2 md:px-0 min-w-0">
        <Link to={`/product/${encodeURIComponent(productId)}`} className="block min-w-0">
          {product.category && (
            <p className="md:hidden text-[10px] uppercase tracking-wider text-muted-foreground truncate mb-0.5">
              {product.category}
            </p>
          )}
          <h3
            className={`font-serif ${compact ? "text-sm sm:text-base" : "text-base sm:text-lg md:text-lg"} font-semibold leading-snug capitalize md:normal-case hover:text-primary transition-colors break-words-safe line-clamp-2 min-w-0`}
            title={product.name}
          >
            {product.name}
          </h3>
        </Link>
        
        <div className="flex items-center gap-2 pt-0.5 md:pt-0">
          <span className={`${compact ? "text-sm sm:text-base" : "text-base sm:text-lg md:text-lg"} font-bold md:font-semibold text-primary md:text-foreground`}>₹{(Number(product.price) ?? 0).toLocaleString()}</span>
          {product.originalPrice && (
            <span className="text-xs sm:text-sm text-muted-foreground line-through">
              ₹{product.originalPrice.toLocaleString()}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={stock < 1}
            onClick={handleAddToCart}
            className="h-8 px-2 rounded-lg text-[11px] font-semibold border-border/80 hover:bg-primary/10 hover:text-primary"
          >
            {inCart ? (
              <>
                <Check className="h-3 w-3 mr-1 shrink-0" />
                <span className="truncate">Added</span>
              </>
            ) : (
              <>
                <ShoppingCart className="h-3 w-3 mr-1 shrink-0" />
                <span className="truncate">{stock < 1 ? "Sold Out" : "Add to Cart"}</span>
              </>
            )}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={stock < 1 || buying}
            onClick={handleBuyNow}
            className="h-8 px-2 rounded-lg text-[11px] font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/90"
          >
            <span className="truncate">{buying ? "..." : "Buy Now"}</span>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
