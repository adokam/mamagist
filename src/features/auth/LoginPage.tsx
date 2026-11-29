import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { Loader2, Lock, Mail } from "lucide-react";
import { useState, type FormEvent } from "react";

import { PrimaryButton } from "@/components/Buttons";
import { AuthHero, AuthSheet, AuthSwitch } from "@/features/auth/AuthHero";
import { PageHeader } from "@/components/PageHeader";
import { TextInput } from "@/components/TextInput";
import { useAuth } from "@/features/auth/AuthProvider";
import { supabase } from "@/integrations/supabase/client";
import { signOutMessage } from "@/config/session";

import { friendlyAuthError } from "./authErrors";
import { FormError, FormField } from "./FormField";
import { PasswordInput } from "./PasswordInput";
import { fieldErrors, loginSchema, type LoginValues } from "./validation";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { inactivitySignedOut } = useAuth();
  const accountDeleted =
    (location.state as { accountDeleted?: boolean } | null)?.accountDeleted === true;
  const [values, setValues] = useState<LoginValues>({ email: "", password: "" });
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const parsed = loginSchema.safeParse(values);
  const errors = fieldErrors(parsed.success ? undefined : parsed.error);
  const show = (field: keyof LoginValues) => (touched[field] ? errors[field] : undefined);
  const touch = (field: keyof LoginValues) => () => setTouched((t) => ({ ...t, [field]: true }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const result = loginSchema.safeParse(values);
    if (!result.success) {
      setTouched({ email: true, password: true });
      return;
    }
    if (submitting) return;

    setSubmitting(true);
    setFormError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword(result.data);
      if (error) {
        setFormError(friendlyAuthError(error, "login"));
        return;
      }
      await navigate({ to: "/home", replace: true });
    } catch (error) {
      setFormError(friendlyAuthError(error, "login"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-dvh flex-col bg-background">
      <AuthHero />
      <AuthSheet>
        <AuthSwitch active="login" />
        <div className="mt-6">
          <PageHeader title="Welcome back" />
        </div>
        {accountDeleted ? (
          <p className="mt-3 text-base leading-relaxed font-semibold text-foreground">
            Your account and data have been deleted.
          </p>
        ) : null}
        {inactivitySignedOut ? (
          <p className="mt-3 text-base leading-relaxed font-semibold text-foreground">
            {signOutMessage()}
          </p>
        ) : null}

        <form noValidate onSubmit={onSubmit} className="mt-6 flex flex-1 flex-col">
          <div className="space-y-5">
            <FormField id="email" label="Email" error={show("email")}>
              <TextInput
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={255}
                icon={<Mail className="h-5 w-5" aria-hidden />}
                value={values.email}
                onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
                onBlur={touch("email")}
                aria-invalid={Boolean(show("email"))}
                aria-describedby={show("email") ? "email-error" : undefined}
              />
            </FormField>

            <FormField id="password" label="Password" error={show("password")}>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="current-password"
                icon={<Lock className="h-5 w-5" aria-hidden />}
                value={values.password}
                onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
                onBlur={touch("password")}
                aria-invalid={Boolean(show("password"))}
                aria-describedby={show("password") ? "password-error" : undefined}
              />
              <div className="mt-2 text-right">
                <Link to="/forgot-password" className="font-bold text-primary">
                  Forgot password?
                </Link>
              </div>
            </FormField>
          </div>

          <div className="mt-auto space-y-4 pt-8">
            <FormError message={formError} />
            <PrimaryButton type="submit" disabled={submitting} aria-busy={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden />
                  Logging in…
                </>
              ) : (
                "Log in"
              )}
            </PrimaryButton>
            <p className="text-center text-base text-foreground">
              New here?{" "}
              <Link to="/signup" className="font-bold underline underline-offset-4">
                Create an account
              </Link>
            </p>
          </div>
        </form>
      </AuthSheet>
    </main>
  );
}
