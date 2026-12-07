import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  Trash2,
  ShoppingBag,
  Tag,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useEffect, useState } from "react";
import type { CartItem } from "@/types/product";
import { getCart, updateQuantity, removeFromCart } from "@/lib/cart";
import { toast } from "@/components/ui/sonner";

const Cart = () => {
  const navigate = useNavigate();
  const [cartItems, setCartItems] = useState<CartItem[]>(getCart());
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);

  useEffect(() => {
    setCartItems(getCart());
  }, []);

  useEffect(() => {
    const handler = () => {
      setCartItems(getCart());
    };
    window.addEventListener("cart:update", handler as EventListener);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("cart:update", handler as EventListener);
      window.removeEventListener("storage", handler);
    };
  }, []);

  const totalUnits = cartItems.reduce((sum, it) => sum + it.quantity, 0);
  const subtotal = cartItems.reduce(
    (sum, it) => sum + it.product.price * it.quantity,
    0
  );
  const discountRate =
    appliedCoupon === "SAVITRI10"
      ? 0.1
      : appliedCoupon === "SAVITRI20"
        ? 0.2
        : 0;
  const discount = Math.round(subtotal * discountRate);
  const shipping = 0;
  const total = Math.max(0, subtotal - discount + shipping);

  const handleApplyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) {
      toast.error("Please enter a promo code");
      return;
    }
    if (code === "SAVITRI10" || code === "SAVITRI20") {
      setAppliedCoupon(code);
      toast.success(`Promo code ${code} applied!`);
    } else {
      toast.error('Invalid promo code. Try "SAVITRI10" or "SAVITRI20".');
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="px-4 md:px-8 py-8 sm:py-10 md:min-h-[calc(100vh-4rem)] md:flex md:flex-col">
        <div className="w-full max-w-md md:max-w-none mx-auto md:flex-1 md:flex md:flex-col">
          <div className="flex items-center gap-3 mb-6">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Back"
              className="p-1.5 -ml-1.5 rounded-lg text-foreground hover:bg-primary/10 transition-colors"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-serif text-xl md:text-2xl font-bold tracking-wide uppercase">
                Shopping Cart
              </h1>
              <p className="text-xs text-muted-foreground">0 products in cart</p>
            </div>
          </div>

          <div className="rounded-2xl border bg-card p-8 md:p-14 text-center shadow-sm space-y-4 md:flex-1 md:flex md:flex-col md:items-center md:justify-center">
            <div className="h-16 w-16 mx-auto rounded-full bg-primary/10 text-primary flex items-center justify-center">
              <ShoppingBag className="h-8 w-8" />
            </div>
            <h2 className="font-serif text-2xl font-bold">Your Cart is Empty</h2>
            <p className="text-sm text-muted-foreground">
              Explore our handloom and festive sarees to add your favourites.
            </p>
            <Link to="/products" className="inline-block pt-2">
              <Button size="lg" className="rounded-xl">
                Browse Sarees
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 sm:px-4 md:px-8 py-4 sm:py-8 md:min-h-[calc(100vh-4rem)] min-w-0 overflow-x-hidden">
      <div className="w-full">
        {/* Header matching reference */}
        <div className="flex items-center gap-3 mb-4 sm:mb-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-1.5 -ml-1.5 rounded-lg text-foreground hover:bg-primary/10 transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div>
            <h1 className="font-serif text-lg sm:text-2xl font-bold tracking-wide uppercase leading-tight">
              Shopping Cart
            </h1>
            <p className="text-xs text-muted-foreground">
              {totalUnits} {totalUnits === 1 ? "product" : "products"} in cart
            </p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-5 lg:gap-8 min-w-0 items-start">
          {/* Left Column: Items + Promo Code */}
          <div className="lg:col-span-2 space-y-3.5 min-w-0">
            {cartItems.map(({ product, quantity }) => (
              <div
                key={product.id}
                className="rounded-2xl border bg-card p-3 sm:p-4 shadow-sm min-w-0"
              >
                <div className="flex gap-3 min-w-0">
                  <Link
                    to={`/product/${encodeURIComponent(product.id)}`}
                    className="w-16 h-20 sm:w-20 sm:h-24 shrink-0 overflow-hidden rounded-xl bg-muted/20"
                  >
                    <img
                      src={product.images?.[0] ?? "/placeholder.svg"}
                      alt={product.name}
                      className="w-full h-full object-cover object-top"
                    />
                  </Link>

                  <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to={`/product/${encodeURIComponent(product.id)}`}
                          className="font-serif font-semibold text-sm sm:text-base line-clamp-1 hover:text-primary transition-colors"
                          title={product.name}
                        >
                          {product.name}
                        </Link>
                        {product.category && (
                          <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {product.category}
                            {product.stock !== undefined
                              ? ` • ${product.stock} in stock`
                              : ""}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        aria-label="Remove item"
                        className="p-1 rounded-md text-destructive/80 hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          await removeFromCart(product.id);
                          setCartItems(getCart());
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm sm:text-base font-bold text-foreground">
                        ₹{(product.price * quantity).toLocaleString()}
                      </span>

                      <div className="inline-flex items-center border rounded-lg bg-background h-8">
                        <button
                          type="button"
                          className="h-full px-2.5 text-muted-foreground hover:text-primary transition-colors"
                          aria-label="Decrease quantity"
                          onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (quantity === 1) {
                              await removeFromCart(product.id);
                              setCartItems(getCart());
                            } else {
                              const newQty = quantity - 1;
                              const result = await updateQuantity(
                                product.id,
                                newQty
                              );
                              if (!result.success && result.message) {
                                toast.error(result.message);
                              } else {
                                setCartItems(getCart());
                              }
                            }
                          }}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="px-2.5 text-xs sm:text-sm font-semibold min-w-[1.75rem] text-center">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          className="h-full px-2.5 text-muted-foreground hover:text-primary disabled:opacity-40 transition-colors"
                          aria-label="Increase quantity"
                          onClick={async (e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const newQty = quantity + 1;
                            if (newQty > (product.stock || 0)) {
                              toast.error(
                                `Only ${product.stock} items available in stock. Cannot exceed available quantity.`
                              );
                              return;
                            }
                            const result = await updateQuantity(
                              product.id,
                              newQty
                            );
                            if (!result.success && result.message) {
                              toast.error(result.message);
                            } else {
                              setCartItems(getCart());
                            }
                          }}
                          disabled={quantity >= (product.stock || 0)}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {/* Promo / Coupon Code Card */}
            <div className="rounded-2xl border bg-card p-3.5 sm:p-4 shadow-sm space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                  <Tag className="h-4 w-4 text-primary" />
                  <span>Promo / Coupon Code</span>
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Try &ldquo;SAVITRI10&rdquo; or &ldquo;SAVITRI20&rdquo;
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Enter code (e.g. SAVITRI10)"
                  className="h-10 bg-muted/40 border-border text-sm"
                />
                <Button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="h-10 px-5 rounded-xl bg-secondary text-secondary-foreground hover:bg-secondary/90 font-semibold shrink-0"
                >
                  Apply
                </Button>
              </div>
            </div>
          </div>

          {/* Right / Bottom: Totals & Checkout CTA */}
          <div>
            <div className="rounded-2xl border bg-card p-4 sm:p-6 shadow-sm lg:sticky lg:top-24 space-y-4">
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal:</span>
                  <span className="font-semibold">
                    ₹{subtotal.toLocaleString()}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-green-700">
                    <span>Discount ({appliedCoupon}):</span>
                    <span className="font-semibold">
                      -₹{discount.toLocaleString()}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Shipping:</span>
                  <span className="font-semibold text-green-700">FREE</span>
                </div>
              </div>

              <Separator />

              <div className="flex items-baseline justify-between">
                <div>
                  <p className="font-serif text-base sm:text-lg font-bold uppercase tracking-wide">
                    Grand Total
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Inclusive of all taxes
                  </p>
                </div>
                <span className="font-serif text-xl sm:text-2xl font-bold text-primary">
                  ₹{total.toLocaleString()}
                </span>
              </div>

              <Link to="/checkout" className="block">
                <Button
                  size="lg"
                  className="w-full h-11 rounded-xl uppercase tracking-wider text-xs sm:text-sm font-semibold"
                >
                  Proceed to Checkout
                  <ChevronRight className="h-4 w-4 ml-1.5" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
