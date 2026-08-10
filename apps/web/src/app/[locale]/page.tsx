"use client";

import { useTranslations } from "next-intl";
import { motion, useReducedMotion } from "framer-motion";
import { Brain, Eye, GraduationCap, Shield, Zap, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { Footer } from "@/components/Footer";
import { LanternRing } from "@/components/LanternRing";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { BRAND } from "@/lib/brand";

export default function LandingPage() {
  const t = useTranslations("landing");
  const tCommon = useTranslations("common");
  const reduceMotion = useReducedMotion();
  const [menuOpen, setMenuOpen] = useState(false);

  const steps = [
    { icon: Eye, title: "Detect", desc: "SPF/DKIM/NLP + hybrid ML flag spear-fraud in milliseconds." },
    { icon: Brain, title: "Explain", desc: "SHAP-style indicators show exactly why it was flagged." },
    { icon: Shield, title: "Quarantine", desc: "High-risk mail is isolated before it hits an inbox." },
    { icon: GraduationCap, title: "Learn", desc: "Staff reports and micro-lessons continuously improve models." },
  ];

  const constraints = [
    { title: "Hybrid on-prem / cloud", desc: "Lightweight Decision Trees for low-bandwidth branches; optional deep analysis where compute allows." },
    { title: "Phased rollout", desc: "Pilot → staged → full, with adoption analytics so change management stays humane." },
    { title: "MLOps Studio", desc: "Train, evaluate, promote, and roll back models in-product — not in a distant notebook." },
  ];

  return (
    <div className="min-h-screen bg-base">
      <nav className="sticky top-0 z-50 border-b border-base-elevated/30 bg-base/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2">
            <LanternRing size={32} />
            <span className="font-display text-lg font-semibold text-brass sm:text-xl">{BRAND.name}</span>
          </div>
          <div className="hidden items-center gap-3 md:flex">
            <LocaleSwitcher />
            <Link href="/login"><Button variant="secondary" size="sm">{tCommon("signIn")}</Button></Link>
            <Link href="/login"><Button size="sm">{t("requestDemo")}</Button></Link>
          </div>
          <button type="button" className="rounded-lg p-2 md:hidden" onClick={() => setMenuOpen(!menuOpen)}>
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {menuOpen && (
          <div className="border-t border-base-elevated/30 px-4 py-4 space-y-3 md:hidden">
            <LocaleSwitcher />
            <Link href="/login" className="block"><Button variant="secondary" className="w-full">{tCommon("signIn")}</Button></Link>
            <Link href="/login" className="block"><Button className="w-full">{t("requestDemo")}</Button></Link>
          </div>
        )}
      </nav>

      {/* Hero */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-2">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7 }}
        >
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-brass/20 bg-brass/5 px-3 py-1 text-xs text-brass">
            <Zap className="h-3 w-3" /> Built for Raandit Enterprise, Juba
          </div>
          <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            {t("heroTitle")}
          </h1>
          <p className="mt-6 max-w-xl text-base text-text-muted sm:text-lg">
            {BRAND.tagline}{" "}
            {t("heroSubtitle", { company: BRAND.company, location: BRAND.location })}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/login"><Button size="lg">{t("startTrial")}</Button></Link>
            <a href="#how-it-works"><Button variant="secondary" size="lg">{t("seeHow")}</Button></a>
          </div>
          <div className="mt-12 grid grid-cols-3 gap-4 sm:gap-6">
            {[
              { value: "94%", label: t("fraudRate") },
              { value: "85", label: t("staffSurveyed") },
              { value: "3", label: t("branchesProtected") },
            ].map((stat, i) => (
              <motion.div
                key={stat.label}
                initial={reduceMotion ? false : { opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 + i * 0.12 }}
              >
                <p className="font-display text-2xl font-bold text-brass sm:text-3xl">{stat.value}</p>
                <p className="text-[11px] text-text-muted sm:text-xs">{stat.label}</p>
              </motion.div>
            ))}
          </div>
        </motion.div>

        <motion.div
          className="relative flex justify-center"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.2 }}
        >
          <div className="absolute inset-0 bg-brass/5 blur-3xl rounded-full" />
          <LanternRing size={280} className="relative sm:w-[320px]" />
        </motion.div>
      </section>

      {/* Threat */}
      <section className="border-y border-base-elevated/50 bg-base-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">{t("threatTitle")}</h2>
          <p className="mt-4 max-w-2xl text-text-muted">{t("threatSubtitle")}</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-3">
            {[
              { title: "Spear-fraud", body: "Attackers clone loan-approval workflows and real client names." },
              { title: "BEC & impersonation", body: "Urgent wire requests spoof executives and vendor domains." },
              { title: "Black-box distrust", body: "Staff need to see which phrase or domain tripped the alert." },
            ].map((c) => (
              <Card key={c.title} className="transition-all hover:border-brass/20">
                <CardContent>
                  <h3 className="font-semibold text-brass">{c.title}</h3>
                  <p className="mt-2 text-sm text-text-muted">{c.body}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Detect → Explain → Quarantine → Learn</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Card key={s.title} className="relative overflow-hidden">
                <CardContent>
                  <span className="font-mono text-xs text-brass/60">{String(i + 1).padStart(2, "0")}</span>
                  <s.icon className="mt-3 h-6 w-6 text-brass" />
                  <h3 className="mt-3 font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm text-text-muted">{s.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Constraints */}
      <section className="border-y border-base-elevated/50 bg-base-surface py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="font-display text-2xl font-bold sm:text-3xl">Built for real-world constraints</h2>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {constraints.map((c) => (
              <Card key={c.title}>
                <CardContent>
                  <h3 className="font-semibold">{c.title}</h3>
                  <p className="mt-2 text-sm text-text-muted">{c.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-16 text-center sm:py-24">
        <h2 className="font-display text-2xl font-bold sm:text-3xl">Protect {BRAND.company} today</h2>
        <p className="mt-3 text-text-muted">Flagship deployment live in Juba — expand branch by branch.</p>
        <Link href="/login" className="mt-8 inline-block"><Button size="lg">{t("startTrial")}</Button></Link>
      </section>

      <Footer />
    </div>
  );
}
