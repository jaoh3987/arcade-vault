import type { ContactFormInput } from "./actions";

const COLORS = {
  bg: "#0a0a0f",
  bg2: "#0f0f18",
  ink: "#e6e9ff",
  inkDim: "#8a8fb5",
  cyan: "#00f5ff",
  magenta: "#ff006e",
  gold: "#ffcf3a",
  line: "rgba(0, 245, 255, 0.18)",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function escapeHtmlPreserveLines(value: string): string {
  return escapeHtml(value).replace(/\n/g, "<br>");
}

export function buildContactEmailHtml(data: ContactFormInput): string {
  const name = escapeHtml(data.name.trim());
  const email = escapeHtml(data.email.trim());
  const msg = escapeHtmlPreserveLines(data.msg.trim());
  const sentAt = new Date().toLocaleString("es-AR", {
    dateStyle: "long",
    timeStyle: "short",
  });

  return `<!DOCTYPE html>
<html lang="es">
  <body style="margin:0; padding:24px; background-color:${COLORS.bg}; font-family:'Courier New', Courier, monospace;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; margin:0 auto; background-color:${COLORS.bg2}; border:1px solid ${COLORS.cyan}; border-radius:4px;">
      <tr>
        <td style="padding:24px; border-bottom:1px solid ${COLORS.cyan};">
          <span style="color:${COLORS.cyan}; font-size:18px; font-weight:bold; letter-spacing:2px;">ARCADE VAULT</span>
          <div style="color:${COLORS.inkDim}; font-size:12px; margin-top:4px;">&gt; Nuevo mensaje de contacto</div>
        </td>
      </tr>
      <tr>
        <td style="padding:24px; color:${COLORS.ink}; font-size:14px; line-height:1.6;">
          <div style="margin-bottom:16px;">
            <span style="color:${COLORS.magenta};">Nombre:</span>
            <div style="margin-top:2px;">${name}</div>
          </div>
          <div style="margin-bottom:16px;">
            <span style="color:${COLORS.magenta};">Email:</span>
            <div style="margin-top:2px;">${email}</div>
          </div>
          <div style="margin-bottom:8px;">
            <span style="color:${COLORS.magenta};">Mensaje:</span>
            <div style="margin-top:2px; white-space:pre-wrap;">${msg}</div>
          </div>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 24px; border-top:1px solid ${COLORS.line}; color:${COLORS.gold}; font-size:11px;">
          Enviado desde el formulario de contacto de Arcade Vault — ${sentAt}
        </td>
      </tr>
    </table>
  </body>
</html>`;
}
