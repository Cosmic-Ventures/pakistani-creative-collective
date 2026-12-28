import { redirect } from "next/navigation";
import { completeAdminLogin, readChallenge } from "@/lib/admin-factor";
import { createSession } from "@/lib/session";
import { passwordStamp } from "@/lib/security";
import { safeRedirectPath } from "@/lib/safe-redirect";

async function verify(data: FormData) {
  "use server";
  const result = await completeAdminLogin(String(data.get("token")), String(data.get("code")));
  if (!result) redirect("/auth/verify?retry=1");
  const { user, sessionId, next } = result;
  await createSession({ userId: user.id, email: user.email, name: user.name, role: user.role,
    stamp: passwordStamp(user.passwordHash), sessionId });
  redirect(safeRedirectPath(next, "/admin"));
}

export default async function Verify({ searchParams }: { searchParams: Promise<{ retry?: string }> }) {
  const pending = await readChallenge();
  if (!pending) redirect("/auth/signin");
  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12">
    <div className="w-full max-w-sm text-sm text-brand-brown">
      <h1 className="font-heading text-2xl text-brand-green">Verify sign-in</h1>
      <form action={verify} className="mt-6 space-y-5">
        {pending.seed && <>
          <p>Add PCC to your authenticator app. Choose a time-based key and enter the key below. Keep it private.</p>
          <code className="block break-all rounded-lg bg-brand-mint p-3">{pending.seed}</code>
          <label className="block">Setup code from your email
            <input name="code" inputMode="numeric" pattern="[0-9]{6}" required className="mt-1 block w-full rounded-lg border border-brand-green/20 bg-white p-3 text-base" />
          </label>
        </>}
        <label className="block">Six-digit code from your authenticator
          <input name="token" inputMode="numeric" pattern="[0-9]{6}" required className="mt-1 block w-full rounded-lg border border-brand-green/20 bg-white p-3 text-base" />
        </label>
        {(await searchParams).retry && <p role="alert">Verification failed. Check your codes or sign in again after 15 minutes if locked.</p>}
        <button className="w-full rounded-full bg-brand-green px-6 py-3 text-brand-cream">Verify and sign in</button>
        <p>Finish within five minutes. Signing in here signs you out on other devices.</p>
      </form>
    </div>
    </div>
  );
}
