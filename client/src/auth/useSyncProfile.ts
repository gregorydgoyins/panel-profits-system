import { useEffect } from "react";
import { supabase } from "../lib/supabaseClient";

export function useSyncProfile(session: any) {
  useEffect(() => {
    async function sync() {
      if (!session?.user) return;

      await supabase.from("profiles").upsert({
        id: session.user.id,
        email: session.user.email,
        theme: "dark",
        tier: "free",
        avatar: null
      });
    }

    sync();
  }, [session]);
}
