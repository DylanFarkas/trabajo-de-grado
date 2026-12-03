"use client";

import { useActionState } from "react";

import { signIn, type SignInState } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const initialState: SignInState = { error: null };
const fieldClass = "dark:bg-[#262626] border border-zinc-100 dark:border-[#141212]";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form
      action={formAction}
      className="grid gap-4 rounded-2xl border border-zinc-200 bg-[#ffffff] p-6 dark:border-none dark:bg-[#171717]"
    >
      <Field>
        <span className="font-medium">Correo</span>
        <Input
          className={fieldClass}
          name="email"
          type="email"
          autoComplete="email"
          defaultValue={state.email}
          required
        />
      </Field>
      <Field>
        <span className="font-medium">Contraseña</span>
        <Input className={fieldClass} name="password" type="password" autoComplete="current-password" required />
      </Field>
      {state.error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
          {state.error}
        </p>
      ) : null}
      <Button className="cursor-pointer justify-self-start" size="lg" type="submit" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
