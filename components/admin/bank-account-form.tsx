"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { AdminActionState } from "@/app/admin/actions";
import { saveBankAccountAction } from "@/app/admin/settings-actions";
import { ActionFeedback } from "@/components/admin/admin-actions";
import type { Tables } from "@/types/database.types";

const idle: AdminActionState = { status: "idle", message: "" };

export function BankAccountForm({ account }: { account: Tables<"bank_account"> | null }) {
  const [state, formAction, pending] = useActionState(saveBankAccountAction, idle);
  // Submitting this way keeps what was typed when the action returns an error.
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }
  return <form className="admin-editor-form" onSubmit={submit}>
    <div className="admin-form-grid">
      <label>Account name<input className="field" name="account_name" defaultValue={account?.account_name} required minLength={2} maxLength={120} autoComplete="off" /></label>
      <label>Account number<input className="field" name="account_number" defaultValue={account?.account_number} required inputMode="numeric" maxLength={30} autoComplete="off" /><span className="admin-field-hint">Check every digit. Customers send money to this number.</span></label>
      <label>Bank<input className="field" name="bank_name" defaultValue={account?.bank_name} required minLength={2} maxLength={80} autoComplete="off" /></label>
      <label>Branch<input className="field" name="branch" defaultValue={account?.branch} required minLength={2} maxLength={80} autoComplete="off" /></label>
      <label className="admin-check-field"><input name="is_enabled" type="checkbox" defaultChecked={account?.is_enabled ?? true} /> Let customers pay by bank transfer</label>
    </div>
    <ActionFeedback state={state} />
    <div className="admin-form-actions"><button className="button button--primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save bank account"}</button></div>
  </form>;
}
