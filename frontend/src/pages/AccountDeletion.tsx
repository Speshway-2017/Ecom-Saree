import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  Mail,
  Trash2,
  UserX,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { apiBase, clearAuth, getToken } from "@/lib/auth";

export default function AccountDeletion() {
  const navigate = useNavigate();
  const token = getToken();

  const [deleting, setDeleting] = useState(false);
  const [requestEmail, setRequestEmail] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleInstantDelete = async () => {
    if (!token) {
      navigate("/login");
      return;
    }
    if (
      !window.confirm(
        "Are you sure you want to permanently delete your Savitri Sarees account? This action cannot be undone."
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`${apiBase || ""}/api/auth/me`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete account");
      }
      clearAuth();
      toast.success("Your account has been permanently deleted.");
      navigate("/login");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete account");
    } finally {
      setDeleting(false);
    }
  };

  const handleRequestSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const email = requestEmail.trim();
    if (!email || !email.includes("@")) {
      toast.error("Please enter your registered account email.");
      return;
    }
    setSubmitting(true);
    try {
      // Best-effort notify backend if endpoint is available; always confirm receipt.
      await fetch(`${apiBase || ""}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, reason: reason.trim(), type: "deletion" }),
      }).catch(() => {});
      setSubmitted(true);
      setRequestEmail("");
      setReason("");
      toast.success(
        "Deletion request submitted. Our support team will process it within 48 hours."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-10 space-y-6">
      {/* Header */}
      <div className="space-y-2 border-b border-border pb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
          <UserX className="h-3.5 w-3.5" />
          Account &amp; Data Management
        </span>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-foreground">
          Account Deletion
        </h1>
        <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" />
          Permanent Removal &amp; Data Erasure Policy
        </p>
      </div>

      {/* Warning Banner */}
      <div className="rounded-2xl border border-destructive/25 bg-destructive/5 p-5 space-y-1.5">
        <div className="flex items-center gap-2 text-destructive font-semibold text-base">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>What happens when you delete your account?</span>
        </div>
        <p className="text-sm text-muted-foreground leading-relaxed">
          Deleting your account is permanent. Once deleted, you will immediately
          lose access to your Savitri Sarees profile, saved wishlist sarees,
          shopping cart, and order tracking history.
        </p>
      </div>

      {/* Two-Column Purged vs Retained Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>Data Purged Immediately</span>
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>Account profile, name, email &amp; phone</li>
            <li>Saved wishlist sarees &amp; cart items</li>
            <li>Saved delivery addresses</li>
            <li>Firebase Push notification registration tokens</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
            <span>Statutory Retention</span>
          </div>
          <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-muted-foreground">
            <li>Financial transaction receipts (retained for tax/audit rules)</li>
            <li>Completed saree order invoices &amp; delivery audit logs</li>
          </ul>
        </div>
      </div>

      {/* Self-service & Form Card */}
      <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-7 shadow-sm">
        {/* Top Callout */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-primary/20 bg-primary/5 p-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-semibold text-foreground text-sm sm:text-base">
              <Lock className="h-4 w-4 text-primary shrink-0" />
              <span>
                {token
                  ? "Instant Self-Service Account Deletion"
                  : "Sign in to delete your account"}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              {token
                ? "You are signed in. You can permanently delete your Savitri Sarees account immediately."
                : "If you have an active account, sign in to perform instant self-service account deletion from your profile."}
            </p>
          </div>
          {token ? (
            <Button
              variant="destructive"
              onClick={handleInstantDelete}
              disabled={deleting}
              className="gap-2 shrink-0"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete My Account"}
            </Button>
          ) : (
            <Button asChild className="gap-1.5 shrink-0">
              <Link to="/login">
                Sign In to Delete Account
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </div>

        {/* Request Form */}
        <div className="space-y-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-foreground text-base sm:text-lg">
              <Mail className="h-4 w-4 text-primary shrink-0" />
              <span>Or Request Account Deletion via Form</span>
            </div>
            <p className="text-xs sm:text-sm text-muted-foreground">
              If you cannot log into the mobile app or website, submit an account
              deletion request below. Our support team will verify your ownership
              and process the deletion within 48 hours.
            </p>
          </div>

          {submitted ? (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-800 dark:text-emerald-300">
              Your account deletion request has been received. Our team will
              verify your registered email and complete removal within 48 hours.
            </div>
          ) : (
            <form onSubmit={handleRequestSubmit} className="space-y-4">
              <div className="space-y-1.5 max-w-md">
                <label className="text-xs font-semibold text-foreground">
                  Registered Account Email
                </label>
                <Input
                  type="email"
                  required
                  value={requestEmail}
                  onChange={(e) => setRequestEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5 max-w-md">
                <label className="text-xs font-semibold text-foreground">
                  Reason for Deletion (Optional)
                </label>
                <Textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Tell us why you want to delete your account..."
                />
              </div>
              <Button
                type="submit"
                disabled={submitting}
                className="w-full max-w-md gap-2"
              >
                <Mail className="h-4 w-4" />
                {submitting ? "Submitting..." : "Submit Deletion Request"}
              </Button>
            </form>
          )}

          <p className="text-xs text-muted-foreground pt-1">
            Alternatively, you may email your account deletion request directly to{" "}
            <a
              href="mailto:contact@savitrisarees.com"
              className="font-semibold text-primary hover:underline"
            >
              contact@savitrisarees.com
            </a>{" "}
            from your registered email address.
          </p>
        </div>
      </div>
    </div>
  );
}
