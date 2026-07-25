import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../../app/providers/SessionProvider';
import { fetchMyProfile, type MyProfile } from './service';

export function useMyProfile() {
  const { user } = useSession();
  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(() => {
    if (!user?.id) { setProfile(null); return; }
    let active = true;
    setLoading(true);
    fetchMyProfile(user.id)
      .then((p) => { if (active) setProfile(p); })
      .catch(() => { if (active) setProfile(null); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load]);

  return { profile, loading, fallbackName: user?.email ?? 'Usuario', refresh: load };
}
