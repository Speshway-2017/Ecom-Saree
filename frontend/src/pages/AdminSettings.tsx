import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { authFetch, getRole, getToken, getEmail, setToken, clearAuth } from "@/lib/auth";
import { toast } from "@/components/ui/sonner";
import { X, Plus, Trash2, Eye, EyeOff, Upload } from "lucide-react";
import { indianStates, stateCities } from "@/data/indianStatesCities";
import { countryCodes, parseWhatsAppNumber } from "@/data/countryCodes";
import { isValidPassword, filterPasswordInput, filterEmailInput, isValidEmailFormat, normalizeEmail, EMAIL_MAX_LENGTH } from "@/lib/validation";

const AdminSettings = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [role, setRole] = useState<string | null>(getRole());
  const [isChecking, setIsChecking] = useState(true);
  const [settings, setSettings] = useState({
    siteTitle: "",
    logoUrl: "",
    faviconUrl: "",
    description: "",
    whatsappNumber: "",
    socialLinks: [
      { name: "Instagram", url: "" },
      { name: "Facebook", url: "" },
    ],
    shippingCharges: [] as Array<{ state: string; city: string; charge: number }>,
    taxPercent: 0,
  });
  const [loading, setLoading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [selectedState, setSelectedState] = useState("");
  const [selectedCity, setSelectedCity] = useState("");
  const [shippingCharge, setShippingCharge] = useState("");
  const [applyToAllCities, setApplyToAllCities] = useState(false);
  const [whatsappCountryCode, setWhatsappCountryCode] = useState("91");
  const [whatsappMobile, setWhatsappMobile] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [newEmailError, setNewEmailError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const token = getToken();
      if (!token) {
        navigate("/login");
        return;
      }
      
      try {
        const res = await authFetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          const backendRole = data.role || data.user?.role || null;
          if (backendRole && backendRole !== "undefined") {
            if (backendRole !== role) {
              localStorage.setItem("auth_role", backendRole);
              setRole(backendRole);
            }
            if (backendRole !== "admin") {
              navigate("/login");
              return;
            }
          } else {
            if (role !== "admin") {
              navigate("/login");
              return;
            }
          }
        } else {
          if (role !== "admin") {
            navigate("/login");
            return;
          }
        }
      } catch (e) {
        if (role !== "admin") {
          navigate("/login");
          return;
        }
      }
      setIsChecking(false);
    })();
  }, [navigate, role]);

  useEffect(() => {
    if (!isChecking && role === "admin") {
      loadSettings();
    }
  }, [isChecking, role]);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const res = await authFetch("/api/settings");
      if (res.ok) {
        const data = await res.json();
        // Ensure socialLinks exists and has at least Instagram and Facebook
        if (!data.socialLinks || !Array.isArray(data.socialLinks)) {
          data.socialLinks = [
            { name: "Instagram", url: data.instagramUrl || "" },
            { name: "Facebook", url: data.facebookUrl || "" },
          ];
        }
        // Ensure shippingCharges exists
        if (!data.shippingCharges || !Array.isArray(data.shippingCharges)) {
          data.shippingCharges = [];
        }
        if (data.taxPercent == null || typeof data.taxPercent !== "number") {
          data.taxPercent = 0;
        }
        setSettings(data);
        const parsed = parseWhatsAppNumber(data.whatsappNumber || "");
        setWhatsappCountryCode(parsed.countryCode);
        setWhatsappMobile(parsed.mobile);
      }
    } catch (e) {
      // Settings might not exist yet, that's okay
    } finally {
      setLoading(false);
    }
  };

  const saveSettings = async () => {
    try {
      setLoading(true);
      // Filter out empty social links before saving
      const combinedWhatsApp = whatsappCountryCode + (whatsappMobile || "").replace(/\D/g, "");
      const cleanedSettings = {
        ...settings,
        whatsappNumber: combinedWhatsApp,
        socialLinks: (settings.socialLinks || []).filter(link => link.name && link.url),
      };
      const res = await authFetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cleanedSettings),
      });
      if (res.ok) {
        toast.success("Settings saved successfully");
        // Invalidate settings query to refresh footer
        qc.invalidateQueries({ queryKey: ["settings"] });
      } else {
        toast.error("Failed to save settings");
      }
    } catch (e) {
      toast.error("Failed to save settings");
    } finally {
      setLoading(false);
    }
  };

  if (isChecking) {
    return (
      <div className="container px-4 py-16 text-center">
        <p>Verifying admin access...</p>
      </div>
    );
  }

  if (role !== "admin" || !getToken()) {
    return (
      <div className="container px-4 py-16 text-center">
        <p>Unauthorized. Redirecting...</p>
      </div>
    );
  }

  return (
    <div className="container px-4 py-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
          <h1 className="font-serif text-3xl md:text-4xl font-bold">Gallery &amp; Settings</h1>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={() => navigate("/admin/settings")}>
              Site Settings
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/admin/gallery")}>
              Image Gallery
            </Button>
          </div>
        </div>

        <div className="bg-card rounded-lg p-6 space-y-6">
          <div>
            <h2 className="text-xl font-semibold mb-4">General Settings</h2>
            <div className="space-y-4">
              <div>
                <Label htmlFor="site-title">Site Title</Label>
                <p id="site-title" className="py-2 px-3 rounded-md border bg-muted/50 text-foreground">
                  {settings.siteTitle || "—"}
                </p>
              </div>
              <div>
                <Label htmlFor="description">Site Description</Label>
                <p id="description" className="py-2 px-3 rounded-md border bg-muted/50 text-foreground min-h-[4.5rem]">
                  {settings.description?.trim() || "—"}
                </p>
              </div>
            </div>
          </div>

          <div className="border-t pt-6">
            <h2 className="text-xl font-semibold mb-4">Branding</h2>
            <div className="space-y-4">
              <div>
                <Label>Site Logo</Label>
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  <div className="h-16 w-16 rounded-xl border bg-[#fbf6ee] overflow-hidden flex items-center justify-center shrink-0 shadow-sm">
                    <img
                      src={settings.logoUrl?.trim() || "/images/savitri-logo.jpg"}
                      alt="Site Logo Preview"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div className="flex flex-col gap-2 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (!file) return;
                          if (!file.type.startsWith("image/")) {
                            toast.error("Please select an image file");
                            return;
                          }
                          setUploadingLogo(true);
                          try {
                            const fd = new FormData();
                            fd.append("files", file);
                            const res = await authFetch("/api/upload", { method: "POST", body: fd });
                            if (res.ok) {
                              const data = await res.json();
                              const url = (data.urls || [])[0];
                              if (url) {
                                setSettings((s) => ({ ...s, logoUrl: url }));
                                toast.success("Logo uploaded. Click Save Settings to apply.");
                                return;
                              }
                            }
                            toast.error("Failed to upload logo");
                          } catch {
                            toast.error("Failed to upload logo");
                          } finally {
                            setUploadingLogo(false);
                          }
                        }}
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={uploadingLogo}
                        onClick={() => logoInputRef.current?.click()}
                        className="gap-1.5"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {uploadingLogo ? "Uploading..." : "Upload Logo"}
                      </Button>
                      {settings.logoUrl?.trim() && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSettings((s) => ({ ...s, logoUrl: "" }))}
                        >
                          Reset to Default
                        </Button>
                      )}
                    </div>
                    <Input
                      id="logo-url"
                      value={settings.logoUrl || ""}
                      onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                      placeholder="Or paste logo image URL (https://...)"
                    />
                  </div>
                </div>
              </div>
              <div>
                <Label htmlFor="favicon-url">Favicon URL</Label>
                <Input
                  id="favicon-url"
                  value={settings.faviconUrl}
                  onChange={(e) => setSettings({ ...settings, faviconUrl: e.target.value })}
                  placeholder="https://example.com/favicon.ico"
                />
              </div>
            </div>
          </div>

          <div className="border-t pt-6">
            <h2 className="text-xl font-semibold mb-4">WhatsApp</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Add your WhatsApp number to enable a floating WhatsApp button on the website. Select your country and enter your mobile number (up to 10 digits).
            </p>
            <div className="flex gap-2">
              <div className="w-48 shrink-0">
                <Label htmlFor="whatsapp-country">Country</Label>
                <Select
                  value={whatsappCountryCode}
                  onValueChange={(v) => setWhatsappCountryCode(v)}
                >
                  <SelectTrigger id="whatsapp-country">
                    <SelectValue placeholder="Country" />
                  </SelectTrigger>
                  <SelectContent>
                    {countryCodes.map((c) => (
                      <SelectItem key={`${c.code}-${c.name}`} value={c.code}>
                        {c.name} (+{c.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-0">
                <Label htmlFor="whatsapp-mobile">Mobile Number</Label>
                <Input
                  id="whatsapp-mobile"
                  type="tel"
                  inputMode="numeric"
                  value={whatsappMobile}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/\D/g, "").slice(0, 10);
                    setWhatsappMobile(cleaned);
                  }}
                  placeholder="9876543210"
                  maxLength={10}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Up to 10 digits. Example: 9876543210 for India (+91)
            </p>
          </div>

          <div className="border-t pt-6">
            <h2 className="text-xl font-semibold mb-4">Social Media Links</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Manage social media links that appear in the footer. These will be displayed in the "Follow Us" section.
            </p>
            <div className="space-y-4">
              {settings.socialLinks?.map((link, index) => (
                <div key={index} className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Label htmlFor={`social-name-${index}`}>Platform Name</Label>
                    <Input
                      id={`social-name-${index}`}
                      value={link.name}
                      onChange={(e) => {
                        const newLinks = [...(settings.socialLinks || [])];
                        newLinks[index] = { ...newLinks[index], name: e.target.value };
                        setSettings({ ...settings, socialLinks: newLinks });
                      }}
                      placeholder="Instagram"
                    />
                  </div>
                  <div className="flex-1">
                    <Label htmlFor={`social-url-${index}`}>URL</Label>
                    <Input
                      id={`social-url-${index}`}
                      type="url"
                      value={link.url}
                      onChange={(e) => {
                        const newLinks = [...(settings.socialLinks || [])];
                        newLinks[index] = { ...newLinks[index], url: e.target.value };
                        setSettings({ ...settings, socialLinks: newLinks });
                      }}
                      placeholder="https://instagram.com/yourprofile"
                    />
                  </div>
                  {settings.socialLinks && settings.socialLinks.length > 1 && (
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        const newLinks = settings.socialLinks.filter((_, i) => i !== index);
                        setSettings({ ...settings, socialLinks: newLinks });
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              ))}
              <Button
                variant="outline"
                onClick={() => {
                  const newLinks = [...(settings.socialLinks || []), { name: "", url: "" }];
                  setSettings({ ...settings, socialLinks: newLinks });
                }}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Social Link
              </Button>
            </div>
          </div>

          <div className="border-t pt-6">
            <h2 className="text-xl font-semibold mb-4">Shipping Charges</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Set shipping charges for different states and cities. Charges are in ₹ (Indian Rupees). You can set a charge for all cities in a state or for specific cities.
            </p>
            
            <div className="mb-6">
              <div className="mb-4">
                <Label htmlFor="tax-percent">Tax (%)</Label>
                <Input
                  id="tax-percent"
                  type="tel"
                  inputMode="numeric"
                  value={settings.taxPercent ?? ""}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, "").slice(0, 3);
                    const num = val === "" ? 0 : parseInt(val, 10);
                    setSettings({ ...settings, taxPercent: val === "" ? 0 : Math.min(100, num) });
                  }}
                  placeholder="0"
                  className="max-w-[120px]"
                />
                <p className="text-xs text-muted-foreground mt-1">Tax percentage applied to order subtotal (e.g., 18 for 18% GST)</p>
              </div>
            </div>
            
            <div className="space-y-4 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>State</Label>
                  <Select value={selectedState} onValueChange={(value) => { setSelectedState(value); setSelectedCity(""); setApplyToAllCities(false); }}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select State" />
                    </SelectTrigger>
                    <SelectContent>
                      {indianStates.map((state) => (
                        <SelectItem key={state} value={state}>{state}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>City</Label>
                  <Select 
                    value={selectedCity} 
                    onValueChange={(value) => {
                      setSelectedCity(value);
                      setApplyToAllCities(value === "ALL");
                    }} 
                    disabled={!selectedState || applyToAllCities}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={applyToAllCities ? "All Cities" : "Select City"} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">All Cities in {selectedState}</SelectItem>
                      {selectedState && stateCities[selectedState]?.map((city) => (
                        <SelectItem key={city} value={city}>{city}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Shipping Charge (₹)</Label>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    value={shippingCharge}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                      setShippingCharge(digits);
                    }}
                    placeholder="0"
                    maxLength={4}
                  />
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="apply-all-cities"
                  checked={applyToAllCities}
                  onChange={(e) => {
                    setApplyToAllCities(e.target.checked);
                    if (e.target.checked) {
                      setSelectedCity("ALL");
                    } else {
                      setSelectedCity("");
                    }
                  }}
                  className="h-4 w-4"
                />
                <Label htmlFor="apply-all-cities" className="cursor-pointer">
                  Apply to all cities in {selectedState || "selected state"}
                </Label>
              </div>
              <Button
                variant="outline"
                onClick={() => {
                  if (!selectedState || !shippingCharge) {
                    toast.error("Please select state and enter shipping charge");
                    return;
                  }
                  if (!applyToAllCities && !selectedCity) {
                    toast.error("Please select a city or check 'Apply to all cities'");
                    return;
                  }
                  const charge = parseFloat(shippingCharge);
                  if (isNaN(charge) || charge < 0 || charge > 9999) {
                    toast.error("Please enter a valid shipping charge (0–9999)");
                    return;
                  }
                  
                  const cityValue = applyToAllCities ? "ALL" : selectedCity;
                  
                  // Check if entry already exists
                  const existingIndex = settings.shippingCharges.findIndex(
                    (sc) => sc.state === selectedState && sc.city === cityValue
                  );
                  const newCharges = [...(settings.shippingCharges || [])];
                  
                  if (existingIndex >= 0) {
                    newCharges[existingIndex] = { state: selectedState, city: cityValue, charge };
                    toast.success("Shipping charge updated");
                  } else {
                    newCharges.push({ state: selectedState, city: cityValue, charge });
                    toast.success(applyToAllCities ? `Shipping charge added for all cities in ${selectedState}` : "Shipping charge added");
                  }
                  setSettings({ ...settings, shippingCharges: newCharges });
                  setSelectedState("");
                  setSelectedCity("");
                  setShippingCharge("");
                  setApplyToAllCities(false);
                }}
                disabled={!selectedState || !shippingCharge || (!applyToAllCities && !selectedCity)}
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Shipping Charge
              </Button>
            </div>

            {settings.shippingCharges && settings.shippingCharges.length > 0 && (
              <div className="border rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-muted">
                      <tr>
                        <th className="text-left p-3 font-semibold">State</th>
                        <th className="text-left p-3 font-semibold">City</th>
                        <th className="text-right p-3 font-semibold">Charge (₹)</th>
                        <th className="text-center p-3 font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {settings.shippingCharges.map((sc, index) => (
                        <tr key={index} className="border-t">
                          <td className="p-3">{sc.state}</td>
                          <td className="p-3">{sc.city === "ALL" ? <span className="font-semibold text-primary">All Cities</span> : sc.city}</td>
                          <td className="p-3 text-right font-semibold">₹{sc.charge}</td>
                          <td className="p-3 text-center">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                const newCharges = settings.shippingCharges.filter((_, i) => i !== index);
                                setSettings({ ...settings, shippingCharges: newCharges });
                                toast.success("Shipping charge removed");
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div className="border-t pt-6">
            <Button onClick={saveSettings} disabled={loading}>
              {loading ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto mt-10 border-t pt-10">
          <div className="bg-card rounded-lg p-6">
            <h2 className="text-xl font-semibold mb-4">Account Credentials</h2>
            <p className="text-sm text-muted-foreground mb-4">Change your admin login email (ID) and password. Current email: <span className="font-medium text-foreground">{getEmail() || "—"}</span></p>
            <div className="space-y-6">
              <div className="space-y-4 p-4 rounded-lg border bg-muted/30">
                <h3 className="font-medium">Change Email</h3>
                <p className="text-sm text-muted-foreground">You will need to sign in with your new email after changing.</p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="new-email">New Email</Label>
                    <Input
                      id="new-email"
                      type="email"
                      value={newEmail}
                      onChange={(e) => {
                        const v = filterEmailInput(e.target.value).slice(0, EMAIL_MAX_LENGTH);
                        setNewEmail(v);
                        if (newEmailError && v) {
                          setNewEmailError(normalizeEmail(v) && !isValidEmailFormat(v) ? "Invalid format. Use letters, numbers, @ and . only (e.g. name@domain.com)" : null);
                        } else if (!v) {
                          setNewEmailError(null);
                        }
                      }}
                      onBlur={() => {
                        const norm = newEmail.trim().toLowerCase();
                        if (!norm) {
                          setNewEmailError(null);
                          return;
                        }
                        if (!isValidEmailFormat(norm)) {
                          setNewEmailError("Invalid format. Use letters, numbers, @ and . only (e.g. name@domain.com)");
                        } else {
                          setNewEmailError(null);
                        }
                      }}
                      placeholder="newadmin@example.com"
                      maxLength={EMAIL_MAX_LENGTH}
                      className={newEmailError ? "border-destructive" : ""}
                    />
                    <p className="text-xs text-muted-foreground mt-1">
                      Letters, numbers, @ and . only. Max {EMAIL_MAX_LENGTH} characters.
                    </p>
                    {newEmailError && <p className="text-sm text-destructive mt-1">{newEmailError}</p>}
                  </div>
                  <div>
                    <Label htmlFor="email-current-password">Current Password</Label>
                    <div className="relative">
                      <Input
                        id="email-current-password"
                        type={showPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(filterPasswordInput(e.target.value))}
                        placeholder="Enter current password"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    const norm = newEmail.trim().toLowerCase();
                    if (!norm) {
                      setNewEmailError("Email is required");
                      return;
                    }
                    if (!isValidEmailFormat(norm)) {
                      setNewEmailError("Invalid format. Use letters, numbers, @ and . only (e.g. name@domain.com)");
                      toast.error("Please enter a valid email");
                      return;
                    }
                    setNewEmailError(null);
                    if (!currentPassword) {
                      toast.error("Please enter your current password");
                      return;
                    }
                    try {
                      const res = await authFetch("/api/auth/change-email", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ newEmail: norm, password: currentPassword }),
                      });
                      let data: { error?: string; token?: string; user?: { role?: string }; message?: string };
                      try {
                        data = await res.json();
                      } catch {
                        toast.error("Invalid response from server. Please try again.");
                        return;
                      }
                      if (!res.ok) {
                        toast.error(data.error || "Failed to change email");
                        return;
                      }
                      if (data.token && data.user) {
                        setToken(data.token, data.user.role || "admin");
                        toast.success("Email changed. You are now signed in with your new email.");
                        setNewEmail("");
                        setCurrentPassword("");
                        setNewEmailError(null);
                      } else {
                        toast.success(data.message || "Email changed successfully");
                        clearAuth();
                        navigate("/login");
                      }
                    } catch (e) {
                      const msg = e instanceof Error ? e.message : "Failed to change email";
                      toast.error(msg.includes("fetch") || msg.includes("Network") ? "Network error. Check if the backend is running." : msg);
                    }
                  }}
                  disabled={!newEmail.trim() || !currentPassword}
                >
                  Change Email
                </Button>
              </div>
              <div className="space-y-4 p-4 rounded-lg border bg-muted/30">
                <h3 className="font-medium">Change Password</h3>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="curr-password">Current Password</Label>
                    <div className="relative">
                      <Input
                        id="curr-password"
                        type={showPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(filterPasswordInput(e.target.value))}
                        placeholder="Enter current password"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="password-new">New Password</Label>
                    <div className="relative">
                      <Input
                        id="password-new"
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(filterPasswordInput(e.target.value))}
                        placeholder="8–18 characters, no spaces"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        aria-label={showNewPassword ? "Hide password" : "Show password"}
                      >
                        {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <Label htmlFor="password-confirm">Confirm New Password</Label>
                    <div className="relative">
                      <Input
                        id="password-confirm"
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(filterPasswordInput(e.target.value))}
                        placeholder="Re-enter new password"
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0 top-0 h-full px-3"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        aria-label={showConfirmPassword ? "Hide password" : "Show password"}
                      >
                        {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>
                <Button
                  variant="outline"
                  onClick={async () => {
                    if (!currentPassword) {
                      toast.error("Please enter your current password");
                      return;
                    }
                    if (!newPassword) {
                      toast.error("Please enter a new password");
                      return;
                    }
                    if (!isValidPassword(newPassword)) {
                      toast.error("New password must be 8–18 characters with no spaces");
                      return;
                    }
                    if (newPassword !== confirmPassword) {
                      toast.error("New password and confirmation do not match");
                      return;
                    }
                    try {
                      const res = await authFetch("/api/auth/change-password", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ currentPassword, newPassword }),
                      });
                      let data: { error?: string };
                      try {
                        data = await res.json();
                      } catch {
                        toast.error("Invalid response from server. Please try again.");
                        return;
                      }
                      if (!res.ok) {
                        toast.error(data.error || "Failed to change password");
                        return;
                      }
                      toast.success("Password changed successfully");
                      setCurrentPassword("");
                      setNewPassword("");
                      setConfirmPassword("");
                    } catch (e) {
                      const msg = e instanceof Error ? e.message : "Failed to change password";
                      toast.error(msg.includes("fetch") || msg.includes("Network") ? "Network error. Check if the backend is running." : msg);
                    }
                  }}
                  disabled={!currentPassword || !newPassword || !confirmPassword}
                >
                  Change Password
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminSettings;





