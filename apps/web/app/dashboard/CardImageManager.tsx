'use client';

import { useState } from 'react';

type Props = {
  cardId: string;
  initialImageUrl: string | null;
};

type UploadSignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  folder: string;
  signature: string;
};

export default function CardImageManager({ cardId, initialImageUrl }: Props) {
  const [imageUrl, setImageUrl] = useState(initialImageUrl);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function upload(file: File) {
    setMessage('');

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setMessage('Choose a JPG, PNG, or WebP image.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage('Image must be 5 MB or smaller.');
      return;
    }

    setBusy(true);

    try {
      const signatureResponse = await fetch(
        `/api/cards/${encodeURIComponent(cardId)}/image-signature`,
        { method: 'POST' },
      );

      const signatureData = await signatureResponse.json();

      if (!signatureResponse.ok) {
        throw new Error(signatureData.message || 'Upload authorization failed.');
      }

      const signature = signatureData as UploadSignature;
      const form = new FormData();

      form.append('file', file);
      form.append('api_key', signature.apiKey);
      form.append('timestamp', String(signature.timestamp));
      form.append('folder', signature.folder);
      form.append('signature', signature.signature);

      const uploadResponse = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(signature.cloudName)}/image/upload`,
        { method: 'POST', body: form },
      );

      const uploaded = await uploadResponse.json();

      if (!uploadResponse.ok || !uploaded.secure_url || !uploaded.public_id) {
        throw new Error(uploaded.error?.message || 'Cloudinary upload failed.');
      }

      const saveResponse = await fetch(
        `/api/cards/${encodeURIComponent(cardId)}/image`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageUrl: uploaded.secure_url,
            imagePublicId: uploaded.public_id,
          }),
        },
      );

      const saved = await saveResponse.json();

      if (!saveResponse.ok) {
        throw new Error(saved.message || 'Could not save image to card.');
      }

      setImageUrl(saved.imageUrl || uploaded.secure_url);
      setMessage('Profile picture updated.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage('');

    try {
      const response = await fetch(
        `/api/cards/${encodeURIComponent(cardId)}/image`,
        { method: 'DELETE' },
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || 'Could not remove image.');
      }

      setImageUrl(null);
      setMessage('Profile picture removed.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Removal failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-5 rounded-xl border border-slate-800 bg-slate-950 p-4">
      <p className="mb-3 text-sm font-semibold text-slate-200">
        Profile picture
      </p>

      <div className="flex flex-wrap items-center gap-4">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt="Business card profile"
            className="h-16 w-16 rounded-2xl border border-slate-700 object-cover"
          />
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-slate-700 text-xs text-slate-500">
            No photo
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <label className="cursor-pointer rounded-lg bg-cyan-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300">
            {busy ? 'Please wait...' : imageUrl ? 'Replace picture' : 'Upload picture'}

            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void upload(file);
                event.currentTarget.value = '';
              }}
            />
          </label>

          {imageUrl && (
            <button
              type="button"
              onClick={() => void remove()}
              disabled={busy}
              className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-red-300 hover:bg-slate-900 disabled:opacity-50"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      <p className="mt-2 text-xs text-slate-500">
        JPG, PNG, or WebP. Maximum file size: 5 MB.
      </p>

      {message && (
        <p role="status" className="mt-2 text-sm text-cyan-300">
          {message}
        </p>
      )}
    </div>
  );
}
