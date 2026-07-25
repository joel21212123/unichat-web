import { useEffect, useRef, useState } from 'react';
import { XIcon, PlusIcon, TrashIcon, UploadIcon } from '../../shared/components/Icon';
import { Button } from '../../shared/components/Button';
import {
  listMyPacks, createPack, uploadSticker, deletePack, deleteSticker,
  type StickerPack, type StickerItem,
} from './service';

interface Props {
  userId: string;
  onSend: (sticker: StickerItem) => void;
  onClose: () => void;
}

export function StickerPanel({ userId, onSend, onClose }: Props) {
  const [packs,       setPacks]       = useState<StickerPack[]>([]);
  const [activePack,  setActivePack]  = useState<string | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [managing,    setManaging]    = useState(false);

  const load = () => {
    setLoading(true);
    listMyPacks(userId)
      .then((data) => {
        setPacks(data);
        if (data.length && !activePack) setActivePack(data[0].id);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const currentPack = packs.find((p) => p.id === activePack);

  return (
    <div className="absolute bottom-full mb-2 left-0 z-30 w-80 rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl overflow-hidden">
      {managing ? (
        <PackManager
          userId={userId}
          packs={packs}
          onChanged={load}
          onClose={() => setManaging(false)}
        />
      ) : (
        <>
          {/* ── Tabs de packs ── */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--c-border)] px-2 py-1.5 scrollbar-none">
            {packs.map((p) => (
              <button
                key={p.id}
                onClick={() => setActivePack(p.id)}
                title={p.nombre}
                className={[
                  'shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  activePack === p.id
                    ? 'bg-[var(--c-primary-soft)] text-[var(--c-primary)]'
                    : 'text-[var(--c-text-muted)] hover:bg-[var(--c-bg-raised)]',
                ].join(' ')}
              >
                {p.nombre}
              </button>
            ))}
            <button
              onClick={() => setManaging(true)}
              title="Gestionar stickers"
              className="ml-auto shrink-0 flex h-6 w-6 items-center justify-center rounded text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
            >
              ⚙️
            </button>
            <button onClick={onClose} className="shrink-0 flex h-6 w-6 items-center justify-center rounded text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)]">
              <XIcon size={13} />
            </button>
          </div>

          {/* ── Grid de stickers ── */}
          <div className="h-56 overflow-y-auto p-2">
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-[var(--c-primary)] border-t-transparent" />
              </div>
            ) : !packs.length ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                <span className="text-3xl">🏷️</span>
                <p className="text-xs text-[var(--c-text-muted)]">Aún no tienes stickers.<br />Crea un pack para empezar.</p>
                <button
                  onClick={() => setManaging(true)}
                  className="rounded-md bg-[var(--c-primary)] px-3 py-1.5 text-xs font-medium text-white hover:opacity-90"
                >
                  Crear pack
                </button>
              </div>
            ) : !currentPack?.stickers.length ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                <span className="text-2xl">📭</span>
                <p className="text-xs text-[var(--c-text-muted)]">Este pack está vacío.<br />Agrega stickers desde ⚙️</p>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                {currentPack.stickers.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => { onSend(s); onClose(); }}
                    title={s.nombre ?? undefined}
                    className="group relative aspect-square rounded-[var(--radius-md)] p-1 transition-all hover:bg-[var(--c-bg-raised)] hover:scale-105 active:scale-95"
                  >
                    <img
                      src={s.imagenUrl}
                      alt={s.nombre ?? 'Sticker'}
                      className="h-full w-full object-contain"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Gestor de packs ───────────────────────────────────────────────────────────

function PackManager({
  userId, packs, onChanged, onClose,
}: {
  userId: string;
  packs: StickerPack[];
  onChanged: () => void;
  onClose: () => void;
}) {
  const [selectedPack, setSelectedPack] = useState<string | null>(packs[0]?.id ?? null);
  const [newPackName,  setNewPackName]  = useState('');
  const [creating,     setCreating]     = useState(false);
  const [uploading,    setUploading]    = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const currentPack = packs.find((p) => p.id === selectedPack);

  const handleCreatePack = async () => {
    if (!newPackName.trim()) return;
    setCreating(true);
    try {
      await createPack(userId, newPackName);
      setNewPackName('');
      onChanged();
    } catch { /* silencioso */ } finally { setCreating(false); }
  };

  const handleDeletePack = async (packId: string) => {
    if (!confirm('¿Eliminar este pack y todos sus stickers?')) return;
    await deletePack(packId).catch(() => {});
    if (selectedPack === packId) setSelectedPack(packs.find((p) => p.id !== packId)?.id ?? null);
    onChanged();
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length || !selectedPack) return;
    e.target.value = '';
    setUploading(true);
    try {
      await Promise.all(files.map((f) => uploadSticker(userId, selectedPack, f)));
      onChanged();
    } catch { /* silencioso */ } finally { setUploading(false); }
  };

  const handleDeleteSticker = async (stickerId: string) => {
    await deleteSticker(stickerId).catch(() => {});
    onChanged();
  };

  return (
    <div className="flex flex-col h-80">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--c-border)] px-3 py-2">
        <h3 className="text-sm font-semibold">Mis stickers</h3>
        <button onClick={onClose} className="flex h-6 w-6 items-center justify-center rounded text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)]">
          <XIcon size={13} />
        </button>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Columna izquierda: packs */}
        <div className="flex w-28 shrink-0 flex-col border-r border-[var(--c-border)]">
          <div className="flex-1 overflow-y-auto py-1">
            {packs.map((p) => (
              <div
                key={p.id}
                className={[
                  'group flex cursor-pointer items-center justify-between gap-1 px-2 py-1.5 transition-colors',
                  selectedPack === p.id ? 'bg-[var(--c-primary-soft)]' : 'hover:bg-[var(--c-bg-raised)]',
                ].join(' ')}
                onClick={() => setSelectedPack(p.id)}
              >
                <span className="truncate text-xs font-medium">{p.nombre}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); void handleDeletePack(p.id); }}
                  className="hidden group-hover:flex h-4 w-4 shrink-0 items-center justify-center rounded text-[var(--c-danger)] hover:bg-[var(--c-danger-soft)]"
                >
                  <TrashIcon size={10} />
                </button>
              </div>
            ))}
          </div>

          {/* Crear pack */}
          <div className="border-t border-[var(--c-border)] p-1.5 space-y-1">
            <input
              value={newPackName}
              onChange={(e) => setNewPackName(e.target.value)}
              placeholder="Nuevo pack…"
              onKeyDown={(e) => { if (e.key === 'Enter') void handleCreatePack(); }}
              className="w-full rounded border border-[var(--c-border)] bg-[var(--field-bg)] px-1.5 py-1 text-[11px] focus:border-[var(--c-primary)] focus:outline-none"
            />
            <Button
              variant="primary"
              size="sm"
              full
              loading={creating}
              disabled={!newPackName.trim()}
              onClick={handleCreatePack}
            >
              <PlusIcon size={11} />
            </Button>
          </div>
        </div>

        {/* Columna derecha: stickers del pack seleccionado */}
        <div className="flex flex-1 flex-col overflow-hidden">
          {!currentPack ? (
            <div className="flex flex-1 items-center justify-center text-xs text-[var(--c-text-muted)]">
              Selecciona un pack
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-1.5">
                {currentPack.stickers.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-xs text-[var(--c-text-muted)] text-center px-2">
                    Pack vacío. Sube imágenes abajo.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1">
                    {currentPack.stickers.map((s) => (
                      <div key={s.id} className="group relative aspect-square rounded overflow-hidden border border-[var(--c-border)]">
                        <img src={s.imagenUrl} alt={s.nombre ?? ''} className="h-full w-full object-contain p-0.5" loading="lazy" />
                        <button
                          onClick={() => void handleDeleteSticker(s.id)}
                          className="absolute inset-0 hidden items-center justify-center bg-black/50 text-white group-hover:flex"
                        >
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Subir stickers */}
              <div className="border-t border-[var(--c-border)] p-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*,.webp,.gif"
                  multiple
                  className="hidden"
                  onChange={handleUpload}
                />
                <Button
                  variant="ghost"
                  size="sm"
                  full
                  loading={uploading}
                  onClick={() => fileRef.current?.click()}
                  leading={<UploadIcon size={13} />}
                >
                  {uploading ? 'Subiendo…' : 'Subir stickers'}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
