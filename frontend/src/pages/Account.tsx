import { useEffect, useRef, useState } from "react";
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
  Phone,
  MapPin,
  Pencil,
  ShieldCheck,
  Camera,
  Settings,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { authFetch, clearAuth, getRole, getToken, getEmail, setToken } from "@/lib/auth";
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
  type Profile = {
    email: string;
    name?: string | null;
    role?: string | null;
    phone?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    pincode?: string | null;
    avatar?: string | null;
    createdAt?: string | number | null;
  } | null;
  const [profile, setProfile] = useState<Profile>(null);
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [personalForm, setPersonalForm] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    avatar: "",
  });
  const [ordersCount, setOrdersCount] = useState(0);
  const [wishlistCount, setWishlistCount] = useState(() => getWishlist().length);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [emailForm, setEmailForm] = useState({
    newEmail: "",
    password: "",
  });
  const [savingEmail, setSavingEmail] = useState(false);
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
        let savedAddr: Record<string, string> = {};
        try {
          const rawSaved = localStorage.getItem("saved_shipping_address");
          if (rawSaved) savedAddr = JSON.parse(rawSaved) || {};
        } catch {
          // ignore
        }
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const nextProfile: Profile = {
            email: data.email || null,
            name: data.name || null,
            role: data.role || null,
            phone: data.phone || savedAddr.phone || null,
            address: data.address || savedAddr.address || null,
            city: data.city || savedAddr.city || null,
            state: data.state || savedAddr.state || null,
            pincode: data.pincode || savedAddr.pincode || null,
            avatar: data.avatar || null,
            createdAt: data.createdAt || null,
          };
          setProfile(nextProfile);
          setPersonalForm({
            name: nextProfile?.name || "",
            phone: nextProfile?.phone || "",
            address: nextProfile?.address || "",
            city: nextProfile?.city || "",
            state: nextProfile?.state || "",
            pincode: nextProfile?.pincode || "",
            avatar: nextProfile?.avatar || "",
          });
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

  const [logoutOpen, setLogoutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      const res = await authFetch("/api/auth/me", { method: "DELETE" });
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

  const desktopTab =
    activeTab === "orders"
      ? "orders"
      : activeTab === "wishlist"
        ? "wishlist"
        : activeTab === "settings"
          ? "settings"
          : "personal-info";

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
        setPersonalForm((p) => ({ ...p, avatar: dataUrl }));
        if (!editingPersonal) {
          try {
            const res = await authFetch("/api/auth/profile", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                name: profile?.name || "",
                phone: profile?.phone || "",
                address: profile?.address || "",
                city: profile?.city || "",
                state: profile?.state || "",
                pincode: profile?.pincode || "",
                avatar: dataUrl,
              }),
            });
            if (res.ok) {
              const updated = await res.json();
              setProfile(updated);
              toast.success("Profile picture updated");
            } else {
              toast.error("Failed to update profile picture");
            }
          } catch {
            toast.error("Failed to update profile picture");
          }
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  const activeAvatar = editingPersonal ? personalForm.avatar : profile?.avatar;

  const personalDetailsCard = (
    <div className="bg-card rounded-2xl border p-4 sm:p-6 shadow-sm space-y-4 h-full">
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleAvatarFileChange}
      />
      <div className="flex items-center justify-between gap-3 pb-3 border-b">
        <div className="flex items-center gap-3.5 min-w-0">
          <button
            type="button"
            onClick={() => avatarInputRef.current?.click()}
            title="Change profile picture"
            className="relative w-14 h-14 rounded-full bg-primary/10 border border-primary/20 text-primary flex items-center justify-center font-serif text-lg font-bold shrink-0 overflow-hidden group cursor-pointer"
          >
            {activeAvatar ? (
              <img
                src={activeAvatar}
                alt={displayName}
                className="w-full h-full object-cover"
              />
            ) : (
              initials || <User className="h-5 w-5" />
            )}
            <span className="absolute inset-0 bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Camera className="h-4 w-4" />
            </span>
          </button>
          <div className="min-w-0">
            <h2 className="font-serif text-lg sm:text-xl font-bold truncate">
              Personal Details
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-xs text-muted-foreground truncate">
                {validEmail || "Manage your contact & delivery details"}
              </p>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Change Photo
              </button>
              {editingPersonal && activeAvatar && (
                <button
                  type="button"
                  onClick={() => setPersonalForm((p) => ({ ...p, avatar: "" }))}
                  className="text-xs font-medium text-destructive hover:underline"
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
        {!editingPersonal && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setPersonalForm({
                name: profile?.name || "",
                phone: profile?.phone || "",
                address: profile?.address || "",
                city: profile?.city || "",
                state: profile?.state || "",
                pincode: profile?.pincode || "",
                avatar: profile?.avatar || "",
              });
              setEditingPersonal(true);
            }}
            className="hidden md:inline-flex h-8 gap-1.5 rounded-lg shrink-0"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </Button>
        )}
      </div>

      {editingPersonal ? (
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            setSavingPersonal(true);
            try {
              const res = await authFetch("/api/auth/profile", {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(personalForm),
              });
              const data = await res.json().catch(() => ({}));
              if (!res.ok) {
                toast.error(data.error || "Failed to update personal details");
                return;
              }
              setProfile(data);
              try {
                const existingRaw = localStorage.getItem("saved_shipping_address");
                const existing = existingRaw ? JSON.parse(existingRaw) : {};
                const nameParts = String(data.name || "").trim().split(/\s+/);
                localStorage.setItem(
                  "saved_shipping_address",
                  JSON.stringify({
                    ...existing,
                    first: nameParts[0] || existing.first || "",
                    last: nameParts.slice(1).join(" ") || existing.last || "",
                    email: data.email || existing.email || "",
                    phone: data.phone || "",
                    address: data.address || "",
                    city: data.city || "",
                    state: data.state || "",
                    pincode: data.pincode || "",
                  })
                );
              } catch {
                // ignore
              }
              setEditingPersonal(false);
              toast.success("Personal details updated");
            } catch {
              toast.error("Failed to update personal details");
            } finally {
              setSavingPersonal(false);
            }
          }}
        >
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Full Name
            </label>
            <Input
              value={personalForm.name}
              onChange={(e) => setPersonalForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Enter full name"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Phone Number
            </label>
            <Input
              type="tel"
              maxLength={10}
              value={personalForm.phone}
              onChange={(e) => setPersonalForm((p) => ({ ...p, phone: e.target.value.replace(/\D/g, "") }))}
              placeholder="10-digit mobile number"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Street Address
            </label>
            <Input
              value={personalForm.address}
              onChange={(e) => setPersonalForm((p) => ({ ...p, address: e.target.value }))}
              placeholder="House no., street, locality"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                City
              </label>
              <Input
                value={personalForm.city}
                onChange={(e) => setPersonalForm((p) => ({ ...p, city: e.target.value }))}
                placeholder="City"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                State
              </label>
              <Input
                value={personalForm.state}
                onChange={(e) => setPersonalForm((p) => ({ ...p, state: e.target.value }))}
                placeholder="State"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Pincode
              </label>
              <Input
                maxLength={6}
                value={personalForm.pincode}
                onChange={(e) => setPersonalForm((p) => ({ ...p, pincode: e.target.value.replace(/\D/g, "") }))}
                placeholder="6-digit PIN"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 pt-2">
            <Button
              type="submit"
              disabled={savingPersonal}
              className="w-full"
            >
              {savingPersonal ? "Saving..." : "Save Details"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={savingPersonal}
              onClick={() => setEditingPersonal(false)}
              className="w-full"
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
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
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground shrink-0">
              <Phone className="h-4 w-4 text-primary" />
              <span>Phone</span>
            </div>
            <span className="text-sm font-medium text-right">
              {profile?.phone ? `+91 ${profile.phone}` : "- not added -"}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3 py-3">
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground shrink-0">
              <MapPin className="h-4 w-4 text-primary" />
              <span>Address</span>
            </div>
            <span className="text-sm font-medium text-right max-w-[60%] break-words">
              {[profile?.address, profile?.city, profile?.state, profile?.pincode]
                .filter((v) => v && String(v).trim() !== "")
                .join(", ") || "- not added -"}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-2.5 text-sm text-muted-foreground shrink-0">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span>Account</span>
            </div>
            <span className="text-sm font-medium text-right">
              {profile?.createdAt
                ? `Member since ${new Date(profile.createdAt).toLocaleDateString("en-IN", { month: "short", year: "numeric" })}`
                : "Verified Customer"}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="px-3 sm:px-4 md:px-8 py-4 md:py-4 md:flex md:flex-col">
      {/* Desktop Editorial 2-Column Dashboard */}
      <div className="hidden md:flex md:flex-1 w-full">
        <div className="w-full grid md:grid-cols-[300px_minmax(0,1fr)] gap-5 items-stretch">
          {/* Left Sidebar */}
          <aside className="md:sticky md:top-20 md:self-start md:h-[calc(100vh-6rem)]">
            <nav className="rounded-2xl border border-border/80 bg-card p-3 shadow-sm h-full flex flex-col justify-between">
              <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setEditingPersonal(false);
                  setSearchParams({ tab: "personal-info" });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                  desktopTab === "personal-info"
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground/80 hover:bg-muted/50"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <User className="h-4 w-4" />
                  Personal Information
                </span>
                <ChevronRight className="h-4 w-4 opacity-60" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingPersonal(false);
                  setSearchParams({ tab: "orders" });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                  desktopTab === "orders"
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground/80 hover:bg-muted/50"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Package className="h-4 w-4" />
                  My Orders
                </span>
                <ChevronRight className="h-4 w-4 opacity-60" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setEditingPersonal(false);
                  setSearchParams({ tab: "wishlist" });
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                  desktopTab === "wishlist"
                    ? "bg-primary/10 text-primary font-semibold"
                    : "text-foreground/80 hover:bg-muted/50"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Heart className="h-4 w-4" />
                  Saved Wishlist
                </span>
                <ChevronRight className="h-4 w-4 opacity-60" />
              </button>

              <Link
                to="/track-order"
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-medium text-foreground/80 hover:bg-muted/50 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Truck className="h-4 w-4" />
                  Track Order
                </span>
                <ChevronRight className="h-4 w-4 opacity-60" />
              </Link>

              <Link
                to="/customer-support"
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-medium text-foreground/80 hover:bg-muted/50 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <HeadphonesIcon className="h-4 w-4" />
                  Customer Support
                </span>
                <ChevronRight className="h-4 w-4 opacity-60" />
              </Link>

              <Link
                to="/settings"
                className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-sm font-medium text-foreground/80 hover:bg-muted/50 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Settings className="h-4 w-4" />
                  Settings
                </span>
                <ChevronRight className="h-4 w-4 opacity-60" />
              </Link>
              </div>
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
            </nav>
          </aside>

          {/* Right Panel */}
          <div className="min-w-0">
            {desktopTab === "personal-info" && personalDetailsCard}
            {desktopTab === "orders" && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-serif text-2xl font-bold uppercase tracking-wide">
                    Order History
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {ordersCount} {ordersCount === 1 ? "order" : "orders"} placed
                  </p>
                </div>
                <OrdersContent />
              </div>
            )}
            {desktopTab === "wishlist" && <WishlistContent />}
            {desktopTab === "settings" && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-serif text-2xl font-bold uppercase tracking-wide">
                    Account Settings
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Manage your password, email address, and store policies
                  </p>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  {/* Change Password */}
                  <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <Lock className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-serif text-lg font-bold">Change Password</h3>
                        <p className="text-xs text-muted-foreground">8–18 characters, no spaces</p>
                      </div>
                    </div>
                    <form
                      className="space-y-3"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!passwordForm.currentPassword || !passwordForm.newPassword) {
                          toast.error("Please fill in current and new password");
                          return;
                        }
                        if (passwordForm.newPassword.length < 8 || passwordForm.newPassword.length > 18 || /\s/.test(passwordForm.newPassword)) {
                          toast.error("New password must be 8–18 characters with no spaces");
                          return;
                        }
                        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                          toast.error("New passwords do not match");
                          return;
                        }
                        setSavingPassword(true);
                        try {
                          const apiBase = import.meta.env.VITE_API_URL || "";
                          const res = await authFetch(`${apiBase}/api/auth/change-password`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              currentPassword: passwordForm.currentPassword,
                              newPassword: passwordForm.newPassword,
                            }),
                          });
                          const data = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            toast.error(data.error || "Failed to change password");
                          } else {
                            toast.success("Password updated successfully");
                            setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                          }
                        } catch {
                          toast.error("Unable to connect to server");
                        } finally {
                          setSavingPassword(false);
                        }
                      }}
                    >
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Current Password</label>
                        <Input
                          type="password"
                          value={passwordForm.currentPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                          placeholder="Enter current password"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">New Password</label>
                        <Input
                          type="password"
                          value={passwordForm.newPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                          placeholder="8–18 characters"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Confirm New Password</label>
                        <Input
                          type="password"
                          value={passwordForm.confirmPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                          placeholder="Re-enter new password"
                          className="mt-1"
                        />
                      </div>
                      <Button type="submit" disabled={savingPassword} className="w-full rounded-xl">
                        {savingPassword ? "Updating..." : "Update Password"}
                      </Button>
                    </form>
                  </div>

                  {/* Change Email */}
                  <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                        <Mail className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-serif text-lg font-bold">Change Email Address</h3>
                        <p className="text-xs text-muted-foreground">
                          Current: {profile?.email || getEmail() || "—"}
                        </p>
                      </div>
                    </div>
                    <form
                      className="space-y-3"
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const newEmail = emailForm.newEmail.trim().toLowerCase();
                        if (!newEmail || !isValidEmailFormat(newEmail)) {
                          toast.error("Please enter a valid new email address");
                          return;
                        }
                        if (!emailForm.password) {
                          toast.error("Please enter your current password");
                          return;
                        }
                        setSavingEmail(true);
                        try {
                          const apiBase = import.meta.env.VITE_API_URL || "";
                          const res = await authFetch(`${apiBase}/api/auth/change-email`, {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              newEmail,
                              password: emailForm.password,
                            }),
                          });
                          const data = await res.json().catch(() => ({}));
                          if (!res.ok) {
                            toast.error(data.error || "Failed to change email");
                          } else {
                            if (data.token) {
                              setToken(data.token, data.user?.role || role || "user");
                            }
                            setProfile((prev) => (prev ? { ...prev, email: newEmail } : prev));
                            setEmailForm({ newEmail: "", password: "" });
                            toast.success("Email updated successfully");
                          }
                        } catch {
                          toast.error("Unable to connect to server");
                        } finally {
                          setSavingEmail(false);
                        }
                      }}
                    >
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">New Email Address</label>
                        <Input
                          type="email"
                          value={emailForm.newEmail}
                          onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })}
                          placeholder="Enter new email"
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Current Password</label>
                        <Input
                          type="password"
                          value={emailForm.password}
                          onChange={(e) => setEmailForm({ ...emailForm, password: e.target.value })}
                          placeholder="Confirm with password"
                          className="mt-1"
                        />
                      </div>
                      <Button type="submit" disabled={savingEmail} className="w-full rounded-xl">
                        {savingEmail ? "Updating..." : "Update Email"}
                      </Button>
                    </form>
                  </div>
                </div>

                {/* Policies & Legal */}
                <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-3">
                  <h3 className="font-serif text-lg font-bold">Policies &amp; Support</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Link
                      to="/pages/terms-conditions"
                      className="flex items-center justify-between rounded-xl border border-border/70 px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        Terms &amp; Conditions
                      </span>
                      <ChevronRight className="h-4 w-4 opacity-60" />
                    </Link>
                    <Link
                      to="/pages/privacy-policy"
                      className="flex items-center justify-between rounded-xl border border-border/70 px-4 py-3 text-sm font-medium hover:bg-muted/50 transition-colors"
                    >
                      <span className="flex items-center gap-2.5">
                        <ShieldCheck className="h-4 w-4 text-primary" />
                        Privacy Policy
                      </span>
                      <ChevronRight className="h-4 w-4 opacity-60" />
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Layout */}
      <div className="md:hidden max-w-4xl mx-auto space-y-4 sm:space-y-6">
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
              onClick={() => setSearchParams({ tab: "wishlist", from: "profile" })}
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

              <button
                type="button"
                onClick={() => setSearchParams({ tab: "wishlist", from: "profile" })}
                className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Heart className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">My Wishlist</p>
                    <p className="text-xs text-muted-foreground">
                      Your saved sarees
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
                to="/customer-support"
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

              <Link
                to="/settings"
                className="flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <Settings className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Settings</p>
                    <p className="text-xs text-muted-foreground">
                      Password, email &amp; policies
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>

              <Link
                to="/pages/terms-conditions"
                className="flex items-center justify-between px-4 py-3.5 hover:bg-muted/40 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Terms &amp; Conditions</p>
                    <p className="text-xs text-muted-foreground">
                      Read store terms &amp; policies
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            </div>

            <Button
              variant="outline"
              className="w-full h-11 rounded-xl border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
              onClick={() => setLogoutOpen(true)}
            >
              <LogOut className="h-4 w-4 mr-2" />
              Log Out
            </Button>
            <Button
              variant="ghost"
              className="w-full h-11 rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Account
            </Button>
          </div>
        )}

        {activeTab === "personal-info" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditingPersonal(false);
                  setSearchParams({});
                }}
                className="-ml-2 text-muted-foreground hover:text-foreground hover:bg-primary/10"
              >
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Back
              </Button>
              {!editingPersonal && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPersonalForm({
                      name: profile?.name || "",
                      phone: profile?.phone || "",
                      address: profile?.address || "",
                      city: profile?.city || "",
                      state: profile?.state || "",
                      pincode: profile?.pincode || "",
                      avatar: profile?.avatar || "",
                    });
                    setEditingPersonal(true);
                  }}
                  className="h-8 gap-1.5 rounded-lg"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
              )}
            </div>

            {personalDetailsCard}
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
              onClick={() => {
                if (searchParams.get("from") === "profile") {
                  setSearchParams({});
                } else {
                  navigate("/");
                }
              }}
              className="-ml-2 text-muted-foreground hover:text-foreground hover:bg-primary/10"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Back
            </Button>
            <WishlistContent />
          </div>
        )}

        {activeTab === "settings" && (
          <div className="space-y-4">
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
            <div>
              <h2 className="font-serif text-xl font-bold uppercase tracking-wide">
                Account Settings
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Manage your password, email address, and store policies
              </p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold">Change Password</h3>
                  <p className="text-xs text-muted-foreground">8–18 characters, no spaces</p>
                </div>
              </div>
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!passwordForm.currentPassword || !passwordForm.newPassword) {
                    toast.error("Please fill in current and new password");
                    return;
                  }
                  if (passwordForm.newPassword.length < 8 || passwordForm.newPassword.length > 18 || /\s/.test(passwordForm.newPassword)) {
                    toast.error("New password must be 8–18 characters with no spaces");
                    return;
                  }
                  if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                    toast.error("New passwords do not match");
                    return;
                  }
                  setSavingPassword(true);
                  try {
                    const apiBase = import.meta.env.VITE_API_URL || "";
                    const res = await authFetch(`${apiBase}/api/auth/change-password`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        currentPassword: passwordForm.currentPassword,
                        newPassword: passwordForm.newPassword,
                      }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      toast.error(data.error || "Failed to change password");
                    } else {
                      toast.success("Password updated successfully");
                      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                    }
                  } catch {
                    toast.error("Unable to connect to server");
                  } finally {
                    setSavingPassword(false);
                  }
                }}
              >
                <Input
                  type="password"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  placeholder="Current password"
                />
                <Input
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  placeholder="New password (8–18 chars)"
                />
                <Input
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  placeholder="Confirm new password"
                />
                <Button type="submit" disabled={savingPassword} className="w-full rounded-xl">
                  {savingPassword ? "Updating..." : "Update Password"}
                </Button>
              </form>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Mail className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-serif text-base font-bold">Change Email Address</h3>
                  <p className="text-xs text-muted-foreground">
                    Current: {profile?.email || getEmail() || "—"}
                  </p>
                </div>
              </div>
              <form
                className="space-y-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const newEmail = emailForm.newEmail.trim().toLowerCase();
                  if (!newEmail || !isValidEmailFormat(newEmail)) {
                    toast.error("Please enter a valid new email address");
                    return;
                  }
                  if (!emailForm.password) {
                    toast.error("Please enter your current password");
                    return;
                  }
                  setSavingEmail(true);
                  try {
                    const apiBase = import.meta.env.VITE_API_URL || "";
                    const res = await authFetch(`${apiBase}/api/auth/change-email`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        newEmail,
                        password: emailForm.password,
                      }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      toast.error(data.error || "Failed to change email");
                    } else {
                      if (data.token) {
                        setToken(data.token, data.user?.role || role || "user");
                      }
                      setProfile((prev) => (prev ? { ...prev, email: newEmail } : prev));
                      setEmailForm({ newEmail: "", password: "" });
                      toast.success("Email updated successfully");
                    }
                  } catch {
                    toast.error("Unable to connect to server");
                  } finally {
                    setSavingEmail(false);
                  }
                }}
              >
                <Input
                  type="email"
                  value={emailForm.newEmail}
                  onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })}
                  placeholder="New email address"
                />
                <Input
                  type="password"
                  value={emailForm.password}
                  onChange={(e) => setEmailForm({ ...emailForm, password: e.target.value })}
                  placeholder="Current password"
                />
                <Button type="submit" disabled={savingEmail} className="w-full rounded-xl">
                  {savingEmail ? "Updating..." : "Update Email"}
                </Button>
              </form>
            </div>
          </div>
        )}
      </div>

      {logoutOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Log Out"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border bg-card p-6 shadow-xl space-y-4">
            <div className="space-y-1.5">
              <h3 className="font-serif text-lg font-bold text-foreground">
                Log Out?
              </h3>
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
              <h3 className="font-serif text-lg font-bold text-foreground">
                Delete Account?
              </h3>
              <p className="text-sm text-muted-foreground">
                This will permanently delete your account, saved cart, and wishlist. This action cannot be undone.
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
    </div>
  );
};

