import { supabase } from "../../lib/supabaseClient";

export default function LogoutButton() {
  return (
    <button
      onClick={() => supabase.auth.signOut()}
      style={{
        padding: "0.5rem 1rem",
        background: "#900",
        border: "none",
        color: "#fff",
        cursor: "pointer",
        borderRadius: "8px",
        marginLeft: "1rem"
      }}
    >
      Logout
    </button>
  );
}
