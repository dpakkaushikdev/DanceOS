"use client";

import Link from "next/link";
import { useActionState, useId, useState } from "react";
import { signUpAction, type AuthActionState } from "@/features/auth/server-actions/auth";
import { AuthShell } from "@/features/auth/components/AuthShell";
import { AuthBackLink } from "@/features/auth/components/AuthBackLink";
import { PasswordField } from "@/features/auth/components/PasswordField";
/* the plain rules, not the Zod schemas — the browser does not load Zod to grey
   a button (5 Oct 2026, see rules.ts); the action re-parses the schema */
import { PASSWORD_MIN, emailProblem, isEmailUsable, isPasswordUsable, passwordProblem } from "@/features/auth/types/rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: AuthActionState = { error: null };

/** SIGN UP — "Start Dancing" from the welcome screen.
 *
 *  RULE 2 NOTE: the prototype has no sign-up screen and no password field
 *  anywhere — its one auth screen is "Sign in or join" with a phone number
 *  (3727-3747), because the prototype's model was passwordless. Splitting join
 *  from sign-in, and asking for a password, is a DELIBERATE DEVIATION at the
 *  user's instruction (7 Sep 2026) and is logged as one. What is kept is the
 *  prototype's anatomy: the ←, the 26px display heading, the sentence that says
 *  what the account IS, the tracked-out labels, the dashed explainer box, the
 *  button that stays grey until the form can be sent, and the legal line. */
export function SignUpForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touched, setTouched] = useState({ email: false, password: false, confirm: false });
  const [state, formAction, isPending] = useActionState(signUpAction, initialState);

  const fieldId = useId();
  const errorId = `${fieldId}-error`;

  /* Only nag once they have left a field — validating mid-typing marks "a@b"
     invalid while somebody is still typing "a@bc.com". */
  const emailIssue = touched.email ? emailProblem(email) : null;
  const passwordIssue = touched.password ? passwordProblem(password) : null;
  const confirmIssue =
    touched.confirm && confirm && confirm !== password ? "Those two passwords don't match" : null;

  const canSubmit = isEmailUsable(email) && isPasswordUsable(password) && confirm === password;

  return (
    <AuthShell
      toast={state.error}
      footer={
        <>
          <p className="text-center text-[12.5px] text-muted-foreground">
            Already dancing with us?{" "}
            <Link
              href="/login/email"
              data-slot="link"
              className="rounded-full font-extrabold text-primary underline-offset-4 hover:underline focus-visible:ring-[2.5px] focus-visible:ring-ring focus-visible:outline-none"
            >
              Log In
            </Link>
          </p>
          {/* THE TWO WORDS ARE LINKS NOW (18 Sep 2026): the pages exist at /legal, so
              the one screen every account passes through can point at them. The
              second sentence is the DPDP consent line (audit row U3): what a person
              agrees to, said on the screen where they agree to it. */}
          <p className="mt-3 text-center text-[10.5px] leading-[1.6] text-muted-foreground">
            By continuing you agree to the{" "}
            <Link href="/legal/terms" data-slot="link" className="font-extrabold text-foreground underline-offset-2 hover:underline focus-visible:ring-[2.5px] focus-visible:ring-ring focus-visible:outline-none">
              Terms
            </Link>{" "}
            &amp;{" "}
            <Link href="/legal/privacy" data-slot="link" className="font-extrabold text-foreground underline-offset-2 hover:underline focus-visible:ring-[2.5px] focus-visible:ring-ring focus-visible:outline-none">
              Privacy Policy
            </Link>
            , and let DanceOS use your details to run the service (DPDP Act, 2023).
          </p>
        </>
      }
    >
      <AuthBackLink href="/login" />

      <h1 className="mt-3.5 mb-1 font-display text-[26px] font-extrabold tracking-[-0.5px]">
        Create your account
      </h1>
      <p className="mb-4 text-[13.5px] leading-[1.6] text-muted-foreground">
        Three quick steps and you&apos;re dancing.
      </p>

      {/* THE STEPS, SAID ONCE (29 Nov 2026, the user: "text easier to understand
          … shorter and precise to the steps for creating a new account") — the
          step you are on is lit; the explainer box under the fields is gone */}
      <ol aria-label="Steps to create an account" data-testid="signup-steps" className="mb-5 flex gap-2">
        {[
          ["1", "Email & password"],
          ["2", "Confirm your email"],
          ["3", "Set up your profile"],
        ].map(([n, words], i) => (
          <li
            key={n}
            aria-current={i === 0 ? "step" : undefined}
            className={`flex flex-1 flex-col gap-1.5 rounded-[12px] border px-2.5 py-2 ${i === 0 ? "border-primary bg-primary/10" : "border-border"}`}
          >
            <span className={`text-[10px] font-black tracking-[0.8px] ${i === 0 ? "text-primary" : "opacity-60"}`}>STEP {n}</span>
            <span className={`text-[12px] leading-[1.3] font-extrabold ${i === 0 ? "" : "text-muted-foreground"}`}>{words}</span>
          </li>
        ))}
      </ol>

      <form action={formAction} noValidate>
        <div className="mb-3.5">
          <Label htmlFor={fieldId} className="mb-2 text-xs tracking-[0.5px]">
            Email address
          </Label>
          <Input
            id={fieldId}
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            enterKeyHint="next"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => setTouched((was) => ({ ...was, email: true }))}
            aria-invalid={Boolean(emailIssue)}
            aria-describedby={emailIssue ? errorId : undefined}
            className="tracking-[0.2px]"
            autoFocus
          />
          {emailIssue ? (
            <p id={errorId} role="alert" className="mt-2 text-[12px] font-bold text-destructive">
              {emailIssue}
            </p>
          ) : null}
        </div>

        <PasswordField
          name="password"
          label="Password"
          value={password}
          onChange={setPassword}
          onBlur={() => setTouched((was) => ({ ...was, password: true }))}
          problem={passwordIssue}
          autoComplete="new-password"
          hint={`At least ${PASSWORD_MIN} characters.`}
        />

        <PasswordField
          name="confirm"
          label="Confirm password"
          hint="Type it once more."
          value={confirm}
          onChange={setConfirm}
          onBlur={() => setTouched((was) => ({ ...was, confirm: true }))}
          problem={confirmIssue}
          autoComplete="new-password"
        />

        <Button type="submit" disabled={!canSubmit || isPending} className="mt-3">
          {isPending ? "Creating your account…" : "Create account"}
        </Button>
      </form>
    </AuthShell>
  );
}
