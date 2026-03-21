import { supabase } from "./supabaseClient";

const BACKEND_URL = '';
const TIMEOUT = 12000; // 12 seconds

function timeoutPromise(ms: number) {
  return new Promise((_, reject) =>
    setTimeout(() => reject(new Error("Request timed out")), ms)
  );
}

async function request(path: string, options: RequestInit = {}) {
  const url = `${BACKEND_URL}${path}`;

  // Attach Supabase auth if user is logged in
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const headers: any = {
    "Content-Type": "application/json",
    ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
    ...(options.headers || {}),
  };

  const requestPromise = fetch(url, { ...options, headers });

  return Promise.race([requestPromise, timeoutPromise(TIMEOUT)])
    .then((res: any) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .catch((err) => {
      console.error("API error:", err);
      throw err;
    });
}

export const api = {
  get: (path: string) => request(path),
  post: (path: string, body: any) =>
    request(path, {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
