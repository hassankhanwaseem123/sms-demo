import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';
import { v2 as cloudinary } from 'cloudinary';
import { getCurrentUser } from '@/lib/session';

export const runtime = 'nodejs';

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'];

function cloudinaryConfigured() {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET
  );
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ message: 'No file provided' }, { status: 400 });
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json({ message: 'File is larger than 5MB' }, { status: 400 });
    }
    if (!ALLOWED.includes(file.type)) {
      return NextResponse.json({ message: 'Unsupported file type' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-');
    const folder = `schoolpro/${user.schoolId ?? 'platform'}`;

    if (cloudinaryConfigured()) {
      cloudinary.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
      });
      const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder, resource_type: 'auto', public_id: `${Date.now()}-${safeName.replace(/\.[^.]+$/, '')}` },
          (error, uploaded) => {
            if (error || !uploaded) reject(error ?? new Error('Cloudinary upload failed'));
            else resolve(uploaded as { secure_url: string });
          }
        );
        stream.end(buffer);
      });
      return NextResponse.json({ url: result.secure_url, provider: 'cloudinary' });
    }

    // Local fallback (development / self-hosted). Vercel's filesystem is ephemeral;
    // configure Cloudinary for production deployments.
    const dir = path.join(process.cwd(), 'public', 'uploads', String(user.schoolId ?? 'platform'));
    await mkdir(dir, { recursive: true });
    const filename = `${Date.now()}-${safeName}`;
    await writeFile(path.join(dir, filename), buffer);
    return NextResponse.json({ url: `/uploads/${user.schoolId ?? 'platform'}/${filename}`, provider: 'local' });
  } catch (error) {
    console.error('Upload error', error);
    return NextResponse.json({ message: 'Upload failed. Please try again.' }, { status: 500 });
  }
}
