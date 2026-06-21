// Image storage: writes to local disk by default, or to an S3-compatible
// bucket when S3_* env vars are present. Returns a public URL (relative for
// disk so it works behind any host; absolute for S3).
import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';
import { config, isS3Enabled } from '../config.js';

export interface StoredFile {
  url: string;
}

function safeExt(filename: string): string {
  const ext = path.extname(filename || '').toLowerCase();
  return /^\.[a-z0-9]{1,5}$/.test(ext) ? ext : '';
}

export async function saveImage(buffer: Buffer, filename: string, mimetype: string): Promise<StoredFile> {
  const key = crypto.randomBytes(16).toString('hex') + safeExt(filename);

  if (isS3Enabled) {
    return saveToS3(buffer, key, mimetype);
  }

  const dir = path.resolve(config.uploads.dir);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, key), buffer);
  // Relative URL — served by @fastify/static at /uploads, resolved to absolute
  // in the serializer via PUBLIC_URL.
  return { url: `/uploads/${key}` };
}

// Minimal S3 PUT using AWS Signature V4 — avoids pulling the full SDK.
async function saveToS3(buffer: Buffer, key: string, mimetype: string): Promise<StoredFile> {
  const { endpoint, region, bucket, accessKeyId, secretAccessKey, publicBaseUrl } = config.uploads.s3;
  const host = new URL(endpoint).host;
  const url = `${endpoint.replace(/\/$/, '')}/${bucket}/${key}`;
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);

  const payloadHash = crypto.createHash('sha256').update(buffer).digest('hex');
  const canonicalHeaders =
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = [
    'PUT',
    `/${bucket}/${key}`,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n');

  const hmac = (key: Buffer | string, data: string) =>
    crypto.createHmac('sha256', key).update(data).digest();
  const kDate = hmac('AWS4' + secretAccessKey, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authorization =
    `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      Authorization: authorization,
      'x-amz-date': amzDate,
      'x-amz-content-sha256': payloadHash,
      'Content-Type': mimetype,
      'Content-Length': String(buffer.length),
    },
    body: buffer,
  });
  if (!res.ok) {
    throw new Error(`S3 upload failed: ${res.status} ${await res.text()}`);
  }
  const base = (publicBaseUrl || `${endpoint.replace(/\/$/, '')}/${bucket}`).replace(/\/$/, '');
  return { url: `${base}/${key}` };
}
