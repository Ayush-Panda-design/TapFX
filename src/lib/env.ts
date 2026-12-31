import { z } from "zod";

/** Validated once at boot: the app refuses to start with missing or weak configuration. */
const schema = z.object({
  /** PostgreSQL connection string: local Docker (see docker-compose.yml) or a hosted one such as Neon. */
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "DATABASE_URL must be a postgres:// connection string"),
  APP_URL: z.string().url(),
  IP_HASH_SALT: z.string().min(16, "IP_HASH_SALT must be at least 16 characters"),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  /** Optional: Resend API key (free tier). Without it, emails are printed to the server console in development. */
  RESEND_API_KEY: z.string().optional(),
  /** Sender, e.g. "TapFX <no-reply@yourdomain.com>". Must be a domain verified with your email provider. */
  EMAIL_FROM: z.string().optional(),
  /** Comma-separated emails that are admins. The only way to become one; removing an email takes effect at once. */
  ADMIN_EMAILS: z.string().default(""),
  /** Razorpay payment links. Without them online payment is off on the live site; locally and on previews a test gateway is used. */
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  /** Webhook secret set in the Razorpay dashboard for /api/payments/razorpay/webhook. */
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  /** "Continue with Google": an OAuth client of type Web application in Google Cloud. Without both, the button is hidden. */
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  /** Google Gemini API key for the AI features (server only, never sent to phones). Without an AI key the live site shows "Write it myself"; locally and on previews a test AI writes sample drafts. */
  GEMINI_API_KEY: z.string().optional(),
  /** Claude API key: used for the AI features when there is no Gemini key. */
  ANTHROPIC_API_KEY: z.string().optional(),
  /** Vercel sends it to the daily cron job (free-AI reminder emails), so nobody else can start it. */
  CRON_SECRET: z.string().optional(),
});

/**
 * APP_URL is the site's public address. When it isn't set on Vercel (e.g. preview deployments, whose
 * address changes per branch), use the address Vercel gives this deployment: the branch URL for previews,
 * the production domain for production.
 */
function vercelUrl(): string | undefined {
  const host =
    process.env.VERCEL_ENV === "production"
      ? process.env.VERCEL_PROJECT_PRODUCTION_URL
      : process.env.VERCEL_BRANCH_URL || process.env.VERCEL_URL;
  return host ? `https://${host}` : undefined;
}

const parsed = schema.safeParse({ ...process.env, APP_URL: process.env.APP_URL || vercelUrl() });
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  throw new Error(`Invalid environment configuration:\n${issues}\nSee .env.example`);
}
if (parsed.data.NODE_ENV === "production" && parsed.data.IP_HASH_SALT.startsWith("change-me")) {
  throw new Error("IP_HASH_SALT must be changed from the example value in production");
}

export const env = parsed.data;
