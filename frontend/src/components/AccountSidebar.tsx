import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronRight,
  HeadphonesIcon,
  Heart,
  LogOut,
  Package,
  Settings,
  Trash2,
  Truck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { apiBase, authFetch, clearAuth, getToken } from "@/lib/auth";
import { clearCart } from "@/lib/cart";
import { clearWishlist } from "@/lib/wishlist";

export type AccountSidebarActive =
  | "personal-info"
  | "orders"
  | "wishlist"
  | "track-order"
  | "customer-support"
  | "settings";

interface AccountSidebarProps {
  active: AccountSidebarActive;
  onSelectAccountTab?: (tab: "personal-info" | "orders" | "wishlist") => void;
}

export function AccountSidebar({ active, onSelectAccountTab }: AccountSidebarProps) {
  const navigate = useNavigate();
  const isLoggedIn = Boolean(getToken());
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleLogout = () => {
    clearAuth();
    clearCart();
    clearWishlist();
    navigate("/login");
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await authFetch(`${apiBase}/api/auth/me`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to delete account");
      }
      clearAuth();
      clearCart();
      clearWishlist();
      toast.success("Account deleted successfully");
      setDeleteOpen(false);
      navigate("/login", { replace: true });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete account");
    } finally {
      setDeleting(false);
    }
  };

  const itemClass = (isActive: boolean) =>
    `w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm transition-colors ${
      isActive
        ? "bg-primary/10 text-primary font-semibold"
        : "font-medium text-foreground/80 hover:bg-muted/50"
    }`;

  const renderAccountItem = (
    tab: "personal-info" | "orders" | "wishlist",
    label: string,
    Icon: typeof User
  ) => {
    const isActive = active === tab;
    if (onSelectAccountTab) {
      return (
        <button
          type="button"
          onClick={() => onSelectAccountTab(tab)}
          className={itemClass(isActive)}
        >
          <span className="flex items-center gap-2.5">
            <Icon className="h-4 w-4" />
            {label}
          </span>
          <ChevronRight className="h-4 w-4 opacity-60" />
        </button>
      );
    }
    return (
      <Link to={`/account?tab=${tab}`} className={itemClass(isActive)}>
        <span className="flex items-center gap-2.5">
          <Icon className="h-4 w-4" />
          {label}
        </span>
        <ChevronRight className="h-4 w-4 opacity-60" />
      </Link>
    );
  };

  return (
    <>
      <aside className="hidden md:block md:sticky md:top-20 md:self-start md:h-[calc(100vh-6rem)]">
        <nav className="rounded-2xl border border-border/80 bg-card p-3 shadow-sm h-full flex flex-col justify-between">
          <div className="space-y-1">
            {renderAccountItem("personal-info", "Personal Information", User)}
            {renderAccountItem("orders", "My Orders", Package)}
            {renderAccountItem("wishlist", "Saved Wishlist", Heart)}

            <Link to="/track-order" className={itemClass(active === "track-order")}>
              <span className="flex items-center gap-2.5">
                <Truck className="h-4 w-4" />
                Track Order
              </span>
              <ChevronRight className="h-4 w-4 opacity-60" />
            </Link>

            <Link to="/customer-support" className={itemClass(active === "customer-support")}>
              <span className="flex items-center gap-2.5">
                <HeadphonesIcon className="h-4 w-4" />
                Customer Support
              </span>
              <ChevronRight className="h-4 w-4 opacity-60" />
            </Link>

            <Link to="/settings" className={itemClass(active === "settings")}>
              <span className="flex items-center gap-2.5">
                <Settings className="h-4 w-4" />
                Settings
              </span>
              <ChevronRight className="h-4 w-4 opacity-60" />
            </Link>
          </div>

          {isLoggedIn && (
            <div className="pt-2 mt-2">
              <button
                type="button"
                onClick={() => setLogoutOpen(true)}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Log Out
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-sm font-medium text-destructive/80 hover:bg-destructive/10 hover:text-destructive transition-colors"
              >
                <Trash2 className="h-4 w-4" />
                Delete Account
              </button>
            </div>
          )}
        </nav>
      </aside>

      {logoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Log Out"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-xl space-y-4">
            <div className="space-y-1.5">
              <h3 className="font-serif text-lg font-bold text-foreground">Log Out?</h3>
              <p className="text-sm text-muted-foreground">
                Are you sure you want to log out of your account?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => setLogoutOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                onClick={() => {
                  setLogoutOpen(false);
                  handleLogout();
                }}
              >
                Log Out
              </Button>
            </div>
          </div>
        </div>
      )}

      {deleteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Delete Account"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-xl space-y-4">
            <div className="space-y-1.5">
              <h3 className="font-serif text-lg font-bold text-foreground">Delete Account?</h3>
              <p className="text-sm text-muted-foreground">
                This will permanently delete your account, saved cart, and wishlist. This action
                cannot be undone.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={deleting}
                onClick={() => setDeleteOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                disabled={deleting}
                onClick={handleDeleteAccount}
              >
                {deleting ? "Deleting..." : "Delete Account"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

