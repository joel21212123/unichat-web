import { useEffect, useRef, useState } from 'react';
import { XIcon, PlusIcon } from '../../../shared/components/Icon';
import { Button } from '../../../shared/components/Button';
import { createHistoria } from '../service';

const COLORS = [
  '#6366f1', // indigo
  '#0ea5e9', // sky
  '#10b981', // emerald
  '#f59e0b', // amber
  '#ec4899', // pink
  '#ef4444', // red
  '#8b5cf6', // violet
  '#14b8a6', // teal
];

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

interface Props {
  userId: string;
  onCreated: () => void;
  onClose: () => void;
}

export function CreateStoryModal({ userId, onCreated, onClose }: Props) {
  const [texto,    setTexto]    = useState('');
  const [color,    setColor]    = useState(COLORS[0]);
  const [imgFile,  setImgFile]  = useState<File | null>(null);
  const [imgPreview, setImgPreview] = useState<string | null>(null);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const valid = texto.trim().length > 0 || imgFile !== null;

  // Revocar blob URL al desmontar o cambiar imagen
  useEffect(() => {
    return () => {
      if (imgPreview) URL.revokeObjectURL(imgPreview);
    };
  }, [imgPreview]);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    e.target.value = '';
    if (!ALLOWED_IMAGE_TYPES.has(f.type)) {
      setError('Solo se permiten imágenes JPG, PNG, GIF o WebP.');
      return;
    }
    if (f.size > MAX_IMAGE_SIZE) {
      setError('La imagen no puede superar los 10 MB.');
      return;
    }
    setError(null);
    setImgFile(f);
    setImgPreview(URL.createObjectURL(f));
  };

  const removeImg = () => {
    setImgFile(null);
    if (imgPreview) URL.revokeObjectURL(imgPreview);
    setImgPreview(null);
  };

  const handleSubmit = async () => {
    if (!valid) return;
    setLoading(true);
    setError(null);
    try {
      await createHistoria(userId, texto.trim() || null, imgFile, color);
      onCreated();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al publicar la historia');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-sm rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <h2 className="text-base font-semibold">Nueva historia</h2>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)]"
          >
            <XIcon size={15} />
          </button>
        </div>

        {/* Preview */}
        <div
          className="mx-5 mt-4 flex h-40 items-center justify-center overflow-hidden rounded-[var(--radius-lg)]"
          style={{ background: imgPreview ? 'black' : color }}
        >
          {imgPreview ? (
            <img src={imgPreview} alt="preview" className="max-h-full w-full object-cover" />
          ) : texto ? (
            <p className="px-4 text-center text-lg font-semibold text-white">{texto}</p>
          ) : (
            <span className="text-white/50 text-sm">Vista previa</span>
          )}
        </div>

        {/* Body */}
        <div className="space-y-4 px-5 py-4">

          {/* Textarea */}
          <textarea
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="¿Qué quieres compartir?"
            maxLength={280}
            rows={3}
            className="w-full resize-none rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:outline-none transition-[border-color]"
          />

          {/* Imagen */}
          {!imgFile ? (
            <button
              onClick={() => fileRef.current?.click()}
              className="flex w-full items-center gap-2 rounded-[var(--radius-md)] border border-dashed border-[var(--c-border)] px-3 py-2 text-sm text-[var(--c-text-subtle)] hover:border-[var(--c-primary)]/50 hover:text-[var(--c-text)] transition-colors"
            >
              <PlusIcon size={14} />
              Agregar imagen
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--c-bg-raised)] px-3 py-2">
              <span className="flex-1 truncate text-xs">{imgFile.name}</span>
              <button onClick={removeImg} className="text-[var(--c-text-subtle)] hover:text-[var(--c-danger)]">
                <XIcon size={13} />
              </button>
            </div>
          )}
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" className="hidden" onChange={handleFile} />

          {/* Colores */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">Color de fondo</p>
            <div className="flex gap-2 flex-wrap">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  title={c}
                  style={{ background: c }}
                  className={[
                    'h-7 w-7 rounded-full transition-transform hover:scale-110',
                    c === color ? 'ring-2 ring-offset-2 ring-[var(--c-text)] scale-110' : '',
                  ].join(' ')}
                />
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs text-[var(--c-danger)]">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-[var(--c-border)] px-5 py-4">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" size="sm" disabled={!valid} loading={loading} onClick={handleSubmit}>
            Publicar historia
          </Button>
        </div>
      </div>
    </div>
  );
}
