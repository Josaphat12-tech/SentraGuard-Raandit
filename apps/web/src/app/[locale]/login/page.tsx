"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { LanternRing } from "@/components/LanternRing";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { BRAND } from "@/lib/brand";
import { useAuthStore } from "@/lib/store";

export default function LoginPage() {
  const t = useTranslations("auth");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const { login, isLoading } = useAuthStore();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      await login(email, password);
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : t("invalidCredentials"));
    }
  };

  const fillDemo = () => {
    setEmail("admin@raanditenterprise.ss");
    setPassword("Admin@2026!");
  };

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden flex-1 items-center justify-center overflow-hidden bg-base-surface lg:flex">
        <div className="absolute inset-0 bg-mesh opacity-60" />
        <motion.div
          className="relative z-10 text-center"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
        >
          <LanternRing size={240} />
          <h2 className="mt-6 font-display text-2xl font-bold text-brass">{BRAND.name}</h2>
          <p className="mt-2 text-text-muted">{t("tagline")}</p>
        </motion.div>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <motion.div
          className="w-full max-w-md"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="mb-8 flex items-center gap-2 lg:hidden">
            <LanternRing size={36} />
            <span className="font-display text-lg font-bold text-brass">{BRAND.name}</span>
          </div>

          <h1 className="font-display text-2xl font-bold sm:text-3xl">{t("signInTitle")}</h1>
          <p className="mt-2 text-sm text-text-muted">
            {t("signInSubtitle", { company: BRAND.company })}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-medium">{t("email")}</label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium">{t("password")}</label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-alert/30 bg-alert/10 px-4 py-3 text-sm text-alert-light" role="alert">
                {error}
              </div>
            )}

            <Button type="submit" disabled={isLoading} className="w-full" size="lg">
              {isLoading ? t("signingIn") : t("signInTitle")}
            </Button>
          </form>

          <button
            type="button"
            onClick={fillDemo}
            className="mt-4 w-full rounded-xl border border-dashed border-base-elevated px-4 py-2.5 text-xs text-text-muted transition-colors hover:border-brass/40 hover:text-brass"
          >
            {t("demoHint")}
          </button>

          <Link href="/" className="mt-6 block text-center text-sm text-brass hover:underline">
            ← Home
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
