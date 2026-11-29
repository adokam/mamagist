/** User metadata sent with supabase.auth.signUp on signup step 1.
 * The server trigger reads these and stamps the matching *_at columns on
 * private_profiles. No date is ever sent from the phone — the server uses
 * now() when the matching flag is true. */
export function buildSignupMetadata(fullName: string) {
  return {
    full_name: fullName,
    terms_accepted: true,
    health_consent: true,
  };
}
