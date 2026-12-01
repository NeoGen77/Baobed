"use client";

import { useActionState } from "react";
import { updateProfile } from "./actions";

export function ProfileForm({ fullName, phone }: { fullName: string; phone: string }) {
  const [state, action, pending] = useActionState(updateProfile, {});
  return (
    <form action={action} className="mt-6 space-y-4">
      <label className="block">
        <span className="text-sm font-medium">Nom complet</span>
        <input className="input mt-1" name="full_name" defaultValue={fullName} />
      </label>
      <label className="block">
        <span className="text-sm font-medium">Téléphone (WhatsApp)</span>
        <input className="input mt-1" name="phone" type="tel" defaultValue={phone} />
      </label>
      {state.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state.message && <p className="text-sm text-green-700">{state.message}</p>}
      <button className="btn" disabled={pending}>
        {pending ? "Enregistrement…" : "Enregistrer"}
      </button>
    </form>
  );
}
