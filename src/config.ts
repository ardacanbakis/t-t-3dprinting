// Centralised environment configuration.
export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  host: process.env.HOST || '0.0.0.0',
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || 'change-me-in-production',
  // Public base URL of THIS backend, used to build absolute image + callback URLs.
  publicUrl: (process.env.PUBLIC_URL || 'http://localhost:4000').replace(/\/$/, ''),
  corsOrigin: process.env.CORS_ORIGIN || '*',

  uploads: {
    dir: process.env.UPLOAD_DIR || 'uploads',
    // S3-compatible storage is used only when all of these are set.
    s3: {
      endpoint: process.env.S3_ENDPOINT || '',
      region: process.env.S3_REGION || 'us-east-1',
      bucket: process.env.S3_BUCKET || '',
      accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
      publicBaseUrl: process.env.S3_PUBLIC_BASE_URL || '',
    },
  },

  iyzico: {
    apiKey: process.env.IYZICO_API_KEY || '',
    secretKey: process.env.IYZICO_SECRET_KEY || '',
    baseUrl: process.env.IYZICO_BASE_URL || 'https://sandbox-api.iyzipay.com',
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'T&T Printing <no-reply@ttprinting.co>',
    shopEmail: process.env.SHOP_EMAIL || '',
  },
};

export const isS3Enabled = Boolean(
  config.uploads.s3.endpoint &&
    config.uploads.s3.bucket &&
    config.uploads.s3.accessKeyId &&
    config.uploads.s3.secretAccessKey,
);

export const isSmtpEnabled = Boolean(config.smtp.host && config.smtp.shopEmail);

export const isIyzicoEnabled = Boolean(config.iyzico.apiKey && config.iyzico.secretKey);
