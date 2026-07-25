import { useState } from 'react';
import { XIcon, PlusIcon } from '../../../shared/components/Icon';
import { Button } from '../../../shared/components/Button';

interface Props {
  onConfirm: (pregunta: string, opciones: string[]) => void;
  onClose: () => void;
}

export function PollCreatorModal({ onConfirm, onClose }: Props) {
  const [pregunta,  setPregunta]  = useState('');
  const [opciones,  setOpciones]  = useState(['', '']);

  const addOpcion = () => {
    if (opciones.length >= 6) return;
    setOpciones((prev) => [...prev, '']);
  };

  const removeOpcion = (idx: number) => {
    if (opciones.length <= 2) return;
    setOpciones((prev) => prev.filter((_, i) => i !== idx));
  };

  const setOpcion = (idx: number, val: string) => {
    setOpciones((prev) => prev.map((o, i) => (i === idx ? val : o)));
  };

  const valid = pregunta.trim().length > 0 && opciones.filter((o) => o.trim()).length >= 2;

  const submit = () => {
    if (!valid) return;
    onConfirm(pregunta.trim(), opciones.map((o) => o.trim()).filter(Boolean));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="w-full max-w-md rounded-[var(--radius-xl)] border border-[var(--c-border)] bg-[var(--c-bg-soft)] shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--c-border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="text-lg">📊</span>
            <h2 className="text-base font-semibold">Crear encuesta</h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-text)] transition-colors"
          >
            <XIcon size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-5 px-5 py-5">

          {/* Pregunta */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Pregunta
            </label>
            <input
              autoFocus
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              placeholder="¿Cuál es tu pregunta?"
              maxLength={200}
              className="w-full rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-2 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:outline-none focus:shadow-[var(--field-shadow-focus)] transition-[border-color,box-shadow]"
            />
          </div>

          {/* Opciones */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--c-text-subtle)]">
              Opciones
            </label>
            <ul className="space-y-2">
              {opciones.map((op, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--c-border)] text-[10px] font-bold text-[var(--c-text-subtle)]">
                    {idx + 1}
                  </span>
                  <input
                    value={op}
                    onChange={(e) => setOpcion(idx, e.target.value)}
                    placeholder={`Opción ${idx + 1}`}
                    maxLength={100}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') { e.preventDefault(); addOpcion(); }
                    }}
                    className="flex-1 rounded-[var(--radius-md)] border border-[var(--c-border)] bg-[var(--field-bg)] px-3 py-1.5 text-sm text-[var(--c-text)] placeholder:text-[var(--c-text-subtle)] focus:border-[var(--c-primary)] focus:outline-none transition-[border-color]"
                  />
                  {opciones.length > 2 && (
                    <button
                      onClick={() => removeOpcion(idx)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-[var(--c-text-subtle)] hover:bg-[var(--c-bg-raised)] hover:text-[var(--c-danger)] transition-colors"
                    >
                      <XIcon size={12} />
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {opciones.length < 6 && (
              <button
                onClick={addOpcion}
                className="mt-2 flex items-center gap-1.5 text-xs text-[var(--c-text-muted)] hover:text-[var(--c-primary)] transition-colors"
              >
                <PlusIcon size={13} />
                Agregar opción
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-[var(--c-border)] px-5 py-4">
          <Button variant="ghost" size="sm" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" size="sm" disabled={!valid} onClick={submit}>
            Crear encuesta
          </Button>
        </div>
      </div>
    </div>
  );
}
