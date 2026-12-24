/** Exact health consent words shown beside the signup checkbox. */
export const HEALTH_CONSENT_TEXT =
  "I agree that Mamagist can use my health information, like my pregnancy dates, my chats with Debby and my voice if I use the microphone or voice call, to guide me. I can take this back by deleting my account.";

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
