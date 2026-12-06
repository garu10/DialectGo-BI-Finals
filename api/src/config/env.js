import 'dotenv/config';
import Joi from 'joi';

const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'test', 'production').default('development'),
  PORT: Joi.number().port().default(5001),
  ALLOWED_ORIGINS: Joi.string().required(),
  LOG_LEVEL: Joi.string().valid('fatal', 'error', 'warn', 'info', 'debug', 'trace').default('info'),
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(3306),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow('').required(),
  DB_NAME: Joi.string().required(),
  DB_CONNECTION_LIMIT: Joi.number().integer().min(1).default(10),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default('8h'),
  LOGIN_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(5),
  LOGIN_RATE_LIMIT_WINDOW_MIN: Joi.number().integer().min(1).default(15),
}).unknown(true);

const { value, error } = envSchema.validate(process.env, { abortEarly: false });

if (error) {
  console.error('Config validation error:', error.message);
  process.exit(1);
}

export const env = Object.freeze({
  ...value,
  ALLOWED_ORIGINS: Object.freeze(
    value.ALLOWED_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean)
  ),
});

