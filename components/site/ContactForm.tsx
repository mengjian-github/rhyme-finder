"use client";

import { useState, type FormEvent } from "react";
import type { UiStrings } from "@/lib/ui-strings";

export default function ContactForm({ strings }: { strings: UiStrings }) {
  const [status, setStatus] = useState(strings.formStatusInitial);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending || done) return;
    const form = e.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setStatus(strings.formSending);
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(data.get("name") ?? ""),
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setDone(true);
      setStatus(strings.formThanks);
      form.reset();
    } catch {
      setStatus(strings.formFail);
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="contact-form" data-shipsite-contact onSubmit={onSubmit}>
      <label className="contact-field">
        <span>{strings.formName}</span>
        <input type="text" name="name" autoComplete="name" />
      </label>
      <label className="contact-field">
        <span>{strings.formEmail}</span>
        <input type="email" name="email" required autoComplete="email" />
      </label>
      <label className="contact-field">
        <span>{strings.formMessage}</span>
        <textarea name="message" rows={6} required placeholder={strings.formMessagePlaceholder} />
      </label>
      <button type="submit" className="btn-primary" disabled={sending || done} aria-busy={sending}>
        {sending ? strings.formSending : strings.formSubmit}
      </button>
      <p data-shipsite-status role="status" aria-live="polite" className="contact-status">
        {status}
      </p>
    </form>
  );
}
