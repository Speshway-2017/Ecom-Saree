import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, getRole } from "@/lib/auth";
import { isSafeRelativePath } from "@/lib/utils";
import { normalizeEmail, isValidEmailFormat, filterEmailInput, filterPasswordInput } from "@/lib/validation";
import { Eye, EyeOff, Lock, User } from "lucide-react";
import heroSaree from "@/assets/hero-saree-1.jpg";

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const registered = new URLSearchParams(location.search).get("registered") === "1";

  const handleLogin = async () => {
    setError(null);
    setEmailError(null);
    const raw = email.trim();
    const isEmailInput = raw.includes("@");
    const normalizedEmail = isEmailInput ? normalizeEmail(raw) : "";
    const digits = raw.replace(/\D/g, "");
    const normalizedPhone = digits.length > 10 ? digits.slice(-10) : digits;

    if (isEmailInput) {
      if (!normalizedEmail || !isValidEmailFormat(normalizedEmail)) {
        setEmailError("Please enter a valid email (letters, numbers, @ and . only)");
        return;
      }
    } else if (!/^[6789]\d{9}$/.test(normalizedPhone)) {
      setEmailError("Please enter a valid email or 10-digit mobile number");
      return;
    }

    setSubmitting(true);
    try {
      await login(
        isEmailInput
          ? { email: normalizedEmail, password }
          : { email: normalizedPhone, phone: normalizedPhone, password }
      );
      const role = getRole();
      const params = new URLSearchParams(location.search);
      const redirect = params.get("redirect");
      if (role === "admin") navigate("/admin", { replace: true });
      else if (isSafeRelativePath(redirect)) navigate(redirect!);
      else navigate("/");
    } catch (e) {
      if (e instanceof TypeError) {
        setError("Backend is not connected");
        return;
      }
      const msg = e instanceof Error ? e.message : "LOGIN_FAILED";
      if (msg === "INVALID_CREDENTIALS") setError("Wrong credentials");
      else setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const goToRegister = () => {
    const params = new URLSearchParams(location.search);
    const redirect = params.get("redirect");
    navigate(redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : "/register");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleLogin();
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-6 md:p-0">
      <div className="max-w-4xl md:max-w-none w-full mx-auto grid grid-cols-1 md:grid-cols-2 md:min-h-[calc(100vh-4rem)] rounded-3xl md:rounded-none overflow-hidden border md:border-0 bg-card shadow-lg md:shadow-none">
        {/* Left Editorial Showcase (Desktop) */}
        <div className="relative hidden md:flex flex-col justify-end p-10 text-white min-h-[calc(100vh-4rem)]">
          <img
            src={heroSaree}
            alt="Savitri Sarees Handloom"
            className="absolute inset-0 h-full w-full object-cover object-[65%_20%]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-black/25" />
          <div className="relative z-10 space-y-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-secondary font-semibold">
              Handcrafted Heritage
            </p>
            <h2 className="font-serif text-3xl font-bold leading-tight">
              Timeless Silk &amp; Handloom Elegance
            </h2>
            <p className="text-sm text-white/85">
              Sign in to track your orders, manage your wishlist, and enjoy seamless checkout.
            </p>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="p-6 sm:p-7 md:p-12 flex flex-col justify-center">
          <div className="w-full max-w-md mx-auto space-y-5">
            <div className="space-y-1.5">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-foreground">
              Welcome Back
            </h1>
            <p className="text-sm text-muted-foreground">
              Sign in to your Savitri Sarees account
            </p>
          </div>

          {registered && (
            <p className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl px-3.5 py-2.5">
              Account created. Please sign in.
            </p>
          )}
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 border border-destructive/30 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleLogin();
            }}
            className="space-y-4"
          >
            <div>
              <Label htmlFor="email" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Email or Mobile Number
              </Label>
              <div className="relative mt-1.5">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                <Input
                  id="email"
                  type="text"
                  value={email}
                  onChange={(e) => {
                    setEmail(filterEmailInput(e.target.value));
                    if (emailError) setEmailError(null);
                  }}
                  onKeyDown={handleKeyDown}
                  autoComplete="username"
                  placeholder="Email or 10-digit mobile number"
                  className={`pl-10 h-11 rounded-xl bg-background ${emailError ? "border-red-500" : ""}`}
                />
              </div>
              {emailError && <p className="text-xs text-destructive mt-1">{emailError}</p>}
            </div>

            <div>
              <Label htmlFor="password" className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Password
              </Label>
              <div className="relative mt-1.5">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-primary" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(filterPasswordInput(e.target.value))}
                  maxLength={18}
                  onKeyDown={handleKeyDown}
                  className="pl-10 pr-10 h-11 rounded-xl bg-background"
                  autoComplete="current-password"
                  placeholder="Password (8–18 characters, no spaces)"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="text-right">
              <Link to="/forgot-password" className="text-sm font-medium text-primary hover:underline">
                Forgot Password?
              </Link>
            </div>

            <Button type="submit" disabled={submitting} className="w-full h-11 rounded-xl font-semibold">
              {submitting ? "Signing In..." : "Sign In"}
            </Button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t" />
              <span className="mx-3 text-[11px] font-semibold uppercase text-muted-foreground">OR</span>
              <div className="flex-grow border-t" />
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={goToRegister}
              className="w-full h-11 rounded-xl font-semibold"
            >
              Create an Account
            </Button>
          </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
