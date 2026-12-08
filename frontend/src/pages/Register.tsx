import { useState } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { register, clearAuth } from "@/lib/auth";
import { normalizeEmail, isValidEmailFormat, isValidPassword, validateNameField, filterNameFieldInput, filterEmailInput, filterPasswordInput } from "@/lib/validation";
import { Eye, EyeOff } from "lucide-react";

const Register = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ firstName?: string; lastName?: string; email?: string; password?: string }>({});

  const handleSubmit = async () => {
    setError(null);
    setFieldErrors({});
    const normalizedEmail = normalizeEmail(email);
    const firstNameResult = validateNameField(firstName);
    const lastNameResult = validateNameField(lastName);

    if (!firstName.trim()) {
      setFieldErrors((e) => ({ ...e, firstName: "First name is required" }));
      return;
    }
    if (!firstNameResult.valid) {
      setFieldErrors((e) => ({ ...e, firstName: firstNameResult.error ?? "Invalid first name" }));
      return;
    }
    if (!lastName.trim()) {
      setFieldErrors((e) => ({ ...e, lastName: "Last name is required" }));
      return;
    }
    if (!lastNameResult.valid) {
      setFieldErrors((e) => ({ ...e, lastName: lastNameResult.error ?? "Invalid last name" }));
      return;
    }
    if (!normalizedEmail) {
      setFieldErrors((e) => ({ ...e, email: "Email is required" }));
      return;
    }
    if (!isValidEmailFormat(normalizedEmail)) {
      setFieldErrors((e) => ({ ...e, email: "Please enter a valid email (letters, numbers, @ and . only)" }));
      return;
    }
    if (!password) {
      setFieldErrors((e) => ({ ...e, password: "Password is required" }));
      return;
    }
    if (!isValidPassword(password)) {
      setFieldErrors((e) => ({ ...e, password: "Password must be 8–18 characters with no spaces" }));
      return;
    }

    // Combine first name and last name with a space
    const fullName = [firstNameResult.value, lastNameResult.value].filter(Boolean).join(" ").trim() || undefined;

    try {
      await register({
        name: fullName,
        email: normalizedEmail,
        password,
        ...(inviteCode.trim() ? { inviteCode: inviteCode.trim() } : {}),
      });
      clearAuth();
      const params = new URLSearchParams(location.search);
      const redirect = params.get("redirect");
      navigate(redirect ? `/login?redirect=${encodeURIComponent(redirect)}&registered=1` : "/login?registered=1");
    } catch (e) {
      if (e instanceof TypeError) {
        setError("Backend is not connected");
        return;
      }
      const msg = e instanceof Error ? e.message : "REGISTRATION_FAILED";
      if (msg === "EMAIL_EXISTS") setError("User already exists");
      else setError(msg);
    }
  };

  return (
    <div className="container px-4 py-4 md:min-h-[calc(100vh-4rem)] md:flex md:items-center md:justify-center">
      <div className="w-full max-w-md mx-auto bg-card rounded-xl border border-border/60 shadow-sm p-5 space-y-3">
        <h1 className="font-serif text-2xl font-bold">Register</h1>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <Label htmlFor="firstName">First Name <span className="text-destructive">*</span></Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(e) => {
                const filtered = filterNameFieldInput(e.target.value);
                setFirstName(filtered);
              }}
              placeholder="First Name"
              className={fieldErrors.firstName ? "border-red-500" : ""}
            />
            {fieldErrors.firstName && <p className="text-xs text-destructive mt-1">{fieldErrors.firstName}</p>}
          </div>
          <div>
            <Label htmlFor="lastName">Last Name <span className="text-destructive">*</span></Label>
            <Input
              id="lastName"
              value={lastName}
              onChange={(e) => {
                const filtered = filterNameFieldInput(e.target.value);
                setLastName(filtered);
              }}
              placeholder="Last Name"
              className={fieldErrors.lastName ? "border-red-500" : ""}
            />
            {fieldErrors.lastName && <p className="text-xs text-destructive mt-1">{fieldErrors.lastName}</p>}
          </div>
        </div>
        <div>
          <Label htmlFor="email">Email <span className="text-destructive">*</span></Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(filterEmailInput(e.target.value))}
            placeholder="User@email.com"
            className={fieldErrors.email ? "border-red-500" : ""}
          />
          {fieldErrors.email && <p className="text-sm text-destructive mt-1">{fieldErrors.email}</p>}
        </div>
        <div>
          <Label htmlFor="password">Password <span className="text-destructive">*</span></Label>
          <div className="relative">
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(filterPasswordInput(e.target.value))}
              maxLength={18}
              className={`pr-10 ${fieldErrors.password ? "border-red-500" : ""}`}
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
          {fieldErrors.password && <p className="text-sm text-destructive mt-1">{fieldErrors.password}</p>}
        </div>
        <div>
          <Label htmlFor="inviteCode">Admin Invite Code (Optional)</Label>
          <Input
            id="inviteCode"
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value)}
            placeholder="Enter admin invite code if applicable"
          />
        </div>
        <Button className="w-full" onClick={handleSubmit}>
          Create Account
        </Button>
        <div className="text-center">
          <Link
            to={(() => {
              const params = new URLSearchParams(location.search);
              const redirect = params.get("redirect");
              return redirect ? `/login?redirect=${encodeURIComponent(redirect)}` : "/login";
            })()}
            className="text-sm text-primary hover:underline"
          >
            I already have an account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Register;
