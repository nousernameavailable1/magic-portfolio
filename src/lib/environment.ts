export function validateEnvironment(env: NodeJS.ProcessEnv) {
  const required: Record<string, number> = {
    DB_HOST: 1,
    DB_USER: 1,
    DB_NAME: 1,
    DB_PASSWORD: 16,
    PAGE_ACCESS_PASSWORD: 12,
    ADMIN_PASSWORD: 12,
    ADMIN_SESSION_SECRET: 32,
    PAGE_SESSION_SECRET: 32,
  };
  if (env.HOST_AGENT_URL) required.HOST_AGENT_TOKEN = 64;
  if (env.CLOUDFLARE_API_TOKEN || env.FAKEMAIL_FORWARD_TO || env.CLOUDFLARE_ZONE_ID)
    Object.assign(required, {
      CLOUDFLARE_API_TOKEN: 16,
      CLOUDFLARE_ZONE_ID: 16,
      FAKEMAIL_FORWARD_TO: 5,
      FAKEMAIL_CLEANUP_SECRET: 32,
    });
  const secrets = new Set<string>();
  for (const [key, min] of Object.entries(required)) {
    const value = env[key]?.trim();
    if (
      !value ||
      value.length < min ||
      /^(replace-|change.?me|example|your-verified)/i.test(value) ||
      (min >= 32 && new Set(value).size < 10) ||
      (min >= 12 && secrets.has(value))
    )
      throw new Error(`Missing, weak or reused production configuration: ${key}`);
    if (min >= 12) secrets.add(value);
  }
  if (["postgres", "portfolio", "portfolio_migrator"].includes(env.DB_USER ?? ""))
    throw new Error("Use the application database role.");
}
