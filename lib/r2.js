import { S3Client, PutObjectCommand, DeleteObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

let _client = null;

export function getR2Client() {
  if (!_client) {
    if (!process.env.R2_ENDPOINT || !process.env.R2_ACCESS_KEY_ID || !process.env.R2_SECRET_ACCESS_KEY) {
      throw new Error('R2 environment variables are not configured');
    }
    _client = new S3Client({
      region: 'auto',
      endpoint: process.env.R2_ENDPOINT,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
      },
      // Cloudflare R2 does NOT support the new AWS SDK v3 default checksum
      // headers (x-amz-checksum-*, x-amz-sdk-checksum-algorithm). Disable them.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  return _client;
}

export function getBucket() {
  return process.env.R2_BUCKET_NAME;
}

export function publicUrlForKey(key) {
  const base = process.env.R2_PUBLIC_BASE_URL || '';
  if (!base) return null;
  return `${base.replace(/\/$/, '')}/${key}`;
}

export async function getPresignedUploadUrl(key, contentType, expiresInSec = 600) {
  const client = getR2Client();
  const cmd = new PutObjectCommand({
    Bucket: getBucket(),
    Key: key,
    ContentType: contentType,
  });
  const url = await getSignedUrl(client, cmd, { expiresIn: expiresInSec });
  return url;
}

export async function deleteR2Object(key) {
  const client = getR2Client();
  await client.send(new DeleteObjectCommand({ Bucket: getBucket(), Key: key }));
}
