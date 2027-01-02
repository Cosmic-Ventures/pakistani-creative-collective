import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Application Submitted" };

export default async function EnrollSuccessPage({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  const updated = (await searchParams).updated === "1";
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="max-w-lg text-center">
        <div className="w-16 h-16 rounded-full bg-brand-mint/30 border border-brand-mint flex items-center justify-center text-3xl mx-auto mb-6">
          ✓
        </div>
        <h1 className="font-heading font-bold text-2xl text-brand-green mb-3">{updated ? "Application resubmitted!" : "Application submitted!"}</h1>
        <p className="text-brand-brown/70 mb-6 leading-relaxed">
          {updated ? "Your changes are back with us for review." : "Thank you for applying to the PCC."} We’ll email you once we’ve reviewed your application.
        </p>
        <Link href="/" className="text-brand-green hover:text-brand-green/70 transition-colors text-sm">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
