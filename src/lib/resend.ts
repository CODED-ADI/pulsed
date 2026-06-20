import { Resend } from "resend";

export const resend = new Resend(process.env.RESEND_API_KEY);

const FROM = process.env.ALERT_FROM_EMAIL ?? "alerts@pulsed.app";

export async function sendDownAlert({
  to,
  monitorName,
  url,
  error,
}: {
  to: string;
  monitorName: string;
  url: string;
  error?: string;
}) {
  await resend.emails.send({
    from: FROM,
    to,
    subject: `🔴 [Pulsed] ${monitorName} is DOWN`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#ef4444">🔴 Monitor Down</h2>
        <p><strong>${monitorName}</strong> is not responding.</p>
        <table style="border-collapse:collapse;width:100%">
          <tr><td style="padding:6px 0;color:#6b7280">URL</td><td><a href="${url}">${url}</a></td></tr>
          ${error ? `<tr><td style="padding:6px 0;color:#6b7280">Error</td><td style="color:#ef4444">${error}</td></tr>` : ""}
          <tr><td style="padding:6px 0;color:#6b7280">Time</td><td>${new Date().toUTCString()}</td></tr>
        </table>
        <p style="color:#6b7280;font-size:12px;margin-top:24px">
          You're receiving this because you set up an alert on Pulsed.
        </p>
      </div>
    `,
  });
}

export async function sendRecoveryAlert({
  to,
  monitorName,
  url,
  downtimeMinutes,
}: {
  to: string;
  monitorName: string;
  url: string;
  downtimeMinutes: number;
}) {
  await resend.emails.send({
    from: FROM,
    to,
    subject: `✅ [Pulsed] ${monitorName} is back UP`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#22c55e">✅ Monitor Recovered</h2>
        <p><strong>${monitorName}</strong> is back online.</p>
        <table style="border-collapse:collapse;width:100%">
          <tr><td style="padding:6px 0;color:#6b7280">URL</td><td><a href="${url}">${url}</a></td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Downtime</td><td>${downtimeMinutes} minute${downtimeMinutes !== 1 ? "s" : ""}</td></tr>
          <tr><td style="padding:6px 0;color:#6b7280">Recovered at</td><td>${new Date().toUTCString()}</td></tr>
        </table>
      </div>
    `,
  });
}
