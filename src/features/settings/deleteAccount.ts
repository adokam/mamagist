import { supabase } from "@/integrations/supabase/client";

/** The exact word she must type to confirm deleting her account. */
export const DELETE_CONFIRM_WORD = "DELETE";

/** Delete stays disabled until the box holds exactly DELETE. */
export function canDeleteAccount(input: string): boolean {
  return input === DELETE_CONFIRM_WORD;
}

export type DeleteAccountResult = { ok: true } | { ok: false; error?: string };

/** Calls the delete-account edge function, which deletes her account and
 * data on the server. The service worker never caches this call: it is a
 * POST to an edge function (see public/sw.js). Never logs anything. */
export async function deleteMyAccount(): Promise<DeleteAccountResult> {
  try {
    const { data, error } = await supabase.functions.invoke<{
      ok: boolean;
      error?: string;
    }>("delete-account", { body: { confirm: DELETE_CONFIRM_WORD } });
    if (error) return { ok: false };
    if (data?.ok === true) return { ok: true };
    return { ok: false, error: data?.error };
  } catch {
    return { ok: false };
  }
}
