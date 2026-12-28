"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function AdminLoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setPending(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");
    if (!email || !password) {
      setMessage("Enter your email and password.");
      setPending(false);
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setMessage("Sign-in failed. Check your details or ask an administrator to confirm your access.");
        return;
      }
      router.replace("/admin");
      router.refresh();
    } catch (error) {
      console.error("Admin sign-in failed", error);
      setMessage("Admin sign-in is temporarily unavailable. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return <form className="admin-login-form" onSubmit={handleSubmit}>
    <label>Email address<input className="field" name="email" type="email" autoComplete="username" required maxLength={254} /></label>
    <label>Password<input className="field" name="password" type="password" autoComplete="current-password" required maxLength={256} /></label>
    {message && <p className="admin-form-message admin-form-message--error" role="alert">{message}</p>}
    <button className="button button--primary admin-login-submit" type="submit" disabled={pending}>{pending ? "Signing in…" : "Sign in to admin"}</button>
    <p className="admin-login-note">Admin accounts are created by a founder. There is no public sign-up.</p>
  </form>;
}
