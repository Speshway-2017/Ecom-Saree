import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  User,
  Package,
  Heart,
  LogOut,
  Mail,
  ShoppingBag,
  Truck,
  ChevronRight,
  Trash2,
  HeadphonesIcon,
  ArrowLeft,
  Search,
  ListFilter,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authFetch, clearAuth, getRole, getToken, getEmail } from "@/lib/auth";
import { isValidEmailFormat } from "@/lib/validation";
import type { Product } from "@/types/product";
import {
  getWishlist,
  removeFromWishlist,
  syncWishlistFromServer,
  clearWishlist,
} from "@/lib/wishlist";
import { addToCart, clearCart } from "@/lib/cart";

const Account = () => {
  type Profile = { email: string; name?: string; role?: string } | null;
  const [profile, setProfile] = useState<Profile>(null);
  const [ordersCount, setOrdersCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(() => getWishlist().length);
  const role = getRole();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get("tab");
  const activeTab =
    tabFromUrl === "wishlist" ||
    tabFromUrl === "orders" ||
    tabFromUrl === "personal-info"
      ? tabFromUrl
      : "profile";

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setProfile({
            email: data.email || null,
            name: data.name || null,
            role: data.role || null,
          } as Profile);
        }
      } catch {
        const email = getEmail();
        if (email) {
          setProfile({
            email,
            name: null,
            role: role || null,
          } as Profile);
        }
      }
    })();

    (async () => {
      try {
        const res = await authFetch("/api/orders");
        if (res.ok) {
          const list = await res.json();
          if (Array.isArray(list)) setOrdersCount(list.length);
        }
      } catch {
        // ignore
      }
    })();

    if (getToken()) {
      syncWishlistFromServer()
        .then(() => setWishlistCount(getWishlist().length))
        .catch(() => setWishlistCount(getWishlist().length));
    }

    const onWishlistUpdate = () => setWishlistCount(getWishlist().length);
    window.addEventListener("wishlist:update", onWishlistUpdate);
    return () => window.removeEventListener("wishlist:update", onWishlistUpdate);
  }, [role]);

  useEffect(() => {
    if (!getToken()) navigate("/login");
  }, [navigate]);

  const handleLogout = () => {
    clearAuth();
    clearCart();
    clearWishlist();
    navigate("/login");
  };

  if (role === "admin") {
    return (
      <div className="container px-4 py-16 text-center">
        <h1 className="font-serif text-3xl md:text-4xl font-bold mb-4">
          Admin Account
        </h1>
        <p className="text-muted-foreground mb-6">
          Admins manage products from the Admin Panel.
        </p>
        <div className="flex items-center justify-center gap-4">
          <Link to="/admin" className="inline-block">
            <Button>Go to Admin Panel</Button>
          </Link>
          <Button variant="outline" onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </div>
    );
  }

  const rawEmail = profile?.email || getEmail();
  const validEmail =
    rawEmail && isValidEmailFormat(rawEmail) ? rawEmail : null;
  const displayName = profile?.name?.trim() || "Valued Customer";
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="container px-3 sm:px-4 py-4 sm:py-8 pb-8">
      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
        {/* Luxury Branded Profile Header (shown on Profile screen only) */}
        {activeTab === "profile" && (
        <div className="rounded-2xl bg-primary text-primary-foreground p-5 sm:p-6 shadow-md overflow-hidden relative">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-full bg-white/15 border-2 border-secondary/80 text-white flex items-center justify-center font-serif text-xl sm:text-2xl font-bold">
              {initials || <User className="h-7 w-7" />}
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-block text-[10px] uppercase tracking-widest font-semibold text-secondary">
                Savitri Member
              </span>
              <h1 className="font-serif text-xl sm:text-2xl font-bold truncate capitalize mt-0.5">
                {displayName}
              </h1>
              {validEmail && (
                <p className="text-xs sm:text-sm text-primary-foreground/80 truncate">
                  {validEmail}
                </p>
              )}
            </div>
          </div>

          {/* Quick Stats Strip */}
          <div className="grid grid-cols-2 gap-2.5 mt-5 pt-4 border-t border-white/15">
            <button
              type="button"
              onClick={() => setSearchParams({ tab: "orders" })}
              className="rounded-xl bg-white/10 hover:bg-white/15 transition-colors px-3 py-2.5 text-left"
            >
              <p className="text-lg sm:text-xl font-bold leading-none">
                {ordersCount}
              </p>
              <p className="text-[11px] text-primary-foreground/80 mt-1">
                Total Orders
              </p>
            </button>
            <button
              type="button"
              onClick={() => setSearchParams({ tab: "wishlist" })}
              className="rounded-xl bg-white/10 hover:bg-white/15 transition-colors px-3 py-2.5 text-left"
            >
              <p className="text-lg sm:text-xl font-bold leading-none">
                {wishlistCount}
              </p>
              <p className="text-[11px] text-primary-foreground/80 mt-1">
                Saved Wishlist
              </p>
            </button>
          </div>
        </div>
        )}

        {activeTab === "profile" && (
          <div className="space-y-4">
            {/* Clean Grouped Menu List */}
            <div className="bg-card rounded-2xl border divide-y shadow-sm overflow-hidden">
              <button
                type="button"
                onClick={() => setSearchParams({ tab: "personal-info" })}
                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">
                      Personal Information
                    </p>
                    <p className="text-xs text-muted-foreground">
                      View your name &amp; email details
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>

              <button
                type="button"
                onClick={() => setSearchParams({ tab: "orders" })}
                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Package className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">My Orders</p>
                    <p className="text-xs text-muted-foreground">
                      Check order status & history
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>

              <Link
                to="/track-order"
                className="flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Truck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Track Order</p>
                    <p className="text-xs text-muted-foreground">
                      Live shipment updates
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>

              <Link
                to="/products"
                className="flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <ShoppingBag className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Browse Sarees</p>
                    <p className="text-xs text-muted-foreground">
                      Explore new arrivals & silk collection
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>

              <Link
                to="/pages/contact-us"
                className="flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <HeadphonesIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Customer Support</p>
                    <p className="text-xs text-muted-foreground">
                      Get help with orders & returns
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </div>

            <Button
              variant="outline"
              className="w-full h-11 rounded-xl border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
              onClick={handleLogout}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Log Out
            </Button>
          </div>
        )}

        {activeTab === "personal-info" && (
          <div className="space-y-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSearchParams({})}
              className="-ml-2 text-muted-foreground hover:text-foreground hover:bg-primary/10"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Back
            </Button>
            <div className="bg-card rounded-2xl border p-4 sm:p-6 shadow-sm">
              <h2 className="font-serif text-lg sm:text-xl font-bold mb-4">
                Personal Information
              </h2>
              <div className="divide-y">
                <div className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-2.5 text-sm text-muted-foreground shrink-0">
                    <User className="h-4 w-4 text-primary" />
                    <span>Full Name</span>
                  </div>
                  <span className="text-sm font-medium text-right capitalize truncate">
                    {profile?.name?.trim() || "- not added -"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 py-3">
                  <div className="flex items-center gap-2.5 text-sm text-muted-foreground shrink-0">
                    <Mail className="h-4 w-4 text-primary" />
                    <span>Email ID</span>
                  </div>
                  <span className="text-sm font-medium text-right break-all">
                    {validEmail || "- not added -"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === "orders" && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/")}
                aria-label="Back"
                className="p-1.5 -ml-1.5 rounded-lg text-foreground hover:bg-primary/10 transition-colors"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div>
                <h1 className="font-serif text-lg sm:text-2xl font-bold tracking-wide uppercase leading-tight">
                  Order History
                </h1>
                <p className="text-xs text-muted-foreground">
                  {ordersCount} {ordersCount === 1 ? "order" : "orders"} placed
                </p>
              </div>
            </div>
            <OrdersContent />
          </div>
        )}

        {activeTab === "wishlist" && (
          <div className="space-y-3">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSearchParams({})}
              className="-ml-2 text-muted-foreground hover:text-foreground hover:bg-primary/10"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Back
            </Button>
            <WishlistContent />
          </div>
        )}
      </div>
    </div>
  );
};

