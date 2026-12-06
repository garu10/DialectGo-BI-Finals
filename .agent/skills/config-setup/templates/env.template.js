import dotenv from 'dotenv';
import Joi from 'joi';

// Load environment variables once
dotenv.config();

const envSchema = Joi.object({
  PORT: Joi.number().default(5001),
  SUPABASE_URL: Joi.string().uri().required(),
  SUPABASE_ANON_KEY: Joi.string().required(),
  SUPABASE_SERVICE_ROLE_KEY: Joi.string().required(),
  // Add other required keys here
}).unknown(true); // Allow other process.env variables

const { error, value: envVars } = envSchema.validate(process.env);

if (error) {
  console.error("❌ Fatal Error: Invalid environment configuration");
  console.error(error.message);
  process.exit(1); // Fail fast
}

// Freeze the env object so it cannot be mutated during runtime
export const env = Object.freeze(envVars);
