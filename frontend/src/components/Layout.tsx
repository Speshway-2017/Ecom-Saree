import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShoppingCart, User, Search, Menu, LogOut, Home, ShoppingBag, Heart, Package, Bell, Mail, ShieldCheck, Instagram, Facebook, LayoutDashboard, Image as ImageIcon, FileText, Images, Settings as SettingsIcon, Headphones, Users, Boxes, BarChart3, FolderTree, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/SearchInput";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetClose,
} from "@/components/ui/sheet";
import { getRole, getToken, clearAuth, apiBase, authFetch } from "@/lib/auth";
import { sanitizeUrl } from "@/lib/utils";
import { toast } from "@/components/ui/sonner";
import { clearCart, getCount, syncCartFromServer } from "@/lib/cart";
import { clearWishlist, syncWishlistFromServer } from "@/lib/wishlist";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { getEmail } from "@/lib/auth";

interface LayoutProps {
  children: ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const [role, setRole] = useState<string | null>(null);
  const [cartCount, setCartCount] = useState(0);
  const [authed, setAuthed] = useState<boolean>(!!getToken());
  const [adminOrdersCount, setAdminOrdersCount] = useState<number>(0);
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const isUserNavActive = (path: string, category?: string) => {
    if (path !== "/products") return location.pathname === path;
    if (category) return location.pathname === "/products" && searchParams.get("category") === category;
    return location.pathname === "/products" && !searchParams.get("category");
  };
  const currentSection = searchParams.get("section");
  const isAdminNavActive = (path: string) => {
    if (path === "/admin") {
      return location.pathname === "/admin" && (!currentSection || currentSection === "overview" || currentSection === "add-product");
    }
    if (path.includes("?section=")) {
      const targetSection = path.split("?section=")[1];
      return location.pathname === "/admin" && currentSection === targetSection;
    }
    if (path === "/admin/support") {
      return location.pathname === "/admin/support" || location.pathname === "/admin/blogs";
    }
    if (path === "/admin/settings") {
      return location.pathname === "/admin/settings" || location.pathname === "/admin/gallery";
    }
    return location.pathname === path;
  };
  const adminNavItems = [
    { to: "/admin", label: "Dashboard Overview", icon: LayoutDashboard },
    { to: "/admin/products", label: "Manage Products", icon: Package },
    { to: "/admin?section=categories", label: "Categories Management", icon: FolderTree },
    { to: "/admin/orders", label: "Orders Management", icon: ShoppingBag, badge: adminOrdersCount },
    { to: "/admin?section=customers", label: "Customer Management", icon: Users },
    { to: "/admin?section=inventory", label: "Inventory Management", icon: Boxes },
    { to: "/admin/lander-assets", label: "Landing Page Assets", icon: ImageIcon },
    { to: "/admin/support", label: "Support & Blogs", icon: Headphones },
    { to: "/admin/settings", label: "Gallery & Settings", icon: SettingsIcon },
  ];
  const navigate = useNavigate();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [dismissedNotifs, setDismissedNotifs] = useState<string[]>([]);
  const [swipeOffsets, setSwipeOffsets] = useState<Record<string, number>>({});
  const [touchStartX, setTouchStartX] = useState<Record<string, number>>({});
  const [userName, setUserName] = useState<string | null>(null);
  useEffect(() => {
    if (!authed && role !== "admin") {
      setUserName(null);
      return;
    }
    (async () => {
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const name = data.name != null && String(data.name).trim() !== "" ? String(data.name).trim() : null;
          setUserName(name);
        }
      } catch {
        setUserName(null);
      }
    })();
  }, [authed, role]);
  useEffect(() => {
    setRole(getRole());
    setCartCount(getCount());
    setAuthed(!!getToken());
    const token = getToken();
    if (token) {
      Promise.all([syncCartFromServer(), syncWishlistFromServer()]).then(() => {
        setCartCount(getCount());
      }).catch(() => {});
    }
    (async () => {
      try {
        const r = getRole();
        if (r === "admin") {
          const res = await authFetch("/api/admin/orders");
          if (res.ok) {
            const list: Array<{ createdAt?: number }> = await res.json();
            const lastSeen = Number(localStorage.getItem("admin_last_seen_orders_ts") || 0);
            const unseen = Array.isArray(list) ? list.filter((o) => Number(o.createdAt || 0) > lastSeen).length : 0;
            const onOrdersPage = location.pathname.startsWith("/admin/orders");
            if (onOrdersPage) {
              localStorage.setItem("admin_last_seen_orders_ts", String(Date.now()));
              setAdminOrdersCount(0);
            } else {
              setAdminOrdersCount(unseen);
            }
          }
        } else {
          setAdminOrdersCount(0);
        }
      } catch { setAdminOrdersCount(0); }
    })();
    const interval = setInterval(async () => {
      try {
        const r = getRole();
        const token2 = getToken();
        if (r !== "admin") return;
        const res = await authFetch("/api/admin/orders");
        if (!res.ok) return;
        const list: Array<{ createdAt?: number }> = await res.json();
        const lastSeen = Number(localStorage.getItem("admin_last_seen_orders_ts") || 0);
        const unseen = Array.isArray(list) ? list.filter((o) => Number(o.createdAt || 0) > lastSeen).length : 0;
        const prev = adminOrdersCount;
        setAdminOrdersCount(unseen);
        if (unseen > prev) toast(`${unseen} new order${unseen > 1 ? "s" : ""}`);
      } catch (e) { void e; }
    }, 30000);
    return () => clearInterval(interval);
  }, [location.pathname, adminOrdersCount]);
  useEffect(() => {
    const handler = () => {
      setRole(getRole());
      setCartCount(getCount());
      setAuthed(!!getToken());
    };
    window.addEventListener("storage", handler);
    window.addEventListener("cart:update", handler as EventListener);
    window.addEventListener("orders:update", handler as EventListener);
    return () => {
      window.removeEventListener("storage", handler);
      window.removeEventListener("orders:update", handler as EventListener);
    };
  }, []);

  const { data: footerPages = [] } = useQuery<{ slug: string; title: string }[]>({ 
    queryKey: ["footer-pages"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/pages`);
      if (!res.ok) return [];
      return res.json();
    },
    retry: false
  });

  const { data: settings } = useQuery({
    queryKey: ["settings"],
    queryFn: async () => {
      const res = await fetch(`${apiBase}/api/settings`);
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    initialData: typeof window !== "undefined" ? (window as unknown as { __PRELOAD_SETTINGS__?: Record<string, unknown> }).__PRELOAD_SETTINGS__ ?? undefined : undefined,
  });

  useEffect(() => {
    if (settings?.siteTitle) {
      const desc = settings?.description?.trim();
      document.title = desc ? `${settings.siteTitle} - ${desc}` : settings.siteTitle;
    }
    if (settings?.faviconUrl) {
      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
    if (settings?.description?.trim()) {
      const desc = settings.description.trim();
      let meta = document.querySelector("meta[name='description']") as HTMLMetaElement;
      if (!meta) {
        meta = document.createElement("meta");
        meta.name = "description";
        document.head.appendChild(meta);
      }
      meta.content = desc;
      let ogDesc = document.querySelector("meta[property='og:description']") as HTMLMetaElement;
      if (!ogDesc) {
        ogDesc = document.createElement("meta");
        ogDesc.setAttribute("property", "og:description");
        document.head.appendChild(ogDesc);
      }
      ogDesc.content = desc;
    }
  }, [settings]);

  const handleSearch = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!searchTerm.trim()) return;
    const params = new URLSearchParams();
    const currentCategory = new URLSearchParams(location.search).get("category");
    if (location.pathname === "/products" && (currentCategory === "sale" || currentCategory === "bestsellers")) {
      params.set("category", currentCategory);
    }
    params.set("query", searchTerm.trim());
    navigate(`/products?${params.toString()}`);
    setSearchTerm("");
    setSearchOpen(false);
  };

  const isProductDetailPage = location.pathname.startsWith("/product/");
  const showMobileBottomBar =
    role !== "admin" && !location.pathname.startsWith("/admin");

  const isWishlistActive =
    location.pathname === "/account" && searchParams.get("tab") === "wishlist";
  const isOrdersActive =
    location.pathname === "/orders" ||
    (location.pathname === "/account" && searchParams.get("tab") === "orders");
  const isProfileActive =
    (location.pathname === "/account" &&
      searchParams.get("tab") !== "wishlist" &&
      searchParams.get("tab") !== "orders") ||
    location.pathname === "/login" ||
    location.pathname === "/register";

  return (
    <div className={`min-h-screen flex flex-col ${showMobileBottomBar && !isProductDetailPage ? "pb-16 md:pb-0" : ""}`}>
      <header className={`${isProductDetailPage ? "hidden md:block" : ""} sticky top-0 z-50 w-full border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60`}>
        <div className="container relative flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-6">
            {!showMobileBottomBar && (
              <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="md:hidden">
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="flex w-64 max-w-[70%] flex-col border-r bg-background/60 backdrop-blur-md sm:max-w-[260px]">
                <nav className="flex flex-1 flex-col divide-y divide-border/40 pt-2">
                  {role === "admin" ? (
                    <>
                      {adminNavItems.map((item) => (
                        <SheetClose asChild key={item.to}>
                          <Link
                            to={item.to}
                            className={`py-3 text-[1.0625rem] font-medium hover:text-primary flex items-center justify-between ${
                              isAdminNavActive(item.to) ? "text-primary" : ""
                            }`}
                          >
                            <span>{item.label}</span>
                            {item.badge && item.badge > 0 ? (
                              <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse" />
                            ) : null}
                          </Link>
                        </SheetClose>
                      ))}
                    </>
                  ) : (
                    <>
                      <SheetClose asChild>
                        <Link to="/" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${location.pathname === "/" ? "text-primary" : ""}`}>
                          Home
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/products" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/products") ? "text-primary" : ""}`}>
                          Shop
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/products?category=sale" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/products", "sale") ? "text-primary" : ""}`}>
                          Sale
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/products?category=bestsellers" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/products", "bestsellers") ? "text-primary" : ""}`}>
                          Best Sellers
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/pages/about-us" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/pages/about-us") ? "text-primary" : ""}`}>
                          About Us
                        </Link>
                      </SheetClose>
                      <SheetClose asChild>
                        <Link to="/blog" className={`py-3 text-[1.0625rem] font-medium hover:text-primary ${isUserNavActive("/blog") ? "text-primary" : ""}`}>
                          Blog
                        </Link>
                      </SheetClose>
                    </>
                  )}
                </nav>
                {(authed || role === "admin") && (
                  <div className="mt-auto border-t border-border/50 pt-4">
                    <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
                    <div className="flex flex-col gap-2">
                      <SheetClose asChild>
                        <Link to={role === "admin" ? "/admin" : "/account"}>
                          <Button
                            variant="outline"
                            className="w-full justify-start gap-2 font-medium truncate"
                            size="sm"
                            title={role === "admin" ? "Admin Panel" : "My Account"}
                          >
                            <User className="h-4 w-4 shrink-0" />
                            <span className="truncate">
                              {role === "admin"
                                ? "Admin"
                                : userName || (getEmail() ? getEmail()!.split("@")[0] : null) || "My Account"}
                            </span>
                          </Button>
                        </Link>
                      </SheetClose>
                      <Button
                        variant="ghost"
                        className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive"
                        size="sm"
                        onClick={() => {
                          clearAuth();
                          clearCart();
                          clearWishlist();
                          setMenuOpen(false);
                          navigate("/login");
                        }}
                      >
                        <LogOut className="h-4 w-4" />
                        Logout
                      </Button>
                    </div>
                  </div>
                )}
              </SheetContent>
              </Sheet>
            )}

            <Link to="/" className="flex items-center gap-2.5">
              <span className="h-10 w-10 md:h-11 md:w-11 rounded-xl overflow-hidden border border-primary/25 shadow-sm shrink-0 bg-[#fbf6ee] flex items-center justify-center">
                <img
                  src={settings?.logoUrl?.trim() || "/images/savitri-logo.jpg"}
                  alt={settings?.siteTitle || "Savitri Sarees"}
                  className="h-full w-full object-contain"
                />
              </span>
              <span className="font-serif text-xl md:text-2xl font-bold text-primary">
                {settings?.siteTitle || "Savitri Sarees"}
              </span>
            </Link>

            {role !== "admin" && (
              <nav className="hidden md:flex items-center gap-8 md:absolute md:left-1/2 md:-translate-x-1/2">
                <Link
                  to="/"
                  className={`text-xs font-medium uppercase tracking-[0.2em] hover:text-primary transition-colors pb-1 border-b-2 ${
                    isUserNavActive("/") ? "text-primary border-primary" : "text-muted-foreground border-transparent"
                  }`}
                >
                  Home
                </Link>
                <Link
                  to="/pages/about-us"
                  className={`text-xs font-medium uppercase tracking-[0.2em] hover:text-primary transition-colors pb-1 border-b-2 ${
                    isUserNavActive("/pages/about-us") ? "text-primary border-primary" : "text-muted-foreground border-transparent"
                  }`}
                >
                  About Us
                </Link>
                <Link
                  to="/products"
                  className={`text-xs font-medium uppercase tracking-[0.2em] hover:text-primary transition-colors pb-1 border-b-2 ${
                    isUserNavActive("/products") ? "text-primary border-primary" : "text-muted-foreground border-transparent"
                  }`}
                >
                  Products
                </Link>
                <Link
                  to="/pages/contact-us"
                  className={`text-xs font-medium uppercase tracking-[0.2em] hover:text-primary transition-colors pb-1 border-b-2 ${
                    isUserNavActive("/pages/contact-us") ? "text-primary border-primary" : "text-muted-foreground border-transparent"
                  }`}
                >
                  Contact Us
                </Link>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2">
            {role !== "admin" && (
              <>
                {authed && (
                  <Link to="/cart" className="hidden md:inline-flex">
                    <Button variant="ghost" size="icon" className="relative">
                      <ShoppingCart className="h-5 w-5" />
                      {cartCount > 0 && (
                        <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-primary text-primary-foreground text-xs flex items-center justify-center">
                          {cartCount > 99 ? "99+" : cartCount}
                        </span>
                      )}
                    </Button>
                  </Link>
                )}
                {authed && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden relative"
                    aria-label="Notifications"
                    onClick={() => setNotificationsOpen(true)}
                  >
                    <Bell className="h-5 w-5" />
                  </Button>
                )}
              </>
            )}
            {role === "admin" ? null : authed ? (
              <Link to="/account" className="hidden md:inline-flex" aria-label="My Account">
                <Button variant="ghost" size="icon">
                  <User className="h-5 w-5" />
                </Button>
              </Link>
            ) : (
              <div className="hidden md:inline-flex items-center gap-2">
                <Link to="/login">
                  <Button size="sm" className="rounded-lg px-5 font-semibold">
                    Login
                  </Button>
                </Link>
                <Link to="/register">
                  <Button
                    size="sm"
                    variant="outline"
                    className="rounded-lg px-5 font-semibold border-primary/40 text-primary hover:bg-primary/5"
                  >
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-w-0 w-full">
        {role === "admin" && location.pathname !== "/login" && (
          <aside className="hidden md:flex md:w-[268px] md:shrink-0 md:flex-col border-r bg-card/95 px-2.5 py-3 sticky top-16 h-[calc(100vh-4rem)] overflow-hidden">
            <div className="flex-1 flex flex-col justify-between">
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                const active = isAdminNavActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-foreground/80 hover:bg-muted/60 hover:text-foreground"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
            <div className="pt-2 mt-2 border-t border-border/70">
              <button
                type="button"
                onClick={() => {
                  clearAuth();
                  clearCart();
                  clearWishlist();
                  navigate("/login");
                }}
                className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-destructive hover:bg-destructive/10 transition-colors"
              >
                <LogOut className="h-4 w-4 shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        )}
        <main className="flex-1 overflow-x-hidden min-w-0 w-full">{children}</main>
      </div>

      {location.pathname !== "/login" && location.pathname !== "/register" && !location.pathname.startsWith("/admin") && !(location.pathname.startsWith("/order/") && role === "admin") && (
      <footer className="hidden md:block border-t bg-card">
        <div className="container max-w-6xl mx-auto px-4 pt-12 pb-8">
          <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr_1fr] gap-10 pb-10">
            {/* Brand & Socials */}
            <div className="space-y-4">
              <Link to="/" className="inline-flex items-center gap-2.5">
                <span className="h-10 w-10 rounded-xl overflow-hidden shrink-0 bg-[#fbf6ee] flex items-center justify-center">
                  <img
                    src={settings?.logoUrl?.trim() || "/images/savitri-logo.jpg"}
                    alt={settings?.siteTitle || "Savitri Sarees"}
                    className="h-full w-full object-contain"
                  />
                </span>
                <span className="font-serif text-xl font-bold tracking-wide text-primary">
                  {settings?.siteTitle || "Savitri Sarees"}
                </span>
              </Link>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-xs">
                {settings?.description?.trim() ||
                  "Handcrafted heirloom sarees woven with pure silk, intricate zari, and timeless grace for every occasion."}
              </p>
              <div className="flex items-center gap-2.5 pt-1">
                <a
                  href={sanitizeUrl(settings?.socialLinks && Array.isArray(settings.socialLinks) ? settings.socialLinks[0]?.url : undefined)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="h-9 w-9 rounded-full border border-border bg-background flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                >
                  <Instagram className="h-4 w-4" />
                </a>
                <a
                  href={sanitizeUrl(settings?.socialLinks && Array.isArray(settings.socialLinks) ? settings.socialLinks[1]?.url : undefined)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Facebook"
                  className="h-9 w-9 rounded-full border border-border bg-background flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                >
                  <Facebook className="h-4 w-4" />
                </a>
                <Link
                  to="/pages/contact-us"
                  aria-label="Email Us"
                  className="h-9 w-9 rounded-full border border-border bg-background flex items-center justify-center text-muted-foreground hover:text-primary hover:border-primary/40 transition-colors"
                >
                  <Mail className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Shop */}
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-secondary mb-4">
                Shop
              </h4>
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                <li>
                  <Link to="/products" className="hover:text-foreground transition-colors">All Sarees</Link>
                </li>
                <li>
                  <Link to="/products?category=Kanchipuram" className="hover:text-foreground transition-colors">Kanchipuram Silk</Link>
                </li>
                <li>
                  <Link to="/products?category=Banarasi" className="hover:text-foreground transition-colors">Banarasi Silk</Link>
                </li>
                <li>
                  <Link to="/products?category=Bridal" className="hover:text-foreground transition-colors">Bridal &amp; Festive</Link>
                </li>
              </ul>
            </div>

            {/* Company */}
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-secondary mb-4">
                Company
              </h4>
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                <li>
                  <Link to="/pages/about-us" className="hover:text-foreground transition-colors">About Us</Link>
                </li>
                <li>
                  <Link to="/pages/contact-us" className="hover:text-foreground transition-colors">Contact Us</Link>
                </li>
                <li>
                  <Link to="/track-order" className="hover:text-foreground transition-colors">Track Order</Link>
                </li>
                <li>
                  <Link to="/pages/returns-policy" className="hover:text-foreground transition-colors">Returns Policy</Link>
                </li>
              </ul>
            </div>

            {/* Legal & Privacy */}
            <div>
              <h4 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-secondary mb-4">
                Legal &amp; Privacy
              </h4>
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                {(footerPages?.length
                  ? footerPages.filter((page) => page.slug === "terms-conditions" || page.slug === "privacy-policy")
                  : [
                      { slug: "terms-conditions", title: "Terms & Conditions" },
                      { slug: "privacy-policy", title: "Privacy Policy" },
                    ]
                ).map((page) => (
                  <li key={page.slug}>
                    <Link
                      to={`/pages/${page.slug}`}
                      className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-secondary shrink-0" />
                      <span>{page.title}</span>
                    </Link>
                  </li>
                ))}
                <li>
                  <Link
                    to="/account-deletion"
                    className="inline-flex items-center gap-1.5 hover:text-foreground transition-colors"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-secondary shrink-0" />
                    <span>Account Deletion</span>
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          {/* Bottom Centered Brand & Copyright */}
          <div className="pt-6 border-t border-border/70 flex flex-col items-center text-center gap-3">
            <div className="inline-flex items-center gap-2 pt-1">
              <img
                src={settings?.logoUrl?.trim() || "/images/savitri-logo.jpg"}
                alt={settings?.siteTitle || "Savitri Sarees"}
                className="h-6 w-6 rounded-md object-contain"
              />
              <span className="font-serif text-sm font-bold uppercase tracking-[0.3em] text-secondary">
                {settings?.siteTitle || "Savitri Sarees"}
              </span>
            </div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              © 2026 {settings?.siteTitle || "Savitri Sarees"} — All Rights Reserved
            </p>
          </div>
        </div>
      </footer>
      )}

      {authed && notificationsOpen && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="md:hidden fixed inset-0 z-[60] bg-background flex flex-col"
        >
          <div className="flex items-center justify-between gap-3 px-4 h-14 border-b bg-card shrink-0">
            <h2 className="font-serif text-lg font-bold">Notifications</h2>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Close notifications"
              onClick={() => setNotificationsOpen(false)}
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {[
              {
                id: "arrivals",
                show: true,
                title: "New Saree Arrivals",
                body: "Explore the latest handloom & festive sarees.",
                iconBg: "bg-primary/10 text-primary",
                icon: <ShoppingBag className="h-5 w-5" />,
                onClick: () => {
                  setNotificationsOpen(false);
                  navigate("/products");
                },
              },
              {
                id: "orders",
                show: authed,
                title: "Track Your Orders",
                body: "View live delivery updates in My Orders.",
                iconBg: "bg-secondary/15 text-secondary",
                icon: <Package className="h-5 w-5" />,
                onClick: () => {
                  setNotificationsOpen(false);
                  navigate("/account?tab=orders");
                },
              },
            ]
              .filter((item) => item.show && !dismissedNotifs.includes(item.id))
              .map((item) => {
                const offset = swipeOffsets[item.id] ?? 0;
                return (
                  <div
                    key={item.id}
                    className="relative overflow-hidden rounded-2xl"
                  >
                    <div
                      style={{ transform: `translateX(${offset}px)` }}
                      onTouchStart={(e) => {
                        const x = e.touches[0]?.clientX ?? 0;
                        setTouchStartX((prev) => ({ ...prev, [item.id]: x }));
                      }}
                      onTouchMove={(e) => {
                        const start = touchStartX[item.id];
                        if (start == null) return;
                        const dx = Math.min(0, (e.touches[0]?.clientX ?? start) - start);
                        setSwipeOffsets((prev) => ({ ...prev, [item.id]: dx }));
                      }}
                      onTouchEnd={() => {
                        if ((swipeOffsets[item.id] ?? 0) < -80) {
                          setDismissedNotifs((prev) => [...prev, item.id]);
                        }
                        setSwipeOffsets((prev) => ({ ...prev, [item.id]: 0 }));
                      }}
                      className="transition-transform duration-150"
                    >
                      <button
                        type="button"
                        onClick={item.onClick}
                        className="w-full text-left rounded-2xl border bg-card p-4 shadow-sm flex items-start gap-3 hover:border-primary/40 transition-colors"
                      >
                        <div className={`h-10 w-10 rounded-full ${item.iconBg} flex items-center justify-center shrink-0`}>
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground">{item.title}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{item.body}</p>
                        </div>
                      </button>
                    </div>
                  </div>
                );
              })}
            {[
              { id: "arrivals", show: true },
              { id: "orders", show: authed },
            ].every((item) => !item.show || dismissedNotifs.includes(item.id)) && (
              <div className="text-center py-12 text-sm text-muted-foreground">
                No notifications
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Floating Cart Button */}
      {showMobileBottomBar && !isProductDetailPage && location.pathname !== "/cart" && location.pathname !== "/checkout" && (
        <Link
          to="/cart"
          aria-label="Open Cart"
          className="md:hidden fixed bottom-20 right-4 z-50 h-12 w-12 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:bg-primary/90 transition-colors"
        >
          <ShoppingCart className="h-5 w-5" />
          {cartCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-secondary text-secondary-foreground text-[11px] font-bold flex items-center justify-center shadow">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          )}
        </Link>
      )}

      {/* Mobile Responsive Bottom Navigation Bar */}
      {showMobileBottomBar && !isProductDetailPage && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85 shadow-[0_-2px_10px_rgba(0,0,0,0.06)] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-16">
            <Link
              to="/products"
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                location.pathname === "/products"
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ShoppingBag className="h-5 w-5" />
              <span>Products</span>
            </Link>
            <Link
              to={authed ? "/account?tab=wishlist" : "/login"}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isWishlistActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Heart className="h-5 w-5" />
              <span>Wishlist</span>
            </Link>
            <Link
              to="/"
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                location.pathname === "/"
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                  location.pathname === "/"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "bg-primary/10 text-primary"
                }`}
              >
                <Home className="h-4 w-4" />
              </span>
              <span>Home</span>
            </Link>
            <Link
              to={authed ? "/account?tab=orders" : "/login"}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isOrdersActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Package className="h-5 w-5" />
              <span>Orders</span>
            </Link>
            <Link
              to={authed ? "/account" : "/login"}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                isProfileActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <User className="h-5 w-5" />
              <span>Profile</span>
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
};

export default Layout;