const WishlistContent = () => {
  const [items, setItems] = useState<Product[]>([]);

  const updateItems = () => {
    setItems(getWishlist());
  };

  useEffect(() => {
    const token = getToken();
    if (token) {
      syncWishlistFromServer()
        .then(() => updateItems())
        .catch(() => updateItems());
    } else {
      updateItems();
    }
  }, []);

  useEffect(() => {
    const handler = () => updateItems();
    window.addEventListener("wishlist:update", handler as EventListener);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("wishlist:update", handler as EventListener);
      window.removeEventListener("storage", handler);
    };
  }, []);

  if (!items.length) {
    return (
      <div className="bg-card rounded-2xl border p-6 shadow-sm text-center py-12">
        <Heart className="h-14 w-14 mx-auto text-muted-foreground/60 mb-3" />
        <h2 className="font-serif text-xl font-bold mb-1">
          Your wishlist is empty
        </h2>
        <p className="text-sm text-muted-foreground mb-5">
          Save your favourite sarees to find them easily later.
        </p>
        <Link to="/products">
          <Button className="rounded-xl">Browse Sarees</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-2xl border p-4 sm:p-6 shadow-sm">
      <h2 className="font-serif text-lg sm:text-xl font-bold mb-4">
        My Wishlist ({items.length})
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
        {items.map((p) => {
          const priceStr = `₹${Number(p.price).toLocaleString()}`;
          return (
            <div
              key={p.id}
              className="border rounded-xl p-3 sm:p-4 flex gap-3.5 min-w-0 bg-background/40"
            >
              <Link
                to={`/product/${p.id}`}
                className="w-20 h-24 shrink-0 overflow-hidden rounded-lg"
              >
                <img
                  src={p.images?.[0] ?? "/placeholder.svg"}
                  alt={p.name}
                  className="w-full h-full object-cover object-top"
                />
              </Link>
              <div className="min-w-0 flex-1 flex flex-col justify-between gap-2">
                <div>
                  <Link
                    to={`/product/${p.id}`}
                    className="font-semibold text-sm line-clamp-1 hover:text-primary"
                    title={p.name}
                  >
                    {p.name}
                  </Link>
                  <p className="text-sm font-bold text-primary mt-0.5">
                    {priceStr}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    className="flex-1 sm:flex-initial rounded-lg h-8 text-xs"
                    onClick={() => addToCart(p, 1)}
                  >
                    Add to Cart
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0 rounded-lg text-destructive hover:bg-destructive hover:text-destructive-foreground"
                    aria-label="Remove from wishlist"
                    onClick={() => {
                      if (p.id) {
                        removeFromWishlist(String(p.id));
                        updateItems();
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Account;

const itemStages = [
  "placed",
  "dispatched",
  "in_transit",
  "out_for_delivery",
  "delivered",
] as const;

function itemStatusFromProgress(progress?: Record<string, number>): string {
  if (!progress) return "placed";
  for (let i = itemStages.length - 1; i >= 0; i--) {
    if (progress[itemStages[i]]) return itemStages[i];
  }
  return "placed";
}

type OrderItem = {
  productId?: string;
  trackingId?: string;
  image?: string;
  name: string;
  quantity: number;
  progress?: Record<string, number>;
};
type OrderT = {
  id: string;
  createdAt?: number;
  items?: OrderItem[];
  status?: string;
};

const OrdersContent = () => {
  const [orders, setOrders] = useState<OrderT[]>([]);
  const [orderSearch, setOrderSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await authFetch("/api/orders");
        if (res.ok) setOrders(await res.json());
      } catch (e) {
        void e;
      }
    })();
  }, []);

  if (!orders.length) {
    return (
      <div className="bg-card rounded-2xl border p-6 shadow-sm text-center py-12">
        <Package className="h-14 w-14 mx-auto text-muted-foreground/60 mb-3" />
        <h2 className="font-serif text-xl font-bold mb-1">No orders yet</h2>
        <p className="text-sm text-muted-foreground mb-5">
          Once you place an order, you can track it right here.
        </p>
        <Button className="rounded-xl" asChild>
          <Link to="/products">Start Shopping</Link>
        </Button>
      </div>
    );
  }

  const statusHeadline = (status: string, createdAt?: number) => {
    const baseDate = new Date(createdAt || Date.now());
    const expectedDate = new Date(baseDate.getTime() + 6 * 24 * 60 * 60 * 1000);
    const formatted = expectedDate
      .toLocaleDateString("en-US", { month: "short", day: "2-digit" })
      .toUpperCase();
    if (status === "delivered") return `DELIVERED ON ${formatted}`;
    return `DELIVERY EXPECTED BY ${formatted}`;
  };

  const statusSubtitle = (status: string) => {
    switch (status) {
      case "dispatched":
        return "Warehouse Dispatch Active • Shipped";
      case "in_transit":
        return "In Transit • On the way to you";
      case "out_for_delivery":
        return "Out for Delivery • Arriving today";
      case "delivered":
        return "Delivered • Thank you for shopping";
      default:
        return "Order Confirmed • Packing Saree";
    }
  };

  const flattenedItems = orders.flatMap((o) =>
    (o.items || []).map((it, idx) => ({
      order: o,
      item: it,
      idx,
      status: itemStatusFromProgress(it.progress),
    }))
  );

  const query = orderSearch.trim().toLowerCase();
  const visibleItems = flattenedItems.filter(({ order, item, status }) => {
    const matchesStatus = statusFilter === "all" || status === statusFilter;
    const matchesSearch =
      !query ||
      item.name.toLowerCase().includes(query) ||
      order.id.toLowerCase().includes(query) ||
      (item.trackingId || "").toLowerCase().includes(query);
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-3.5">
      {/* Search + Filters Bar */}
      <div className="relative flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            value={orderSearch}
            onChange={(e) => setOrderSearch(e.target.value)}
            placeholder="Search your order here"
            className="pl-9 h-10 rounded-xl bg-card border-border text-sm"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => setFilterMenuOpen((prev) => !prev)}
          className={`h-10 px-3 rounded-xl shrink-0 text-xs font-medium gap-1.5 ${
            statusFilter !== "all" || filterMenuOpen
              ? "border-primary text-primary bg-primary/5"
              : "bg-card"
          }`}
        >
          <ListFilter className="h-4 w-4" />
          <span>Filters</span>
        </Button>

        {filterMenuOpen && (
          <div className="absolute right-0 top-12 z-30 w-48 rounded-xl border bg-card p-1.5 shadow-lg">
            {[
              { value: "all", label: "All Orders" },
              { value: "placed", label: "Placed" },
              { value: "dispatched", label: "Dispatched" },
              { value: "in_transit", label: "In Transit" },
              { value: "out_for_delivery", label: "Out for Delivery" },
              { value: "delivered", label: "Delivered" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setStatusFilter(opt.value);
                  setFilterMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  statusFilter === opt.value
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted/60 text-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Compact Order Rows */}
      {visibleItems.length === 0 ? (
        <div className="rounded-2xl border bg-card p-6 text-center text-sm text-muted-foreground">
          No matching orders found.
        </div>
      ) : (
        <div className="rounded-2xl border bg-card divide-y shadow-sm overflow-hidden">
          {visibleItems.map(({ order, item, idx, status }) => (
            <Link
              key={`${order.id}-${item.productId ?? idx}`}
              to={`/order/${order.id}`}
              className="flex items-center gap-3.5 p-3.5 hover:bg-muted/30 transition-colors"
            >
              <div className="w-14 h-16 shrink-0 overflow-hidden rounded-xl bg-muted/20 border flex items-center justify-center">
                {item.image ? (
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <Package className="h-6 w-6 text-muted-foreground" />
                )}
              </div>
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-bold uppercase tracking-wide text-foreground truncate">
                  {statusHeadline(status, order.createdAt)}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {statusSubtitle(status)}
                </p>
                <p className="text-xs font-medium text-foreground/80 truncate capitalize">
                  {item.name}
                  {item.quantity > 1 ? ` × ${item.quantity}` : ""}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};
