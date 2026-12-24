import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';

const s3 = new S3Client({});

export const handler = async (event: {
    arguments: { contentType?: string };
    identity?: { sub?: string };
}) => {
    const userId = event.identity?.sub;
    if (!userId) {
        throw new Error('Unauthorized: user must be signed in.');
    }

    const bucketName = process.env.PRESCRIPTION_BUCKET_NAME;
    if (!bucketName) {
        throw new Error('Missing PRESCRIPTION_BUCKET_NAME environment variable.');
    }

    const contentType = event.arguments.contentType || 'image/jpeg';
    const extension = contentType === 'image/png' ? 'png' : 'jpg';
    const key = `prescriptions/${userId}/${randomUUID()}.${extension}`;

    const command = new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        ContentType: contentType,
    });

    // URL expires in 5 minutes (300 seconds)
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

    return { uploadUrl, key };
};
