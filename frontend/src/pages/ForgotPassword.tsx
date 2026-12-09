import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiBase } from "@/lib/auth";
import { sanitizeUrl } from "@/lib/utils";
import { normalizeEmail, isValidEmailFormat, filterEmailInput } from "@/lib/validation";
import { toast } from "@/components/ui/sonner";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [resetLink, setResetLink] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setResetLink(null);
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail || !isValidEmailFormat(normalizedEmail)) {
      setEmailError("Please enter a valid email (letters, numbers, @ and . only)");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: normalizedEmail }),
      });

      const data = await res.json();
      if (res.ok) {
        setSent(true);
        if (data.resetLink) {
          setResetLink(data.resetLink);
          toast.info("Email not configured. Use the link below to reset your password.");
        } else {
          toast.success("Password reset link sent to your email");
        }
      } else {
        toast.error(data.error || "Failed to send reset email");
      }
    } catch (e) {
      toast.error("Failed to send reset email");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="container px-4 py-8">
        <div className="max-w-md mx-auto bg-card rounded-lg p-6 space-y-4 text-center">
          <h1 className="font-serif text-3xl font-bold">Check Your Email</h1>
          {resetLink ? (
            <>
              <p className="text-muted-foreground">
                Password reset emails are not configured on this server. Use the link below to reset your password (valid 1 hour).
              </p>
              <a href={sanitizeUrl(resetLink)} className="block">
                <Button className="w-full">Reset Password (use this link)</Button>
              </a>
              <p className="text-xs text-muted-foreground">
                To receive reset links by email, configure SMTP in backend/.env (SMTP_HOST, SMTP_USER, SMTP_PASS).
              </p>
            </>
          ) : (
            <>
              <p className="text-muted-foreground">
                If an account exists with <strong>{email}</strong>, we've sent a password reset link.
              </p>
              <p className="text-sm text-muted-foreground">
                Please check your email and click the link to reset your password. The link will expire in 1 hour. Check your spam folder if you don't see it.
              </p>
            </>
          )}
          <Link to="/login">
            <Button variant="outline" className="w-full">Back to Login</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container px-4 py-8">
      <div className="max-w-md mx-auto bg-card rounded-lg p-6 space-y-4">
        <h1 className="font-serif text-3xl font-bold">Forgot Password</h1>
        <p className="text-muted-foreground">
          Enter your email address and we'll send you a link to reset your password.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(filterEmailInput(e.target.value));
                if (emailError) setEmailError(null);
              }}
              placeholder="Enter Your Email"
              required
              className={emailError ? "border-red-500" : ""}
            />
            {emailError && <p className="text-sm text-destructive mt-1">{emailError}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? "Sending..." : "Send Reset Link"}
          </Button>
        </form>
        <div className="text-center">
          <Link to="/login" className="text-sm text-primary hover:underline">
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
