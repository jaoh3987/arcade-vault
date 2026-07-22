"use server";

import { Resend } from "resend";
import { buildContactEmailHtml } from "./email-template";

export interface ContactFormInput {
  name: string;
  email: string;
  msg: string;
}

export type SendContactEmailResult = { ok: true } | { ok: false; error: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function sendContactEmail(
  data: ContactFormInput
): Promise<SendContactEmailResult> {
  const name = data.name.trim();
  const email = data.email.trim();
  const msg = data.msg.trim();

  if (!name || !email || !msg) {
    return { ok: false, error: "Todos los campos son obligatorios." };
  }
  if (!EMAIL_RE.test(email)) {
    return { ok: false, error: "El correo electrónico no es válido." };
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: process.env.CONTACT_FROM_EMAIL as string,
      to: process.env.CONTACT_TO_EMAIL as string,
      replyTo: email,
      subject: "Nuevo mensaje de contacto — Arcade Vault",
      text: `Nombre: ${name}\nEmail: ${email}\n\nMensaje:\n${msg}`,
      html: buildContactEmailHtml({ name, email, msg }),
    });

    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "No se pudo enviar el mensaje. Intenta de nuevo." };
  }
}
