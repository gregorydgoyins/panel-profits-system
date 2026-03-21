import { useState } from "react";
import { supabase } from "../lib/supabaseClient";

export default function LoginPage() {
  const [email, setEmail] = useState("");

  async function signIn(e: any) {
    e.preventDefault();
    await supabase.auth.signInWithOtp({ email });
    alert("Magic link sent.");
  }

  return (
    <div style={{ padding: "2rem", color: "#fff" }}>
      <h1>Login</h1>
      <form onSubmit={signIn}>
        <input
          style={{ padding: "0.5rem", marginTop: "1rem", width: "100%" }}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button
          style={{ marginTop: "1rem", padding: "0.75rem", width: "100%" }}
        >
          Send Magic Link
        </button>
      </form>
    </div>
  );
}
