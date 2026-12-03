import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Eye,
    EyeOff,
    Headphones,
    KeyRound,
    Lock,
    Mail,
    RefreshCw,
    Smartphone,
    X,
} from "lucide-react";
import api, { getApiOrigin } from "../services/api";
import tccLogo from "../assets/tcc-logo.png";

export default function Login(): React.JSX.Element {
    const navigate = useNavigate();

    const [email, setEmail] = useState(() =>
        localStorage.getItem("tcc-saved-email") || ""
    );
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(() =>
        Boolean(localStorage.getItem("tcc-saved-email"))
    );

    useEffect(() => {
        const fragment = new URLSearchParams(window.location.hash.slice(1));
        const exchangeCode = fragment.get("google_auth");
        const googleError = fragment.get("google_error");

        if (!exchangeCode && !googleError) return;

        // Remove the one-time code/error from the address bar before doing any request.
        window.history.replaceState(null, "", window.location.pathname);

        if (googleError) {
            setError(googleError);
            return;
        }

        const finishGoogleLogin = async () => {
            setError("");
            setGoogleLoading(true);
            try {
                const response = await api.post("/auth/google/exchange", { code: exchangeCode });
                localStorage.setItem("token", response.data.token);
                localStorage.setItem("user", JSON.stringify(response.data.user));
                navigate("/dashboard", { replace: true });
            } catch (err: any) {
                setError(err.response?.data?.message || "Google sign-in expired. Please try again.");
            } finally {
                setGoogleLoading(false);
            }
        };

        void finishGoogleLogin();
    }, [navigate]);

    const startGoogleSignIn = () => {
        setError("");
        setGoogleLoading(true);

        const redirectUrl = new URL("/api/auth/google/redirect", getApiOrigin());
        redirectUrl.searchParams.set("frontend_url", window.location.origin);
        window.location.assign(redirectUrl.toString());
    };

    /* ─── Rate Limiting / Lockout State (5 Attempts Max) ────────────────── */
    const [lockoutSeconds, setLockoutSeconds] = useState<number>(() => {
        try {
            const until = Number(sessionStorage.getItem("tcc-lockout-until"));
            if (until && until > Date.now()) {
                return Math.ceil((until - Date.now()) / 1000);
            }
        } catch {}
        return 0;
    });
    const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);

    useEffect(() => {
        if (lockoutSeconds <= 0) return;
        const timer = setInterval(() => {
            setLockoutSeconds((prev) => {
                if (prev <= 1) {
                    sessionStorage.removeItem("tcc-lockout-until");
                    clearInterval(timer);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [lockoutSeconds]);

    /* ─── Forgot Password State ────────────────────────────────────────── */
    const [showForgotPassword, setShowForgotPassword] = useState(false);
    const [forgotStep, setForgotStep] = useState<"email" | "otp" | "new_password" | "success">("email");
    const [forgotEmail, setForgotEmail] = useState("");
    const [forgotPhone, setForgotPhone] = useState("");
    const [forgotOtp, setForgotOtp] = useState("");
    const [forgotNewPassword, setForgotNewPassword] = useState("");
    const [forgotPasswordConfirm, setForgotPasswordConfirm] = useState("");
    const [forgotShowPassword, setForgotShowPassword] = useState(false);
    const [forgotError, setForgotError] = useState("");
    const [forgotSuccessMessage, setForgotSuccessMessage] = useState("");
    const [forgotLoading, setForgotLoading] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => {
            setResendCooldown((prev) => Math.max(0, prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    const closeForgotModal = () => {
        setShowForgotPassword(false);
        setForgotStep("email");
        setForgotPhone("");
        setForgotOtp("");
        setForgotNewPassword("");
        setForgotPasswordConfirm("");
        setForgotError("");
        setForgotSuccessMessage("");
    };

    const handleSendOtp = async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        const cleanEmail = forgotEmail.trim().replace(/,/g, ".").toLowerCase();
        const cleanPhone = forgotPhone.trim().replace(/[\s\-()]+/g, "");
        if (!cleanEmail) {
            setForgotError("Please enter your registered clinic email.");
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
            setForgotError("Please enter a valid email address.");
            return;
        }
        if (cleanPhone && !/^(09\d{9}|\+?639\d{9})$/.test(cleanPhone)) {
            setForgotError("Please enter a valid 11-digit mobile number starting with 09 (e.g. 09171234567).");
            return;
        }

        setForgotError("");
        setForgotLoading(true);

        try {
            const payload: { email: string; phone?: string } = { email: cleanEmail };
            if (cleanPhone) {
                payload.phone = cleanPhone;
            }
            const response = await api.post("/forgot-password/send-otp", payload);
            const msg =
                response.data?.message ||
                `A 6-digit OTP verification code has been sent to ${cleanEmail}.`;
            setForgotSuccessMessage(
                response.data?.development_otp
                    ? `Local development OTP: ${response.data.development_otp}`
                    : msg
            );
            setForgotOtp("");
            setForgotStep("otp");
            setResendCooldown(10);
        } catch (err: any) {
            const msg =
                err.response?.data?.message ||
                "Unable to send verification code. Please check your email.";
            setForgotError(msg);
        } finally {
            setForgotLoading(false);
        }
    };

    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanOtp = forgotOtp.trim();
        if (!cleanOtp || cleanOtp.length !== 6) {
            setForgotError("Please enter the complete 6-digit verification code.");
            return;
        }

        setForgotError("");
        setForgotLoading(true);

        try {
            const response = await api.post("/forgot-password/verify-otp", {
                email: forgotEmail.trim().replace(/,/g, ".").toLowerCase(),
                otp: cleanOtp,
            });
            setForgotSuccessMessage(
                response.data?.message ||
                    "OTP verified successfully. Now create your new password."
            );
            setForgotStep("new_password");
        } catch (err: any) {
            const msg =
                err.response?.data?.message ||
                "Invalid or expired OTP code. Please check your email and try again.";
            setForgotError(msg);
        } finally {
            setForgotLoading(false);
        }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanOtp = forgotOtp.trim();
        if (!cleanOtp || cleanOtp.length !== 6) {
            setForgotError("Verification code is missing. Please re-verify your OTP.");
            setForgotStep("otp");
            return;
        }
        if (!forgotNewPassword || forgotNewPassword.length < 8) {
            setForgotError("New password must be at least 8 characters long.");
            return;
        }
        if (forgotNewPassword !== forgotPasswordConfirm) {
            setForgotError("New password and confirmation password do not match.");
            return;
        }

        setForgotError("");
        setForgotLoading(true);

        try {
            const response = await api.post("/forgot-password/reset", {
                email: forgotEmail.trim().replace(/,/g, ".").toLowerCase(),
                otp: cleanOtp,
                password: forgotNewPassword,
                password_confirmation: forgotPasswordConfirm,
            });
            setForgotSuccessMessage(
                response.data?.message || "Password has been reset successfully."
            );
            setForgotStep("success");
        } catch (err: any) {
            const msg =
                err.response?.data?.message ||
                "Invalid or expired OTP code. Please try again.";
            setForgotError(msg);
        } finally {
            setForgotLoading(false);
        }
    };

    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();

        if (loading) return;

        setError("");
        setLoading(true);

        try {
            const cleanLoginEmail = email.trim().replace(/,/g, ".");
            const response = await api.post("/login", {
                email: cleanLoginEmail,
                password,
            });

            sessionStorage.removeItem("tcc-lockout-until");
            setLockoutSeconds(0);
            setRemainingAttempts(null);

            localStorage.setItem("token", response.data.token);
            localStorage.setItem("user", JSON.stringify(response.data.user));

            if (rememberMe) {
                localStorage.setItem("tcc-saved-email", cleanLoginEmail);
            } else {
                localStorage.removeItem("tcc-saved-email");
            }

            navigate("/dashboard");
        } catch (error: any) {
            const resData = error.response?.data;
            if (resData?.retry_after) {
                const secs = Number(resData.retry_after);
                setLockoutSeconds(secs);
                sessionStorage.setItem("tcc-lockout-until", String(Date.now() + secs * 1000));
            }
            if (typeof resData?.remaining_attempts === "number") {
                setRemainingAttempts(resData.remaining_attempts);
            }

            if (resData?.message) {
                setError(resData.message);
            } else if (resData?.error) {
                setError(resData.error);
            } else {
                setError("Unable to connect to the server. Please check your connection.");
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="relative flex min-h-screen w-full items-center justify-center bg-[#160408] px-4 py-12 font-[system-ui,_-apple-system,_sans-serif] text-white">
            {/* Background texture & maroon gradient */}
            <div
                className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-15"
                style={{ backgroundImage: "url('/clinic-background.jpg')" }}
                aria-hidden="true"
            />
            <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#70091f]/40 via-[#22050c]/90 to-[#120205]"
                aria-hidden="true"
            />

            {/* Back Button to Landing Page */}
            <div className="absolute left-4 top-4 z-20 sm:left-8 sm:top-8">
                <button
                    type="button"
                    onClick={() => navigate("/")}
                    className="inline-flex items-center gap-2 rounded-full border border-[#70091f] bg-[#22050c]/80 px-4 py-2 text-xs font-semibold text-white/90 shadow-md backdrop-blur-md transition-all hover:border-[#d4a017] hover:bg-[#70091f] hover:text-white sm:text-sm"
                >
                    <ArrowLeft size={16} />
                    <span>Back to Home</span>
                </button>
            </div>

            {/* Centered Login Card */}
            <div className="tcc-login-entrance relative z-10 w-full max-w-[440px] rounded-2xl border border-[#70091f]/60 bg-[#24060d]/95 p-7 shadow-2xl backdrop-blur-md sm:p-9">
                {/* Logo & Header */}
                <div className="mb-6 flex flex-col items-center text-center">
                    <img
                        src={tccLogo}
                        alt="TCC Logo"
                        onError={(e) => {
                            const target = e.currentTarget;
                            if (!target.dataset.fallback) {
                                target.dataset.fallback = "1";
                                target.src = "/tcc-logo.png";
                            } else if (target.dataset.fallback === "1") {
                                target.dataset.fallback = "2";
                                target.src = "/tcc-logo.jpg";
                            }
                        }}
                        className="h-20 w-20 rounded-full object-cover shadow-lg ring-2 ring-[#d4a017]/60"
                    />

                    <h1 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                        Sign In
                    </h1>

                    <p className="mt-1 text-xs font-medium text-[#fcebe7]/80 sm:text-sm">
                        Tagoloan Community College · Clinic Portal
                    </p>
                </div>

                {/* Login Form */}
                <form onSubmit={handleLogin} className="space-y-4" aria-busy={loading}>
                    {/* Email Input */}
                    <div>
                        <label
                            htmlFor="login-email"
                            className="mb-1.5 block text-xs font-semibold text-white/90"
                        >
                            Email or ID
                        </label>
                        <div className="relative">
                            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#fcebe7]/60">
                                <Mail className="h-4 w-4" />
                            </div>
                            <input
                                id="login-email"
                                name="email"
                                type="text"
                                autoComplete="username"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Username or email"
                                required
                                disabled={loading}
                                className="tcc-login-input h-11 w-full rounded-xl border border-[#70091f]/60 bg-[#160307] pl-10 pr-4 text-sm font-semibold text-white placeholder:text-[#dfcfc7]/75 outline-none transition focus:border-[#d4a017] focus:ring-1 focus:ring-[#d4a017] disabled:cursor-not-allowed disabled:opacity-60"
                            />
                        </div>
                    </div>

                    {/* Password Input */}
                    <div>
                        <div className="mb-1.5 flex items-center justify-between">
                            <label
                                htmlFor="login-password"
                                className="text-xs font-semibold text-white/90"
                            >
                                Password
                            </label>
                        </div>
                        <div className="relative">
                            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#fcebe7]/60">
                                <Lock className="h-4 w-4" />
                            </div>
                            <input
                                id="login-password"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Enter your password"
                                required
                                disabled={loading || lockoutSeconds > 0}
                                className="tcc-login-input h-11 w-full rounded-xl border border-[#70091f]/60 bg-[#160307] pl-10 pr-11 text-sm font-semibold text-white placeholder:text-[#dfcfc7]/75 outline-none transition focus:border-[#d4a017] focus:ring-1 focus:ring-[#d4a017] disabled:cursor-not-allowed disabled:opacity-60"
                            />
                            <button
                                type="button"
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                disabled={loading || lockoutSeconds > 0}
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-[#fcebe7]/60 transition hover:text-white disabled:cursor-not-allowed"
                            >
                                {showPassword ? (
                                    <EyeOff className="h-4 w-4" />
                                ) : (
                                    <Eye className="h-4 w-4" />
                                )}
                            </button>
                        </div>
                    </div>

                    {/* Keep me signed in & Forgot password on the same line */}
                    <div className="flex items-center justify-between pt-1">
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-white/80 sm:text-sm select-none">
                            <input
                                type="checkbox"
                                checked={rememberMe}
                                disabled={loading || lockoutSeconds > 0}
                                onChange={(e) => setRememberMe(e.target.checked)}
                                className="h-4 w-4 rounded border-[#70091f] bg-[#160307] accent-[#70091f] disabled:cursor-not-allowed"
                            />
                            <span>Keep me signed in</span>
                        </label>
                        <button
                            type="button"
                            disabled={loading}
                            onClick={() => {
                                setForgotEmail(email.trim());
                                setForgotStep("email");
                                setForgotOtp("");
                                setForgotNewPassword("");
                                setForgotPasswordConfirm("");
                                setForgotError("");
                                setForgotSuccessMessage("");
                                setShowForgotPassword(true);
                            }}
                            className="text-xs font-medium text-[#d4a017] transition hover:text-[#f0c040] hover:underline disabled:opacity-50"
                        >
                            Forgot password?
                        </button>
                    </div>

                    {/* Error display */}
                    {error && (
                        <div
                            role="alert"
                            className={`rounded-xl border p-3 text-xs leading-relaxed ${
                                lockoutSeconds > 0
                                    ? "border-amber-500/50 bg-amber-950/60 text-amber-200"
                                    : "border-red-500/40 bg-red-950/60 text-red-200"
                            }`}
                        >
                            <p className="font-semibold">{error}</p>
                            {lockoutSeconds > 0 && (
                                <p className="mt-1.5 text-[11px] text-amber-300/90">
                                    Need instant access? Use{" "}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setForgotEmail(email.trim());
                                            setShowForgotPassword(true);
                                        }}
                                        className="font-bold underline hover:text-white cursor-pointer"
                                    >
                                        Forgot Password
                                    </button>{" "}
                                    to verify and reset your account.
                                </p>
                            )}
                        </div>
                    )}

                    {/* Submit Button */}
                    <button
                        type="submit"
                        disabled={loading || lockoutSeconds > 0}
                        className="mt-2 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#70091f] text-sm font-bold text-white shadow-lg ring-1 ring-white/20 transition-all hover:bg-[#8b1505] hover:shadow-xl active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {lockoutSeconds > 0 ? (
                            <span>Account Locked ({lockoutSeconds}s)</span>
                        ) : loading ? (
                            <>
                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                                <span>Signing in...</span>
                            </>
                        ) : (
                            <>
                                <span>Sign In</span>
                                <ArrowRight size={16} />
                            </>
                        )}
                    </button>

                    <div className="flex items-center gap-3 py-1" aria-hidden="true">
                        <div className="h-px flex-1 bg-white/20" />
                        <span className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white/45">or</span>
                        <div className="h-px flex-1 bg-white/20" />
                    </div>

                    <button
                        type="button"
                        onClick={startGoogleSignIn}
                        disabled={googleLoading}
                        aria-busy={googleLoading}
                        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-white px-4 text-sm font-medium text-[#3c4043] shadow-sm transition hover:bg-stone-50 disabled:cursor-wait disabled:opacity-70"
                    >
                        {googleLoading ? (
                            <span className="h-4 w-4 animate-spin rounded-full border-2 border-stone-300 border-t-[#4285f4]" />
                        ) : (
                            <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
                                <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.8 6.1-15Z" />
                                <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
                                <path fill="#FBBC05" d="M12.6 27.7a12 12 0 0 1 0-7.4V15H5.8a20 20 0 0 0 0 18l6.8-5.3Z" />
                                <path fill="#EA4335" d="M24 12.1c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6.1 29.5 4 24 4A20 20 0 0 0 5.8 15l6.8 5.3c1.6-4.8 6.1-8.2 11.4-8.2Z" />
                            </svg>
                        )}
                        <span>{googleLoading ? "Connecting to Google..." : "Continue with Google"}</span>
                    </button>
                </form>

                {/* Test account (development only) */}
                {import.meta.env.DEV && (
                <div className="mt-5 rounded-xl border border-[#d4a017]/45 bg-[#d4a017]/10 px-3.5 py-3 text-xs text-[#fcebe7]/85">
                    <div className="flex items-center justify-between gap-3">
                        <p className="font-bold text-[#f0c040]">Test account</p>
                        <button
                            type="button"
                            onClick={() => {
                                setEmail("test.clinic.edu@gmail.com");
                                setPassword("password123");
                                setError("");
                            }}
                            disabled={loading}
                            className="rounded-lg border border-[#d4a017]/60 px-2.5 py-1 text-[11px] font-semibold text-[#f0c040] transition hover:bg-[#d4a017]/15 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            Use test account
                        </button>
                    </div>
                    <p className="mt-1.5 leading-relaxed text-white/70">
                        Email: <span className="font-medium text-white">test.clinic.edu@gmail.com</span>
                        <br />
                        Password: <span className="font-medium text-white">password123</span>
                    </p>
                </div>
                )}

                {/* Footer note */}
                <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#70091f]/40 pt-4 text-center text-xs text-white/50">
                    <p className="inline-flex items-center gap-1.5 text-white/60">
                        <Headphones size={13} className="text-[#d4a017]" />
                        Need help? Contact our system administrator.
                    </p>
                    <p className="text-[11px] text-white/40">
                        TCC Clinic Management System v1.0
                    </p>
                </div>
            </div>

            {/* ─── Forgot Password Modal ────────────────────────────────────── */}
            {showForgotPassword && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="forgot-password-modal-title"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !forgotLoading) {
                            closeForgotModal();
                        }
                    }}
                >
                    <div
                        className="relative w-full max-w-md rounded-2xl border border-[#70091f]/60 bg-[#24060d] p-6 text-white shadow-2xl transition-all sm:p-7"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            type="button"
                            aria-label="Close"
                            disabled={forgotLoading}
                            onClick={closeForgotModal}
                            className="absolute right-4 top-4 rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                        >
                            <X className="h-5 w-5" />
                        </button>

                        <div className="mb-5 flex items-center gap-3">
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#70091f] text-[#d4a017]">
                                <KeyRound className="h-5 w-5" />
                            </div>
                            <div>
                                <h2
                                    id="forgot-password-modal-title"
                                    className="text-lg font-bold text-white"
                                >
                                    {forgotStep === "email" && "Reset Password"}
                                    {forgotStep === "otp" && "Verify OTP Code"}
                                    {forgotStep === "new_password" && "Set New Password"}
                                    {forgotStep === "success" && "Password Reset Complete"}
                                </h2>
                                <p className="text-xs text-[#fcebe7]/80">
                                    {forgotStep === "email" && "Step 1 of 3: Enter Clinic Email"}
                                    {forgotStep === "otp" && "Step 2 of 3: Verify OTP Code"}
                                    {forgotStep === "new_password" && "Step 3 of 3: Set New Password"}
                                    {forgotStep === "success" && "Account access restored"}
                                </p>
                            </div>
                        </div>

                        {forgotError && (
                            <div
                                role="alert"
                                className="mb-4 rounded-xl border border-red-500/40 bg-red-950/60 p-3 text-xs leading-relaxed text-red-200"
                            >
                                {forgotError}
                            </div>
                        )}

                        {forgotStep === "email" && (
                            <form onSubmit={handleSendOtp} className="space-y-4">
                                <p className="text-sm leading-relaxed text-white/70">
                                    Enter your registered clinic email and optional cellphone number. A 6-digit verification code will be sent to your email and via SMS.
                                </p>

                                <div>
                                    <label
                                        htmlFor="forgot-email"
                                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/80"
                                    >
                                        Clinic Email
                                    </label>
                                    <div className="relative">
                                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#fcebe7]/60">
                                            <Mail className="h-4 w-4" />
                                        </div>
                                        <input
                                            id="forgot-email"
                                            type="email"
                                            required
                                            autoFocus
                                            disabled={forgotLoading}
                                            value={forgotEmail}
                                            onChange={(e) => {
                                                setForgotEmail(e.target.value);
                                                if (forgotError) setForgotError("");
                                            }}
                                            placeholder="e.g. staff.clinic.edu@gmail.com"
                                            className="tcc-login-input w-full rounded-xl border border-[#70091f]/60 bg-[#160307] py-2.5 pl-10 pr-3.5 text-sm font-semibold text-white placeholder:text-[#dfcfc7]/75 focus:border-[#d4a017] focus:outline-none focus:ring-1 focus:ring-[#d4a017] disabled:bg-stone-900"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label
                                        htmlFor="forgot-phone"
                                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/80"
                                    >
                                        Cellphone Number <span className="font-normal normal-case text-white/50">(Optional — for SMS OTP)</span>
                                    </label>
                                    <div className="relative">
                                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#fcebe7]/60">
                                            <Smartphone className="h-4 w-4" />
                                        </div>
                                        <input
                                            id="forgot-phone"
                                            type="tel"
                                            inputMode="tel"
                                            maxLength={13}
                                            disabled={forgotLoading}
                                            value={forgotPhone}
                                            onChange={(e) => {
                                                setForgotPhone(e.target.value);
                                                if (forgotError) setForgotError("");
                                            }}
                                            placeholder="e.g. 09171234567"
                                            className="tcc-login-input w-full rounded-xl border border-[#70091f]/60 bg-[#160307] py-2.5 pl-10 pr-3.5 text-sm font-semibold text-white placeholder:text-[#dfcfc7]/75 focus:border-[#d4a017] focus:outline-none focus:ring-1 focus:ring-[#d4a017] disabled:bg-stone-900"
                                        />
                                    </div>
                                </div>

                                <div className="rounded-lg bg-[#70091f]/20 p-3 text-xs leading-relaxed text-white/70">
                                    The 6-digit OTP code will be sent to your email (and SMS if a cellphone number is provided) and remains valid for 15 minutes.
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        disabled={forgotLoading}
                                        onClick={closeForgotModal}
                                        className="rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-white/70 transition hover:bg-white/10 disabled:opacity-50"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={forgotLoading}
                                        className="flex items-center justify-center gap-2 rounded-xl bg-[#70091f] px-5 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-[#8b1505] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {forgotLoading ? (
                                            <>
                                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                                                <span>Sending Code...</span>
                                            </>
                                        ) : (
                                            <span>Send OTP Code</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}

                        {forgotStep === "otp" && (
                            <form onSubmit={handleVerifyOtp} className="space-y-4">
                                <div className="flex items-center justify-between rounded-xl border border-[#70091f]/40 bg-[#1a0409] px-3.5 py-2 text-xs">
                                    <span className="truncate text-white/70">
                                        Code sent to:{" "}
                                        <strong className="font-semibold text-white">
                                            {forgotEmail}
                                            {forgotPhone.trim() ? ` • ${forgotPhone.trim()}` : ""}
                                        </strong>
                                    </span>
                                    <button
                                        type="button"
                                        disabled={forgotLoading}
                                        onClick={() => {
                                            setForgotStep("email");
                                            setForgotError("");
                                        }}
                                        className="ml-2 whitespace-nowrap text-xs font-semibold text-[#d4a017] hover:underline"
                                    >
                                        Change
                                    </button>
                                </div>

                                {forgotSuccessMessage && (
                                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/50 p-2.5 text-xs text-emerald-200">
                                        {forgotSuccessMessage}
                                    </div>
                                )}



                                <div>
                                    <label
                                        htmlFor="forgot-otp"
                                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/80"
                                    >
                                        6-Digit OTP Code
                                    </label>
                                    <input
                                        id="forgot-otp"
                                        type="text"
                                        maxLength={6}
                                        required
                                        autoFocus
                                        disabled={forgotLoading}
                                        value={forgotOtp}
                                        onChange={(e) => {
                                            const val = e.target.value.replace(/\D/g, "");
                                            setForgotOtp(val);
                                            if (forgotError) setForgotError("");
                                        }}
                                        placeholder="• • • • • •"
                                        className="tcc-login-input w-full rounded-xl border border-[#70091f]/60 bg-[#160307] py-2.5 text-center font-mono text-xl tracking-[0.4em] font-bold text-white placeholder:tracking-normal placeholder:font-sans placeholder:text-sm placeholder:text-[#dfcfc7]/75 focus:border-[#d4a017] focus:outline-none focus:ring-1 focus:ring-[#d4a017] disabled:bg-stone-900"
                                    />
                                    <p className="mt-1.5 text-center text-xs text-white/60">
                                        Enter the 6-digit verification code sent to your email.
                                    </p>
                                </div>

                                <div className="flex items-center justify-between pt-1 text-xs">
                                    <span className="text-white/50">
                                        Didn't receive the email?
                                    </span>
                                    {resendCooldown > 0 ? (
                                        <span className="font-medium text-stone-400">
                                            Resend in {resendCooldown}s
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={forgotLoading}
                                            onClick={() => handleSendOtp()}
                                            className="inline-flex items-center gap-1 font-semibold text-[#d4a017] transition hover:underline disabled:opacity-50"
                                        >
                                            <RefreshCw className="h-3 w-3" />
                                            <span>Resend OTP</span>
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        disabled={forgotLoading}
                                        onClick={() => {
                                            setForgotStep("email");
                                            setForgotError("");
                                        }}
                                        className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-white/70 transition hover:bg-white/10 disabled:opacity-50"
                                    >
                                        <ArrowLeft className="h-4 w-4" />
                                        <span>Back</span>
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={forgotLoading || forgotOtp.length !== 6}
                                        className="flex items-center justify-center gap-2 rounded-xl bg-[#70091f] px-5 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-[#8b1505] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {forgotLoading ? (
                                            <>
                                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                                                <span>Verifying...</span>
                                            </>
                                        ) : (
                                            <span>Verify Code</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}

                        {forgotStep === "new_password" && (
                            <form onSubmit={handleResetPassword} className="space-y-4">
                                <div className="flex items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-950/50 px-3.5 py-2 text-xs">
                                    <span className="truncate text-emerald-200">
                                        OTP code verified for:{" "}
                                        <strong className="font-semibold text-white">
                                            {forgotEmail}
                                        </strong>
                                    </span>
                                </div>

                                {forgotSuccessMessage && (
                                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/50 p-2.5 text-xs text-emerald-200">
                                        {forgotSuccessMessage}
                                    </div>
                                )}

                                <div>
                                    <label
                                        htmlFor="forgot-new-password"
                                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/80"
                                    >
                                        New Password
                                    </label>
                                    <div className="relative">
                                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#fcebe7]/60">
                                            <Lock className="h-4 w-4" />
                                        </div>
                                        <input
                                            id="forgot-new-password"
                                            type={forgotShowPassword ? "text" : "password"}
                                            required
                                            minLength={8}
                                            autoFocus
                                            disabled={forgotLoading}
                                            value={forgotNewPassword}
                                            onChange={(e) => {
                                                setForgotNewPassword(e.target.value);
                                                if (forgotError) setForgotError("");
                                            }}
                                            placeholder="Minimum 8 characters"
                                            className="tcc-login-input w-full rounded-xl border border-[#70091f]/60 bg-[#160307] py-2.5 pl-10 pr-10 text-sm font-semibold text-white placeholder:text-[#dfcfc7]/75 focus:border-[#d4a017] focus:outline-none focus:ring-1 focus:ring-[#d4a017] disabled:bg-stone-900"
                                        />
                                        <button
                                            type="button"
                                            tabIndex={-1}
                                            onClick={() => setForgotShowPassword(!forgotShowPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 transition hover:text-white"
                                        >
                                            {forgotShowPassword ? (
                                                <EyeOff className="h-4 w-4" />
                                            ) : (
                                                <Eye className="h-4 w-4" />
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label
                                        htmlFor="forgot-password-confirm"
                                        className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-white/80"
                                    >
                                        Confirm New Password
                                    </label>
                                    <div className="relative">
                                        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-[#fcebe7]/60">
                                            <Lock className="h-4 w-4" />
                                        </div>
                                        <input
                                            id="forgot-password-confirm"
                                            type={forgotShowPassword ? "text" : "password"}
                                            required
                                            minLength={8}
                                            disabled={forgotLoading}
                                            value={forgotPasswordConfirm}
                                            onChange={(e) => {
                                                setForgotPasswordConfirm(e.target.value);
                                                if (forgotError) setForgotError("");
                                            }}
                                            placeholder="Re-enter new password"
                                            className="tcc-login-input w-full rounded-xl border border-[#70091f]/60 bg-[#160307] py-2.5 pl-10 pr-10 text-sm font-semibold text-white placeholder:text-[#dfcfc7]/75 focus:border-[#d4a017] focus:outline-none focus:ring-1 focus:ring-[#d4a017] disabled:bg-stone-900"
                                        />
                                    </div>
                                </div>

                                <div className="flex items-center justify-end gap-2.5 pt-2">
                                    <button
                                        type="button"
                                        disabled={forgotLoading}
                                        onClick={() => {
                                            setForgotStep("otp");
                                            setForgotError("");
                                        }}
                                        className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-4 py-2 text-sm font-medium text-white/70 transition hover:bg-white/10 disabled:opacity-50"
                                    >
                                        <ArrowLeft className="h-4 w-4" />
                                        <span>Back</span>
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={forgotLoading}
                                        className="flex items-center justify-center gap-2 rounded-xl bg-[#70091f] px-5 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-[#8b1505] disabled:cursor-not-allowed disabled:opacity-60"
                                    >
                                        {forgotLoading ? (
                                            <>
                                                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                                                <span>Updating...</span>
                                            </>
                                        ) : (
                                            <span>Reset Password</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        )}

                        {forgotStep === "success" && (
                            <div className="py-2 text-center">
                                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400">
                                    <CheckCircle2 className="h-7 w-7" />
                                </div>
                                <h3 className="text-base font-semibold text-white">
                                    Password Reset Successful!
                                </h3>
                                <p className="mt-2 text-sm leading-relaxed text-white/70">
                                    Your password has been securely updated. You can now log into your TCC Clinic account using your new password.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEmail(forgotEmail.trim());
                                        setPassword("");
                                        closeForgotModal();
                                    }}
                                    className="mt-6 w-full rounded-xl bg-[#70091f] py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#8b1505]"
                                >
                                    Proceed to Log In
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </main>
    );
}
