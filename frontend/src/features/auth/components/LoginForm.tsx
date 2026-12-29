"use client";
import { getErrorDetails } from "@/features/shared/utils/api-error";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { useSearchParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Terminal, ArrowRight, ArrowLeft, Mail, Eye, EyeOff } from "lucide-react";
import { Skeleton } from "@/features/shared/components/ui/skeleton";
import Link from "next/link";
import { useTheme } from "next-themes";

import { Input } from "@/features/shared/components/ui/input";
import { Button } from "@/features/shared/components/ui/button";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { loginSchema, LoginFormValues } from "@/features/auth/validations/authForm";
import { GoogleIcon } from "@/features/shared/components/icons/GoogleIcon";
import { GitHubIcon } from "@/features/shared/components/icons/GithubIcon";
import api from "@/features/shared/api/api";
import { safeRedirect } from "@/features/auth/validations/safeRedirect";

const LoginForm: React.FC = () => {
  const { login, isLoading, error } = useAuth();
  const { resolvedTheme } = useTheme();

  const searchParams = useSearchParams();
  const redirect = safeRedirect(searchParams.get("redirect"));
  const router = useRouter();

  const [showResendVerification, setShowResendVerification] = React.useState(false);
  const [resendEmail, setResendEmail] = React.useState("");
  const [isResending, setIsResending] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
    getValues,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginFormValues) => {
    try {
      setShowResendVerification(false);
      await login(values);
      toast.success("Login successful 🎉", { description: "Welcome back!" });
      router.push(redirect);
    } catch (err: unknown) {
      let errorMessage = "Incorrect email or password. Please try again.";
      const status = getErrorDetails(err)?.response?.status;
      const apiMessage = (getErrorDetails(err)?.response?.data?.message || getErrorDetails(err)?.message || "").toLowerCase();

      // Check if error is about email verification
      if (apiMessage.includes("verify your email") || apiMessage.includes("email not verified")) {
        errorMessage = getErrorDetails(err)?.response?.data?.message || "Please verify your email.";
        setShowResendVerification(true);
        setResendEmail(values.email);
      } else if (status === 404 || apiMessage.includes("not found") || apiMessage.includes("does not exist")) {
        errorMessage = "Account does not exist. Please sign up first.";
      }

      toast.error("Login failed", { description: errorMessage });
    }
  };

  const handleResendVerification = async () => {
    if (!resendEmail) return;

    setIsResending(true);
    try {
      const currentTheme = resolvedTheme === "light" ? "light" : "dark";
      await api.post("/auth/resend-verification", { email: resendEmail, theme: currentTheme });
      toast.success("Verification email sent!", {
        description: "Please check your inbox and spam folder."
      });
      setShowResendVerification(false);
    } catch (err: unknown) {
      toast.error("Failed to resend", {
        description: getErrorDetails(err)?.response?.data?.message || "Please try again later."
      });
    } finally {
      setIsResending(false);
    }
  };

  const handleOAuthLogin = (provider: string) => {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    window.location.href = `${backendUrl}/auth/${provider}?redirect=${encodeURIComponent(redirect)}`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-brand-dark">
      {/* Back to Home */}
      <Link
        href="/"
        className="absolute top-8 left-8 dark:text-zinc-400 text-zinc-500 hover:text-brand-green flex items-center gap-2 transition-colors z-20 font-medium text-sm group"
      >
        <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
        Back to Home
      </Link>

      {/* Background Elements */}
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.05]" />
      <div className="absolute inset-0 bg-radial-glow opacity-20" style={{ '--gradient-stops': 'rgba(16, 185, 129, 0.3), transparent 70%' } as React.CSSProperties} />

      {/* Blob Animation */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-brand-green/20 rounded-full blur-[100px] animate-blob pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28 }}
        className="w-full max-w-md relative z-10"
      >
        <div className="glass-card rounded-2xl p-8 backdrop-blur-xl border dark:border-white/10 border-black/5 shadow-2xl dark:shadow-none">
          {/* Logo & Header */}
          <div className="text-center mb-8">
            <Link href="/" className="inline-flex items-center gap-2 mb-6 group cursor-pointer hover:opacity-80 transition-opacity">
              <div className="bg-gradient-to-tr from-brand-green to-emerald-900 p-2 rounded-lg shadow-lg group-hover:shadow-brand-green/20 transition-all duration-300">
                <Terminal className="text-white w-6 h-6" />
              </div>
              <span className="text-2xl font-bold tracking-tight dark:text-white text-zinc-900 code-font">
                CodeSprint
              </span>
            </Link>
            <h1 className="text-2xl font-bold dark:text-white text-zinc-900 mb-2">Welcome back</h1>
            <p className="dark:text-zinc-400 text-zinc-500">Enter your credentials to access your account</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium dark:text-zinc-300 text-zinc-700 ml-1">Email</label>
              <div className="relative group">
                <Input
                  type="email"
                  placeholder="name@example.com"
                  {...register("email")}
                  className="dark:bg-brand-surface/50 bg-black/5 dark:border-white/10 border-black/10 dark:text-zinc-100 text-zinc-900 focus:border-brand-green/50 focus:ring-brand-green/20 dark:placeholder:text-zinc-600 placeholder:text-zinc-400 pl-4 h-11 transition-all duration-300"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-red-500 ml-1 font-medium animate-in slide-in-from-top-1 fade-in">{errors.email.message}</p>
              )}
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between ml-1">
                <label className="text-sm font-medium dark:text-zinc-300 text-zinc-700">Password</label>
                <Link
                  href="/auth/forgot-password"
                  className="text-xs text-brand-green hover:text-brand-greenGlow transition-colors"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative group">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  {...register("password")}
                  className="dark:bg-brand-surface/50 bg-black/5 dark:border-white/10 border-black/10 dark:text-zinc-100 text-zinc-900 focus:border-brand-green/50 focus:ring-brand-green/20 dark:placeholder:text-zinc-600 placeholder:text-zinc-400 pl-4 pr-10 h-11 transition-all duration-300"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-brand-green transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-red-500 ml-1 font-medium animate-in slide-in-from-top-1 fade-in">{errors.password.message}</p>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm text-center font-medium animate-in zoom-in-95 fade-in">
                {(() => {
                  const status = getErrorDetails(error)?.response?.status;
                  const apiMessage = (getErrorDetails(error)?.response?.data?.message || error.message || "").toLowerCase();
                  if (status === 404 || apiMessage.includes("not found") || apiMessage.includes("does not exist")) {
                    return "Account does not exist. Please sign up first.";
                  }
                  if (apiMessage.includes("verify your email") || apiMessage.includes("email not verified")) {
                    return getErrorDetails(error)?.response?.data?.message || error.message;
                  }
                  return "Incorrect email or password. Please try again.";
                })()}
              </div>
            )}

            {/* Resend Verification Email */}
            {showResendVerification && (
              <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 animate-in zoom-in-95 fade-in">
                <p className="text-amber-400 text-sm text-center mb-3">
                  Your email is not verified. Please check your inbox or request a new verification email.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="w-full bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20 text-amber-400 font-medium h-10 rounded-lg transition-all duration-300"
                  onClick={handleResendVerification}
                  disabled={isResending}
                >
                  {isResending ? (
                    <span className="flex items-center gap-2">
                      <Skeleton className="w-4 h-4 rounded-full bg-amber-400/20" />
                      Sending...
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <Mail className="w-4 h-4" />
                      Resend Verification Email
                    </span>
                  )}
                </Button>
              </div>
            )}

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full bg-gradient-to-r from-brand-green to-emerald-600 hover:from-brand-greenGlow hover:to-emerald-700 text-white font-semibold h-11 rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.2)] hover:shadow-[0_0_30px_rgba(16,185,129,0.4)] transition-all duration-300 transform hover:scale-[1.02] active:scale-[0.98]"
              disabled={isLoading}
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <Skeleton className="w-4 h-4 rounded-full bg-white/20" />
                  Logging in...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Sign In <ArrowRight className="w-4 h-4" />
                </span>
              )}
            </Button>
          </form>

          {/* Divider */}
          <div className="relative my-8">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t dark:border-white/10 border-black/10" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="dark:bg-[#18181b] bg-white px-4 text-zinc-500 font-medium tracking-wider">
                Or continue with
              </span>
            </div>
          </div>

          {/* OAuth Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              className="dark:bg-white/5 bg-zinc-100 dark:border-white/10 border-black/10 dark:hover:bg-white/10 hover:bg-zinc-200 dark:hover:text-white hover:text-zinc-900 dark:text-zinc-300 text-zinc-700 h-11 rounded-xl transition-all duration-300"
              onClick={() => handleOAuthLogin("google")}
            >
              <GoogleIcon className="h-5 w-5 mr-2" /> Google
            </Button>
            <Button
              variant="outline"
              className="dark:bg-white/5 bg-zinc-100 dark:border-white/10 border-black/10 dark:hover:bg-white/10 hover:bg-zinc-200 dark:hover:text-white hover:text-zinc-900 dark:text-zinc-300 text-zinc-700 h-11 rounded-xl transition-all duration-300"
              onClick={() => handleOAuthLogin("github")}
            >
              <GitHubIcon className="h-5 w-5 mr-2 dark:text-white text-zinc-800" /> GitHub
            </Button>
          </div>

          {/* Footer */}
          <p className="mt-8 text-center text-sm dark:text-zinc-500 text-zinc-600">
            Don&apos;t have an account?{" "}
            <Link
              href="/auth/signup"
              className="font-medium text-brand-green hover:text-brand-greenGlow transition-colors hover:underline underline-offset-4"
            >
              Sign up
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginForm;
