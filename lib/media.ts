import { supabase } from './supabase';

const MEDIA_BUCKET = 'media';

const fileExtension = (file: File) => {
  const extension = file.name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '');
  return extension || file.type.split('/').pop()?.replace(/[^a-z0-9]/g, '') || 'bin';
};

export const uploadPublicMedia = async (
  file: File,
  userId: string,
  scope: 'avatars' | 'posts' | 'messages',
) => {
  const path = `${userId}/${scope}/${crypto.randomUUID()}.${fileExtension(file)}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    cacheControl: '31536000',
    contentType: file.type,
    upsert: false,
  });

  if (error) throw error;

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  return { path, publicUrl: data.publicUrl };
};

export const removePublicMedia = async (path: string) => {
  await supabase.storage.from(MEDIA_BUCKET).remove([path]);
};