const WishlistContent = () => {
  const navigate = useNavigate();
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
    <div className="space-y-3">
      <div>
        <h2 className="font-serif text-xl sm:text-2xl font-bold text-foreground">
          My Wishlist
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          {items.length} {items.length === 1 ? "saree" : "sarees"} saved
        </p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {items.map((p) => {
          const priceStr = `₹${Number(p.price).toLocaleString()}`;
          const outOfStock = p.stock !== undefined && Number(p.stock) <= 0;
          const discount = Number(p.discount || 0);
          return (
            <div
              key={p.id}
              className="rounded-xl border bg-card shadow-sm overflow-hidden flex flex-col min-w-0"
            >
              <div className="relative aspect-[5/6] bg-muted/20 overflow-hidden">
                <Link to={`/product/${p.id}`} className="block w-full h-full">
                  <img
                    src={p.images?.[0] ?? "/placeholder.svg"}
                    alt={p.name}
                    className="w-full h-full object-cover object-top"
                  />
                </Link>
                {discount > 0 && (
                  <span className="absolute top-2 left-2 rounded-full bg-primary text-primary-foreground text-[10px] font-bold px-2 py-0.5 shadow-sm">
                    {discount}% OFF
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Remove from wishlist"
                  onClick={() => {
                    if (p.id) {
                      removeFromWishlist(String(p.id));
                      updateItems();
                    }
                  }}
                  className="absolute top-2 right-2 h-8 w-8 rounded-full bg-white/95 shadow-sm flex items-center justify-center text-primary hover:scale-105 transition-transform"
                >
                  <Heart className="h-4 w-4 fill-primary text-primary" />
                </button>
              </div>
              <div className="p-2 sm:p-2.5 flex flex-col flex-1 justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    to={`/product/${p.id}`}
                    className="block font-semibold text-xs capitalize truncate hover:text-primary"
                    title={p.name}
                  >
                    {p.name}
                  </Link>
                  <p className="text-xs sm:text-sm font-bold text-primary mt-0.5">
                    {priceStr}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={outOfStock}
                    className="h-7 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold text-primary border-border hover:bg-primary/5"
                    onClick={() => {
                      addToCart(p, 1);
                      toast.success("Added to cart");
                    }}
                  >
                    {outOfStock ? "Sold Out" : "Add to Cart"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    disabled={outOfStock}
                    className="h-7 px-1.5 rounded-lg text-[10px] sm:text-[11px] font-semibold bg-secondary text-secondary-foreground hover:bg-secondary/90"
                    onClick={() => {
                      addToCart(p, 1);
                      navigate("/checkout");
                    }}
                  >
                    Buy Now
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
