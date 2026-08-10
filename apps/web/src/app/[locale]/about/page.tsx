import { Footer } from "@/components/Footer";
import { BRAND } from "@/lib/brand";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-base">
      <div className="mx-auto max-w-3xl px-6 py-20">
        <h1 className="font-display text-3xl font-bold">About {BRAND.name}</h1>
        <p className="mt-4 text-text-muted">
          {BRAND.name} is an adaptive, explainable, hybrid AI email-security platform built as the
          engineering realization of the Master&apos;s research study &ldquo;Leveraging Artificial Intelligence
          to Detect and Prevent Email-Based Spam and Fraud Attacks: A Case Study of Raandit Enterprise, Juba.&rdquo;
        </p>

        <div className="card mt-8">
          <h2 className="font-semibold text-brass">Developer Credits</h2>
          <p className="mt-4">
            Developed by <strong>{BRAND.developerName}</strong>
          </p>
          <p className="mt-1 font-mono text-sm text-text-muted">
            Registration No. {BRAND.developerRegNo}
          </p>
          <p className="mt-4 text-sm text-text-muted">
            Victoria University, 2026
          </p>
        </div>

        <div className="card mt-6">
          <h2 className="font-semibold">Flagship Deployment</h2>
          <p className="mt-2 text-text-muted">
            {BRAND.company} — {BRAND.location}
          </p>
        </div>
      </div>
      <Footer />
    </div>
  );
}
