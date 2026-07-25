import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import { useCourses } from '../academic/hooks';
import {
  listDocuments,
  uploadDocument,
  getDownloadUrl,
  deleteDocument,
  type Documento,
} from './service';

export function useDocuments() {
  const { user } = useSession();
  const { data: courses, loading: loadingCourses } = useCourses();

  const [docs, setDocs]       = useState<Documento[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  // IDs de grupos del usuario (de useCourses)
  const grupoIds = useMemo(() => courses.map((c) => c.id), [courses]);

  const load = useCallback(async () => {
    if (!grupoIds.length) { setLoading(false); return; }
    setLoading(true);
    setError(null);
    try {
      const data = await listDocuments(grupoIds);
      setDocs(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cargar documentos');
    } finally {
      setLoading(false);
    }
  }, [grupoIds]);

  useEffect(() => {
    if (!loadingCourses) void load();
  }, [load, loadingCourses]);

  const upload = useCallback(async (
    file: File,
    grupoId: string,
    cursoId: string | null,
  ) => {
    if (!user) return;
    setUploading(true);
    setError(null);
    try {
      const nuevo = await uploadDocument(file, grupoId, cursoId, user.id);
      // Enriquecer con nombre del curso
      const curso = courses.find((c) => c.id === grupoId);
      setDocs((prev) => [{
        ...nuevo,
        subidonombre: null,
        cursoNombre: curso?.nombre ?? null,
      }, ...prev]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al subir archivo');
      throw e;
    } finally {
      setUploading(false);
    }
  }, [user, courses]);

  const download = useCallback(async (doc: Documento) => {
    try {
      const url = await getDownloadUrl(doc.storagePath);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.nombre;
      a.click();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al descargar');
    }
  }, []);

  const remove = useCallback(async (doc: Documento) => {
    try {
      await deleteDocument(doc.id, doc.storagePath);
      setDocs((prev) => prev.filter((d) => d.id !== doc.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al eliminar');
    }
  }, []);

  return {
    docs, loading, uploading, error,
    courses, loadingCourses,
    upload, download, remove,
    reload: load,
  };
}
