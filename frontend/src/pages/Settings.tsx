import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronRight, Lock, Mail, ShieldCheck } from "lucide-react";
import { AccountSidebar } from "@/components/AccountSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { apiBase, authFetch, getEmail, getRole, setToken } from "@/lib/auth";
import { isValidEmailFormat } from "@/lib/validation";

const SettingsPage = () => {
  const navigate = useNavigate();
  const role = getRole();
  const [currentEmail, setCurrentEmail] = useState<string>(() => getEmail() || "");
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

  useEffect(() => {
    authFetch(`${apiBase}/api/auth/me`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user?.email) {
          setCurrentEmail(data.user.email);
        }
      })
      .catch(() => {});
  }, []);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordForm.currentPassword || !passwordForm.newPassword) {
      toast.error("Please fill in current and new password");
      return;
    }
    if (
      passwordForm.newPassword.length < 8 ||
      passwordForm.newPassword.length > 18 ||
      /\s/.test(passwordForm.newPassword)
    ) {
      toast.error("New password must be 8–18 characters with no spaces");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error("New passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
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
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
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
        setCurrentEmail(newEmail);
        setEmailForm({ newEmail: "", password: "" });
        toast.success("Email updated successfully");
      }
    } catch {
      toast.error("Unable to connect to server");
    } finally {
      setSavingEmail(false);
    }
  };

  return (
    <div className="px-3 sm:px-4 md:px-8 py-4 md:py-4 md:flex md:flex-col">
      <div className="w-full md:flex-1 md:grid md:grid-cols-[300px_minmax(0,1fr)] md:gap-5 md:items-stretch">
        <AccountSidebar active="settings" />

        <div className="min-w-0 space-y-4">
          <div className="md:hidden">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/account"))}
              className="-ml-2 text-muted-foreground hover:text-foreground hover:bg-primary/10"
            >
              <ArrowLeft className="h-4 w-4 mr-1.5" />
              Back
            </Button>
          </div>

          <div>
            <h1 className="font-serif text-2xl md:text-3xl font-bold uppercase tracking-wide">
              Account Settings
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Manage your password, email address, and store policies
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Change Password */}
            <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="font-serif text-lg font-bold">Change Password</h2>
                  <p className="text-xs text-muted-foreground">8–18 characters, no spaces</p>
                </div>
              </div>
              <form className="space-y-3" onSubmit={handlePasswordSubmit}>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Current Password
                  </label>
                  <Input
                    type="password"
                    value={passwordForm.currentPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                    }
                    placeholder="Enter current password"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">New Password</label>
                  <Input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                    }
                    placeholder="8–18 characters"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Confirm New Password
                  </label>
                  <Input
                    type="password"
                    value={passwordForm.confirmPassword}
                    onChange={(e) =>
                      setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                    }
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
                  <h2 className="font-serif text-lg font-bold">Change Email Address</h2>
                  <p className="text-xs text-muted-foreground">
                    Current: {currentEmail || "—"}
                  </p>
                </div>
              </div>
              <form className="space-y-3" onSubmit={handleEmailSubmit}>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    New Email Address
                  </label>
                  <Input
                    type="email"
                    value={emailForm.newEmail}
                    onChange={(e) => setEmailForm({ ...emailForm, newEmail: e.target.value })}
                    placeholder="Enter new email"
                    className="mt-1"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-muted-foreground">
                    Current Password
                  </label>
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
            <h2 className="font-serif text-lg font-bold">Policies &amp; Support</h2>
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
      </div>
    </div>
  );
};

export default SettingsPage;

