/**
 * @file Server-side Cloudflare Turnstile verification.
 * @author Atharv Hatwar <https://github.com/atharv01h>
 */

export interface TurnstileVerificationResult {
  verified: boolean;
  configured: boolean;
  reason?: string;
}

export async function verifyTurnstileToken(
  token: string | undefined,
  remoteIp?: string
): Promise<TurnstileVerificationResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();

  if (!secret) {
    // In local dev without Turnstile secret, allow submission marked unverified by Turnstile.
    // In production on Vercel, require TURNSTILE_SECRET_KEY if site key is configured.
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
    if (siteKey) {
      return {
        verified: false,
        configured: true,
        reason: "TURNSTILE_SECRET_KEY is missing on the server.",
      };
    }
    return {
      verified: false,
      configured: false,
      reason: "Turnstile not configured in environment.",
    };
  }

  if (!token || token.trim().length < 8) {
    return {
      verified: false,
      configured: true,
      reason: "Missing or invalid Turnstile verification token.",
    };
  }

  const formData = new URLSearchParams();
  formData.set("secret", secret);
  formData.set("response", token);
  if (remoteIp) formData.set("remoteip", remoteIp);

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      return {
        verified: false,
        configured: true,
        reason: `Turnstile verification HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) {
      return {
        verified: false,
        configured: true,
        reason: `Turnstile check failed: ${(data["error-codes"] ?? []).join(", ") || "unknown"}`,
      };
    }

    return { verified: true, configured: true };
  } catch (err) {
    return {
      verified: false,
      configured: true,
      reason: err instanceof Error ? err.message : "Turnstile network failure",
    };
  }
}

