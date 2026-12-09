import { ChevronLeft, ChevronRight, CreditCard, MapPin, ShieldCheck, Banknote, Pencil, Check, Phone, Zap, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { authFetch, getToken, apiBase } from "@/lib/auth";
import { isValidEmailFormat, filterEmailInput } from "@/lib/validation";
import { toast } from "@/components/ui/sonner";
import { indianStates, stateCities } from "@/data/indianStatesCities";

const Checkout = () => {
  const navigate = useNavigate();
  const [items, setItems] = useState<{ product: { id: string; name: string; images: string[]; price: number }; quantity: number }[]>([]);
  const [pmethod, setPmethod] = useState("razorpay");
  const [razorpayLoaded, setRazorpayLoaded] = useState(false);
  const [addr, setAddr] = useState(() => {
    try {
      const saved = localStorage.getItem("saved_shipping_address");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === "object") {
          return {
            first: parsed.first || "",
            last: parsed.last || "",
            email: parsed.email || "",
            phone: parsed.phone || "",
            address: parsed.address || "",
            city: parsed.city || "",
            state: parsed.state || "",
            pincode: parsed.pincode || "",
          };
        }
      }
    } catch {
      // ignore
    }
    return { first: "", last: "", email: "", phone: "", address: "", city: "", state: "", pincode: "" };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [shippingCharges, setShippingCharges] = useState<Array<{ state: string; city: string; charge: number }>>([]);
  const [taxPercent, setTaxPercent] = useState(0);
  const [editingAddress, setEditingAddress] = useState<boolean>(false);
  
  const validateEmail = (email: string): boolean => {
    return isValidEmailFormat(email);
  };
  
  const validatePhone = (phone: string): boolean => {
    const phoneRegex = /^[6789]\d{9}$/;
    return phoneRegex.test(phone);
  };
  
  const validateName = (name: string): boolean => {
    const trimmed = typeof name === "string" ? name.trim() : "";
    return trimmed.length >= 2 && /^[a-zA-Z\s]+$/.test(trimmed);
  };

  const filterNameInput = (value: string): string => value.replace(/[^a-zA-Z\s]/g, "");
  
  const validateAllFields = (): boolean => {
    const newErrors: Record<string, string> = {};
    
    if (!addr.first.trim()) {
      newErrors.first = "First name is required";
    } else if (!validateName(addr.first)) {
      newErrors.first = "First name must be at least 2 characters and letters only (no numbers)";
    }
    
    if (!addr.last.trim()) {
      newErrors.last = "Last name is required";
    } else if (!validateName(addr.last)) {
      newErrors.last = "Last name must be at least 2 characters and letters only (no numbers)";
    }
    
    if (!addr.email.trim()) {
      newErrors.email = "Email is required";
    } else if (!validateEmail(addr.email)) {
      newErrors.email = "Please enter a valid email (letters, numbers, @ and . only)";
    }
    
    if (!addr.phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!validatePhone(addr.phone)) {
      newErrors.phone = "Phone must be 10 digits starting with 9, 8, 7, or 6";
    }
    
    if (!addr.address.trim()) {
      newErrors.address = "Address is required";
    }
    
    if (!addr.state) {
      newErrors.state = "State is required";
    }
    
    if (!addr.city) {
      newErrors.city = "City is required";
    }
    
    if (!addr.pincode.trim()) {
      newErrors.pincode = "Pincode is required";
    } else if (!/^\d{6}$/.test(addr.pincode)) {
      newErrors.pincode = "Pincode must be 6 digits";
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };
  
  const loadRazorpayScript = (): Promise<boolean> => {
    if ((window as any).Razorpay) {
      setRazorpayLoaded(true);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const existing = document.querySelector(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
      );
      if (existing) existing.remove();
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => {
        setRazorpayLoaded(true);
        resolve(true);
      };
      script.onerror = () => {
        setRazorpayLoaded(false);
        resolve(false);
      };
      document.body.appendChild(script);
    });
  };

  useEffect(() => {
    const t = getToken();
    if (!t) { navigate(`/login?redirect=${encodeURIComponent("/checkout")}`); return; }
    authFetch("/api/cart").then(async (res) => { if (!res.ok) return; const data = await res.json(); setItems(data || []); });
    
    // Load shipping charges and tax from settings
    fetch(`${apiBase}/api/settings`).then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        if (data.shippingCharges && Array.isArray(data.shippingCharges)) {
          setShippingCharges(data.shippingCharges);
        }
        if (typeof data.taxPercent === "number" && data.taxPercent >= 0) {
          setTaxPercent(data.taxPercent);
        }
      }
    }).catch(() => {});
    
    // Load Razorpay script
    loadRazorpayScript();
  }, [navigate]);

  const subtotal = useMemo(() => items.reduce((s, it) => s + Number(it.product.price || 0) * it.quantity, 0), [items]);
  const shipping = useMemo(() => {
    if (!addr.state || !addr.city) return 0;
    // First check for city-specific charge
    const cityCharge = shippingCharges.find(
      (sc) => sc.state === addr.state && sc.city === addr.city
    );
    if (cityCharge) return cityCharge.charge;
    
    // If no city-specific charge, check for state-wide charge (ALL cities)
    const stateCharge = shippingCharges.find(
      (sc) => sc.state === addr.state && sc.city === "ALL"
    );
    return stateCharge ? stateCharge.charge : 0;
  }, [addr.state, addr.city, shippingCharges]);
  const tax = useMemo(() => Math.round((subtotal * (taxPercent / 100)) * 100) / 100, [subtotal, taxPercent]);
  const discount = 0;
  const total = subtotal + shipping + tax - discount;

  // Helper function to check if all fields are filled (without showing errors)
  const areAllFieldsFilled = (): boolean => {
    return !!(
      addr.first.trim() &&
      addr.last.trim() &&
      addr.email.trim() &&
      addr.phone.trim() &&
      addr.address.trim() &&
      addr.state &&
      addr.city &&
      addr.pincode.trim()
    );
  };
  
  const canPlace = items.length > 0 && areAllFieldsFilled();

  useEffect(() => {
    if (!getToken()) return;
    (async () => {
      try {
        const [ordersRes, meRes] = await Promise.all([
          authFetch("/api/orders"),
          authFetch("/api/auth/me"),
        ]);
        if (ordersRes.ok) {
          const orders = await ordersRes.json();
          const latest = Array.isArray(orders) ? orders[0]?.shipping : null;
          if (latest && latest.first && latest.phone && latest.address && latest.city && latest.state && latest.pincode) {
            const loaded = {
              first: String(latest.first || ""),
              last: String(latest.last || ""),
              email: String(latest.email || ""),
              phone: String(latest.phone || ""),
              address: typeof latest.address === "string" ? latest.address : String(latest.address?.line1 || ""),
              city: String(latest.city || ""),
              state: String(latest.state || ""),
              pincode: String(latest.pincode || latest.postalCode || ""),
            };
            setAddr((prev) => (prev.address ? prev : loaded));
            try {
              if (!localStorage.getItem("saved_shipping_address")) {
                localStorage.setItem("saved_shipping_address", JSON.stringify(loaded));
              }
            } catch {
              // ignore
            }
            return;
          }
        }
        if (meRes.ok) {
          const me = await meRes.json();
          const parts = String(me?.name || "").trim().split(/\s+/).filter(Boolean);
          setAddr((prev) => ({
            ...prev,
            first: prev.first || parts[0] || "",
            last: prev.last || parts.slice(1).join(" ") || "",
            email: prev.email || String(me?.email || ""),
          }));
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  const totalUnits = items.reduce((s, it) => s + it.quantity, 0);

  return (
    <div className="container px-3 sm:px-4 py-4 sm:py-8">
      <div className="max-w-5xl mx-auto">
        {/* Header matching reference */}
        <div className="flex items-center gap-3 mb-5 sm:mb-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-1.5 -ml-1.5 rounded-lg text-foreground hover:bg-primary/10 transition-colors"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-base sm:text-2xl font-bold tracking-wide uppercase leading-tight truncate">
                Checkout &amp; Delivery
              </h1>
              <p className="text-[11px] sm:text-xs text-muted-foreground truncate">
                Fast Doorstep Shipping &amp; Secure Checkout
              </p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-5 lg:gap-8 items-start">
          <div className="lg:col-span-2 space-y-5">
            {/* 1. Delivery Address */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-foreground">
                  1. Delivery Address
                </h2>
                {!editingAddress && (
                  <button
                    type="button"
                    onClick={() => setEditingAddress(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/20 text-foreground hover:bg-secondary/30 text-[11px] font-semibold transition-colors shrink-0"
                  >
                    <Pencil className="h-3 w-3" />
                    Edit
                  </button>
                )}
              </div>

              {!editingAddress ? (
                <div className="rounded-2xl border-2 border-secondary/60 bg-card p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-7 w-7 rounded-full bg-secondary/20 text-primary flex items-center justify-center shrink-0">
                        <Home className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-semibold text-sm truncate capitalize">
                        {(addr.first || addr.last) ? `${addr.first} ${addr.last}`.trim() : "Savitri Customer"}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-700 text-[10px] font-bold uppercase shrink-0">
                      <Check className="h-3 w-3" />
                      Deliver Here
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {addr.address
                      ? `${addr.address}, ${addr.city}, ${addr.state}`
                      : "Tap Edit to add your street address, city & state"}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground pt-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Phone className="h-3.5 w-3.5 text-primary" />
                      {addr.phone ? `+91 ${addr.phone}` : "Add phone"}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-primary" />
                      PIN: {addr.pincode || "------"}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-card rounded-2xl border p-3.5 sm:p-5 shadow-sm">
                  <div className="grid gap-3">
                    <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="firstName">First Name *</Label>
                  <Input 
                    id="firstName" 
                    value={addr.first} 
                    onChange={(e) => {
                      setAddr({ ...addr, first: filterNameInput(e.target.value) });
                      if (errors.first) {
                        const newErrors = { ...errors };
                        delete newErrors.first;
                        setErrors(newErrors);
                      }
                    }}
                    placeholder="Enter first name"
                    className={errors.first ? "border-red-500" : ""}
                  />
                  {errors.first && <p className="text-sm text-red-500 mt-1">{errors.first}</p>}
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name *</Label>
                  <Input 
                    id="lastName" 
                    value={addr.last} 
                    onChange={(e) => {
                      setAddr({ ...addr, last: filterNameInput(e.target.value) });
                      if (errors.last) {
                        const newErrors = { ...errors };
                        delete newErrors.last;
                        setErrors(newErrors);
                      }
                    }}
                    placeholder="Enter last name"
                    className={errors.last ? "border-red-500" : ""}
                  />
                  {errors.last && <p className="text-sm text-red-500 mt-1">{errors.last}</p>}
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email *</Label>
                  <Input 
                    id="email" 
                    type="email" 
                    value={addr.email} 
                    onChange={(e) => {
                      setAddr({ ...addr, email: filterEmailInput(e.target.value) });
                      if (errors.email) {
                        const newErrors = { ...errors };
                        delete newErrors.email;
                        setErrors(newErrors);
                      }
                    }}
                    placeholder="your@email.com"
                    className={errors.email ? "border-red-500" : ""}
                  />
                  {errors.email && <p className="text-sm text-red-500 mt-1">{errors.email}</p>}
                </div>
                <div>
                  <Label htmlFor="phone">Phone *</Label>
                  <Input 
                    id="phone" 
                    type="tel" 
                    maxLength={10}
                    value={addr.phone} 
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, ''); // Only allow digits
                      setAddr({ ...addr, phone: value });
                      if (errors.phone) {
                        const newErrors = { ...errors };
                        delete newErrors.phone;
                        setErrors(newErrors);
                      }
                    }}
                    className={errors.phone ? "border-red-500" : ""}
                    placeholder="enter mobile number"
                  />
                  {errors.phone && <p className="text-sm text-red-500 mt-1">{errors.phone}</p>}
                </div>
              </div>
              <div>
                <Label htmlFor="address">Address *</Label>
                <Input 
                  id="address" 
                  value={addr.address} 
                  onChange={(e) => {
                    setAddr({ ...addr, address: e.target.value });
                    if (errors.address) {
                      const newErrors = { ...errors };
                      delete newErrors.address;
                      setErrors(newErrors);
                    }
                  }}
                  placeholder="Street address, apartment, building"
                  className={errors.address ? "border-red-500" : ""}
                />
                {errors.address && <p className="text-sm text-red-500 mt-1">{errors.address}</p>}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label htmlFor="state">State *</Label>
                  <Select 
                    value={addr.state} 
                    onValueChange={(value) => { 
                      setAddr({ ...addr, state: value, city: "" });
                      if (errors.state) {
                        const newErrors = { ...errors };
                        delete newErrors.state;
                        setErrors(newErrors);
                      }
                    }}
                  >
                    <SelectTrigger id="state" className={errors.state ? "border-red-500" : ""}>
                      <SelectValue placeholder="Select State" />
                    </SelectTrigger>
                    <SelectContent>
                      {indianStates.map((state) => (
                        <SelectItem key={state} value={state}>{state}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {errors.state && <p className="text-sm text-red-500 mt-1">{errors.state}</p>}
                </div>
                <div className="grid grid-cols-2 sm:contents gap-3">
                  <div>
                    <Label htmlFor="city">City *</Label>
                    <Select 
                      value={addr.city} 
                      onValueChange={(value) => {
                        setAddr({ ...addr, city: value });
                        if (errors.city) {
                          const newErrors = { ...errors };
                          delete newErrors.city;
                          setErrors(newErrors);
                        }
                      }} 
                      disabled={!addr.state}
                    >
                      <SelectTrigger id="city" className={errors.city ? "border-red-500" : ""}>
                        <SelectValue placeholder="City" />
                      </SelectTrigger>
                      <SelectContent>
                        {addr.state && stateCities[addr.state]?.map((city) => (
                          <SelectItem key={city} value={city}>{city}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.city && <p className="text-sm text-red-500 mt-1">{errors.city}</p>}
                  </div>
                  <div>
                    <Label htmlFor="pincode">Pincode *</Label>
                    <Input 
                      id="pincode" 
                      maxLength={6}
                      value={addr.pincode} 
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, '');
                        setAddr({ ...addr, pincode: value });
                        if (errors.pincode) {
                          const newErrors = { ...errors };
                          delete newErrors.pincode;
                          setErrors(newErrors);
                        }
                      }}
                      placeholder="560001"
                      className={errors.pincode ? "border-red-500" : ""}
                    />
                    {errors.pincode && <p className="text-sm text-red-500 mt-1">{errors.pincode}</p>}
                  </div>
                </div>
              </div>
              </div>
                  <div className="grid grid-cols-2 gap-2.5 mt-4">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full h-10 rounded-xl text-xs font-semibold uppercase tracking-wider"
                      onClick={() => setEditingAddress(false)}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="w-full h-10 rounded-xl text-xs font-semibold uppercase tracking-wider"
                      onClick={() => {
                        if (!validateAllFields()) {
                          toast.error("Please fill all fields correctly");
                          return;
                        }
                        try {
                          localStorage.setItem("saved_shipping_address", JSON.stringify(addr));
                        } catch {
                          // ignore
                        }
                        setEditingAddress(false);
                        toast.success("Delivery address saved");
                      }}
                    >
                      Save &amp; Deliver Here
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Select Payment Method */}
            <div className="space-y-2.5">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-foreground">
                2. Select Payment Method
              </h2>
              <RadioGroup value={pmethod} onValueChange={setPmethod} className="space-y-2.5">
                <label
                  htmlFor="razorpay"
                  className={`flex items-center gap-3 p-3.5 border-2 rounded-2xl bg-card cursor-pointer transition-colors ${
                    pmethod === "razorpay"
                      ? "border-primary shadow-sm"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  <div className="h-10 w-10 rounded-xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                    <Zap className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold">Razorpay Online Payment</p>
                      <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 text-[10px] font-bold uppercase">
                        Official
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">UPI, Cards, NetBanking &amp; Wallets</p>
                  </div>
                  <RadioGroupItem value="razorpay" id="razorpay" />
                </label>

                <label
                  htmlFor="cod"
                  className={`flex items-center gap-3 p-3.5 border-2 rounded-2xl bg-card cursor-pointer transition-colors ${
                    pmethod === "cod"
                      ? "border-primary shadow-sm"
                      : "border-border hover:border-primary/40"
                  }`}
                >
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                    <Banknote className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">Cash on Delivery (COD)</p>
                    <p className="text-xs text-muted-foreground">Pay in cash upon doorstep delivery</p>
                  </div>
                  <RadioGroupItem value="cod" id="cod" />
                </label>
              </RadioGroup>
            </div>
          </div>

          {/* 3. Order Bill Details */}
          <div>
            <div className="bg-card rounded-2xl border p-4 sm:p-6 shadow-sm lg:sticky lg:top-24">
              <h2 className="font-serif text-base sm:text-lg font-bold mb-3.5">Order Bill Details</h2>
              <div className="space-y-2.5 mb-4 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Items Subtotal ({totalUnits})</span>
                  <span className="font-semibold">₹{subtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Delivery &amp; Handling</span>
                  <span className="font-semibold text-green-700">{shipping === 0 ? "FREE" : `₹${shipping.toLocaleString()}`}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Taxes &amp; Duties</span>
                  <span className="font-semibold">₹{tax.toLocaleString()}</span>
                </div>
                <Separator />
                <div className="flex items-baseline justify-between pt-1">
                  <span className="font-bold text-sm sm:text-base">Total Payable Amount:</span>
                  <span className="font-serif text-xl sm:text-2xl font-bold text-primary">₹{total.toLocaleString()}</span>
                </div>
              </div>
              <Button size="lg" className="w-full h-11 rounded-xl uppercase tracking-wider text-xs sm:text-sm font-semibold" onClick={async () => {
              // Validate all fields before proceeding
              if (!validateAllFields()) {
                setEditingAddress(true);
                toast.error("Please complete your delivery address");
                return;
              }
              
              if (items.length === 0) {
                toast.error("Your cart is empty");
                return;
              }
              
              if (pmethod === "razorpay") {
                const loaded = await loadRazorpayScript();
                if (!loaded) {
                  toast.error("Unable to reach Razorpay. Check your internet connection or use Cash on Delivery.");
                  return;
                }
                // Handle Razorpay payment
                try {
                  // Create Razorpay order
                  const orderRes = await authFetch("/api/payments/create-order", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      amount: total,
                      currency: "INR",
                      receipt: `receipt_${Date.now()}`,
                    }),
                  });

                  if (!orderRes.ok) {
                    const errorData = await orderRes.json();
                    toast.error(errorData.error || "Failed to create payment order");
                    return;
                  }

                  const orderData = await orderRes.json();

                  // Save checkout data first
                  await authFetch("/api/checkout", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ address: addr, payment: pmethod, subtotal, shipping, tax, total }),
                  });

                  // Get Razorpay key from backend (for security, key should come from backend)
                  // For now, we'll fetch it from env. In production, get it from backend API
                  const razorpayKeyRes = await authFetch("/api/payments/get-key");
                  let razorpayKey = "";
                  if (razorpayKeyRes.ok) {
                    const keyData = await razorpayKeyRes.json();
                    razorpayKey = keyData.key_id;
                  } else {
                    razorpayKey = import.meta.env.VITE_RAZORPAY_KEY_ID || "";
                  }

                  if (!razorpayKey) {
                    toast.error("Razorpay key not configured");
                    return;
                  }

                  // Initialize Razorpay checkout
                  const options = {
                    key: razorpayKey,
                    amount: orderData.amount,
                    currency: orderData.currency,
                    name: "Saree Elegance",
                    description: "Order Payment",
                    order_id: orderData.id,
                    handler: async function (response: any) {
                      // Verify payment
                      const verifyRes = await authFetch("/api/payments/verify-payment", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          razorpay_order_id: response.razorpay_order_id,
                          razorpay_payment_id: response.razorpay_payment_id,
                          razorpay_signature: response.razorpay_signature,
                        }),
                      });

                      if (verifyRes.ok) {
                        const verifyData = await verifyRes.json();
                        if (verifyData.success) {
                          // Create order
                          const o = await authFetch("/api/orders", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              payment_id: verifyData.payment_id,
                              payment_method: "razorpay",
                            }),
                          });
                          if (o.ok) {
                            try {
                              await authFetch("/api/cart?all=1", { method: "DELETE" });
                            } catch {
                              void 0;
                            }
                            toast.success("Payment successful! Order placed.");
                            navigate("/account?tab=orders");
                          }
                        } else {
                          toast.error("Payment verification failed");
                        }
                      } else {
                        toast.error("Payment verification failed");
                      }
                    },
                    prefill: {
                      name: `${addr.first} ${addr.last}`,
                      email: addr.email,
                      contact: addr.phone,
                    },
                    theme: {
                      color: "#000000",
                    },
                    modal: {
                      ondismiss: function () {
                        toast.error("Payment cancelled");
                      },
                    },
                  };

                  const razorpay = new (window as any).Razorpay(options);
                  razorpay.open();
                } catch (e) {
                  console.error("Razorpay error:", e);
                  toast.error("Failed to process payment");
                }
              } else {
                // Cash on Delivery
                const res = await authFetch("/api/checkout", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ address: addr, payment: pmethod, subtotal, shipping, tax, total }),
                });
                if (res.ok) {
                  const o = await authFetch("/api/orders", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({}),
                  });
                  if (o.ok) {
                    try {
                      await authFetch("/api/cart?all=1", { method: "DELETE" });
                    } catch {
                      void 0;
                    }
                    navigate("/account?tab=orders");
                  }
                }
              }
            }}>
              {pmethod === "razorpay" ? "Pay with Razorpay" : "Place Order"}
              <ChevronRight className="h-4 w-4 ml-1.5" />
            </Button>
            <p className="text-xs text-muted-foreground text-center mt-4">By placing your order, you agree to our Terms & Conditions</p>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
};

export default Checkout;
