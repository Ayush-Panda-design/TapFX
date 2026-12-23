import postgres from "postgres";

// For an admin who lost their authenticator app: they set it up again at their next login.
// Usage: npm run admin:reset-2fa -- admin@example.com   (uses DATABASE_URL)
async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  const url = process.env.DATABASE_URL;
  if (!email || !url) throw new Error("Usage: npm run admin:reset-2fa -- <email>   (DATABASE_URL must be set)");
  const sql = postgres(url, { max: 1 });
  const rows = await sql`UPDATE users SET totp_secret = NULL, totp_enabled_at = NULL, totp_last_step = NULL WHERE email = ${email} RETURNING id`;
  if (rows.length) await sql`DELETE FROM sessions WHERE user_id = ${rows[0].id}`;
  console.log(rows.length ? `Reset the security step for ${email} and signed them out.` : `No account for ${email}.`);
  await sql.end();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
