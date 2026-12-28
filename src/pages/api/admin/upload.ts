import type { APIRoute } from 'astro';
import { json } from '../../../lib/server/http';
import { saveUpload } from '../../../lib/server/media';

export const POST: APIRoute = async ({ request }) => {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    return json({ ok: false, error: 'Expected a multipart file upload.' }, 415);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ ok: false, error: 'Upload failed before the file arrived. Try again.' }, 400);
  }

  const entry = form.get('file');
  if (!(entry instanceof File)) {
    return json({ ok: false, error: 'No file was included.' }, 400);
  }

  try {
    const result = await saveUpload(entry);
    if (!result.ok) return json({ ok: false, error: result.error }, result.status ?? 400);
    return json({ ok: true, media: result.media }, 201);
  } catch (error) {
    console.error('[upload] failed', error);
    return json({ ok: false, error: 'Could not process that file on the server. Try a different file.' }, 500);
  }
};
