import { useState } from 'react';
import { supabase } from '../../../lib/supabase';
import { safeDbCall } from '../../../utils/dbResilience';
import { acceptedImageTypes } from './richTextUtils';

export function useEmailImageUpload(onError: (message: string) => void) {
  const [uploading, setUploading] = useState(false);

  const uploadImage = async (file: File): Promise<string | null> => {
    if (!acceptedImageTypes.includes(file.type)) {
      onError('Escolha uma imagem PNG, JPEG, WebP ou GIF.');
      return null;
    }
    setUploading(true);
    try {
      const cleanName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-').replace(/-+/g, '-');
      const path = `templates/${Date.now()}-${crypto.randomUUID()}-${cleanName}`;
      const upload = await safeDbCall(async () => {
        const result = await supabase.storage.from('email-assets').upload(path, file, { contentType: file.type, upsert: false });
        return { data: result.data, error: result.error };
      }, { label: 'EmailTemplate_ImageUpload', retries: 1 });
      if (upload.error || !upload.data) throw new Error(upload.error instanceof Error ? upload.error.message : String((upload.error as { message?: string } | null)?.message || 'Não foi possível enviar a imagem.'));
      return supabase.storage.from('email-assets').getPublicUrl(upload.data.path).data.publicUrl;
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Não foi possível enviar a imagem.');
      return null;
    } finally {
      setUploading(false);
    }
  };

  return { uploadImage, uploading };
}
