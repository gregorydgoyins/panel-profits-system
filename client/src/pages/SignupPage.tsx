import { useState } from "react";
import { supabase } from "../lib/supabaseClient";

export default function SignupPage() {
  const [email, setEmail] = useState("");

  async function signUp(e: any) {
    e.preventDefault();
    await supabase.auth.signUp({ email });
    alert("Signup email sent.");
  }

  return (
    <div style={{ padding: "2rem", color: "#fff" }}>
      <h1>Sign Up</h1>
      <form onSubmit={signUp}>
        <input
          style={{ padding: "0.5rem", marginTop: "1rem", width: "100%" }}
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button style={{ marginTop: "1rem", padding: "0.75rem", width: "100%" }}>
          Create Account
        </button>
      </form>
    </div>
  );
}
