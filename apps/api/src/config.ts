/** Reads env lazily so tests can set process.env before the app module is built. */
export const config = () => ({
  port: Number(process.env.PORT ?? 3000),
  mongoUri: process.env.MONGODB_URI ?? 'mongodb://localhost:27017/dynamic-form',
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  ipHashSalt: required('IP_HASH_SALT'),
  corsOrigins: (process.env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  bodyLimit: process.env.BODY_LIMIT ?? '100kb',
  submitRateLimit: Number(process.env.SUBMIT_RATE_LIMIT ?? 10),
  /** Login attempts per IP per minute (password guessing). */
  loginRateLimit: Number(process.env.LOGIN_RATE_LIMIT ?? 10),
  /** API docs at /docs: on unless NODE_ENV=production (or DOCS=0). */
  docs: process.env.DOCS ? process.env.DOCS === '1' : process.env.NODE_ENV !== 'production',
  trustProxy: process.env.TRUST_PROXY === '1',
});

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required env var ${name}`);
  return value;
}

/** Loads .env from the working directory when present (Node >= 20.12). */
export const loadEnvFile = () => {
  try {
    process.loadEnvFile();
  } catch {
    // no .env file: rely on the real environment
  }
};
