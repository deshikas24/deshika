import { passwordProblem } from "./password";
import { createServerFn } from "@tanstack/react-start";
import { OWNER_ADMIN_EMAIL } from "./admin-owner";

export const getAdminSetupStatus = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/lib/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("admin_setup_open");
  if (error) {
    console.error("admin_setup_open failed", error);
    return { open: false };
  }
  return { open: data === true };
});

export const createFirstAdmin = createServerFn({ method: "POST" })
  .inputValidator((input: { email: string; password: string; fullName: string }) => {
    const email = String(input?.email ?? "").trim().toLowerCase();
    const password = String(input?.password ?? "");
    const fullName = String(input?.fullName ?? "").trim().slice(0, 100);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    const rule = passwordProblem(password);
    if (rule) throw new Error(rule);
    if (email !== OWNER_ADMIN_EMAIL) throw new Error(`The first admin account must use ${OWNER_ADMIN_EMAIL}.`);
    return { email, password, fullName };
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/lib/supabase/client.server");
    const { data: open } = await supabaseAdmin.rpc("admin_setup_open");
    if (open !== true) return { ok: false as const, error: "Setup is already complete. Please sign in." };

    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (error || !created.user) {
      console.error("createUser failed", error);
      return { ok: false as const, error: error?.message ?? "Could not create the account." };
    }
    const { data: claimed, error: claimError } = await supabaseAdmin.rpc("claim_first_admin", { p_user_id: created.user.id });
    if (claimError || claimed !== true) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      return { ok: false as const, error: "Setup is already complete. Please sign in." };
    }
    return { ok: true as const };
  });
