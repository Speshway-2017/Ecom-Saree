import { Link } from "react-router-dom";
import { Heart } from "lucide-react";
import { Product } from "@/types/product";
import { Badge } from "@/components/ui/badge";
import { toggleWishlist, isWishlisted } from "@/lib/wishlist";
import { useState, useEffect } from "react";

interface ProductCardProps {
  product: Product;
  compact?: boolean;
  /** URL to return to when navigating back from product detail (e.g. /products?page=15) */
  returnTo?: string;
}

const ProductCard = ({ product, compact, returnTo }: ProductCardProps) => {
  const [wish, setWish] = useState(false);
  
  const updateWishState = () => {
    if (product && product.id) {
      setWish(isWishlisted(String(product.id)));
    } else {
      setWish(false);
    }
  };
  
  useEffect(() => {
    updateWishState();
  }, [product?.id]);
  
  useEffect(() => {
    const handler = () => {
      updateWishState();
    };
    window.addEventListener("wishlist:update", handler as EventListener);
    return () => {
      window.removeEventListener("wishlist:update", handler as EventListener);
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

  return (
    <div className="group relative flex flex-col h-full rounded-xl bg-card border border-border/50 p-2 sm:p-2.5 shadow-sm">
      <Link
        to={`/product/${encodeURIComponent(productId)}`}
        state={returnTo ? { from: returnTo } : undefined}
        onClick={handleProductClick}
        className="block"
      >
        <div className={`relative overflow-hidden rounded-lg bg-muted/20 ${compact ? "aspect-[3/4]" : "aspect-square"} mb-2.5`}>
          <img
            src={(product.images?.[0] && !String(product.images?.[0]).startsWith("blob:")) ? product.images![0] : "/placeholder.svg"}
            alt={product.name}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
          />
          {product.discount && (
            <Badge className="absolute top-2 left-2 rounded-full text-[10px] font-semibold px-2 py-0.5 sm:text-xs sm:px-2.5 bg-primary/95 text-primary-foreground border-0 shadow-sm">
              {product.discount}% OFF
            </Badge>
          )}
          <div className="absolute top-2 right-2 flex flex-col gap-2">
            <button
              onClick={handleWishlistToggle}
              className="cursor-pointer h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white/90 backdrop-blur-sm border border-black/10 shadow-sm flex items-center justify-center hover:bg-white transition-colors"
              aria-label="Add to wishlist"
            >
              <Heart className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${wish ? "text-red-500 fill-red-500" : "text-foreground"}`} />
            </button>
          </div>
        </div>
      </Link>

      <div className="flex flex-col flex-1 justify-between gap-1.5 px-0.5 min-w-0">
        <Link to={`/product/${encodeURIComponent(productId)}`} className="block min-w-0">
          {product.category && (
            <p className="text-[10px] uppercase tracking-wider text-muted-foreground truncate mb-0.5">
              {product.category}
            </p>
          )}
          <h3
            className={`font-serif ${compact ? "text-sm sm:text-base" : "text-base sm:text-lg"} font-semibold leading-snug capitalize hover:text-primary transition-colors break-words-safe line-clamp-2 min-w-0`}
            title={product.name}
          >
            {product.name}
          </h3>
        </Link>
        
        <div className="flex items-center gap-2 pt-0.5">
          <span className={`${compact ? "text-sm sm:text-base" : "text-base sm:text-lg"} font-bold text-primary`}>₹{(Number(product.price) ?? 0).toLocaleString()}</span>
          {product.originalPrice && (
            <span className="text-xs sm:text-sm text-muted-foreground line-through">
              ₹{product.originalPrice.toLocaleString()}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
