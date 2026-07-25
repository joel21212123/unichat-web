import { supabase, db } from '../../shared/lib/supabase';

// ─── Tipos ─────────────────────────────────────────────────────────────────

export interface StickerItem {
  id: string;
  packId: string;
  imagenUrl: string;
  nombre: string | null;
}

export interface StickerPack {
  id: string;
  nombre: string;
  stickers: StickerItem[];
}

// ─── Queries ───────────────────────────────────────────────────────────────

/** Devuelve todos los packs del usuario con sus stickers. */
export async function listMyPacks(userId: string): Promise<StickerPack[]> {
  const { data: packs, error } = await db('chat')
    .from('sticker_pack')
    .select('id, nombre')
    .eq('usuario_id', userId)
    .order('created_at', { ascending: true });

  if (error) throw new Error(error.message);
  if (!packs?.length) return [];

  const packIds = (packs as any[]).map((p) => p.id as string);

  const { data: stickers } = await db('chat')
    .from('sticker')
    .select('id, pack_id, imagen_url, nombre')
    .in('pack_id', packIds)
    .order('created_at', { ascending: true });

  const stickersByPack = new Map<string, StickerItem[]>();
  for (const s of (stickers ?? []) as any[]) {
    const list = stickersByPack.get(s.pack_id) ?? [];
    list.push({ id: s.id, packId: s.pack_id, imagenUrl: s.imagen_url, nombre: s.nombre });
    stickersByPack.set(s.pack_id, list);
  }

  return (packs as any[]).map((p) => ({
    id:       p.id,
    nombre:   p.nombre,
    stickers: stickersByPack.get(p.id) ?? [],
  }));
}

// ─── Mutaciones ────────────────────────────────────────────────────────────

/** Crea un nuevo pack vacío. */
export async function createPack(userId: string, nombre: string): Promise<StickerPack> {
  const { data, error } = await db('chat')
    .from('sticker_pack')
    .insert({ usuario_id: userId, nombre: nombre.trim() })
    .select('id, nombre')
    .single();

  if (error) throw new Error(error.message);
  return { id: (data as any).id, nombre: (data as any).nombre, stickers: [] };
}

/** Elimina un pack y todos sus stickers (ON DELETE CASCADE en BD). */
export async function deletePack(packId: string): Promise<void> {
  const { error } = await db('chat')
    .from('sticker_pack')
    .delete()
    .eq('id', packId);
  if (error) throw new Error(error.message);
}

/**
 * Sube una imagen al bucket `stickers` y la registra en la tabla `sticker`.
 * Devuelve el nuevo StickerItem.
 */
export async function uploadSticker(
  userId: string,
  packId: string,
  file: File,
  nombre?: string,
): Promise<StickerItem> {
  const ext  = file.name.split('.').pop()?.toLowerCase() ?? 'png';
  const path = `${userId}/${packId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from('stickers')
    .upload(path, file, { contentType: file.type, upsert: false });
  if (uploadErr) throw new Error(uploadErr.message);

  const { data: urlData } = supabase.storage.from('stickers').getPublicUrl(path);
  const imagenUrl = urlData.publicUrl;

  const { data, error } = await db('chat')
    .from('sticker')
    .insert({ pack_id: packId, usuario_id: userId, imagen_url: imagenUrl, nombre: nombre ?? null })
    .select('id, pack_id, imagen_url, nombre')
    .single();

  if (error) throw new Error(error.message);
  return {
    id:        (data as any).id,
    packId:    (data as any).pack_id,
    imagenUrl: (data as any).imagen_url,
    nombre:    (data as any).nombre,
  };
}

/** Elimina un sticker de la BD (el archivo en Storage queda como limpieza futura). */
export async function deleteSticker(stickerId: string): Promise<void> {
  const { error } = await db('chat')
    .from('sticker')
    .delete()
    .eq('id', stickerId);
  if (error) throw new Error(error.message);
}
