import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase/client';

/** Opens the gallery for a square photo. Returns its local uri, or null if cancelled. */
export async function pickAvatar(): Promise<{ uri: string; mimeType: string } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg' };
}

/**
 * Uploads to the `avatars` bucket under `{user_id}/` (the only folder the owner can
 * write) and saves the public URL on the profile.
 */
export async function uploadAvatar(userId: string, image: { uri: string; mimeType: string }): Promise<string> {
  const ext = image.mimeType === 'image/png' ? 'png' : image.mimeType === 'image/webp' ? 'webp' : 'jpg';
  const path = `${userId}/avatar-${Date.now()}.${ext}`;
  const bytes = await new File(image.uri).arrayBuffer();

  const { error } = await supabase.storage.from('avatars').upload(path, bytes, {
    contentType: image.mimeType,
    upsert: false,
  });
  if (error) throw error;

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  const { error: profileError } = await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', userId);
  if (profileError) throw profileError;
  return data.publicUrl;
}
