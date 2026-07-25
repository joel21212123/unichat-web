interface BrevoErrorPayload {
  code?: string;
  message?: string;
}

export class EmailDeliveryError extends Error {
  constructor() {
    super('EMAIL_SEND_FAILED');
    this.name = 'EmailDeliveryError';
  }
}

export async function sendPersonalEmailVerification(email: string, code: string): Promise<void> {
  const apiKey = Deno.env.get('BREVO_API_KEY');
  const fromEmail = Deno.env.get('EMAIL_FROM');
  const fromName = Deno.env.get('EMAIL_FROM_NAME') ?? 'UniChat';
  const appUrl = Deno.env.get('APP_URL') ?? 'https://unichat-web-omega.vercel.app';

  if (!apiKey || !fromEmail) throw new EmailDeliveryError();

  const textContent = [
    'Verificación de correo personal de UniChat',
    '',
    `Tu código es: ${code}`,
    '',
    'Este código vence en 10 minutos y solo puede utilizarse una vez.',
    'Si no solicitaste esta verificación, ignora este mensaje.',
    '',
    appUrl,
  ].join('\n');

  const htmlContent = `
    <!doctype html>
    <html lang="es">
      <body style="margin:0;background:#f4f3f8;font-family:Arial,sans-serif;color:#17121f">
        <div style="max-width:560px;margin:0 auto;padding:32px 20px">
          <div style="background:#ffffff;border-radius:18px;padding:32px;box-shadow:0 8px 30px rgba(49,30,75,.08)">
            <h1 style="margin:0 0 16px;font-size:24px">Verifica tu correo personal</h1>
            <p style="line-height:1.6">Se solicitó asociar este correo como contacto personal de tu cuenta de UniChat.</p>
            <div style="margin:28px 0;padding:20px;border-radius:12px;background:#f1e8ff;text-align:center;font-size:34px;font-weight:700;letter-spacing:8px;color:#6d28d9">${code}</div>
            <p style="line-height:1.6">El código vence en <strong>10 minutos</strong> y solo puede utilizarse una vez.</p>
            <p style="margin-bottom:0;color:#6b6472;font-size:13px;line-height:1.5">Si no solicitaste esta verificación, ignora este mensaje.</p>
          </div>
        </div>
      </body>
    </html>`;

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      accept: 'application/json',
      'content-type': 'application/json',
      'Idempotency-Key': crypto.randomUUID(),
    },
    body: JSON.stringify({
      sender: { email: fromEmail, name: fromName },
      to: [{ email }],
      subject: 'Tu código de verificación de UniChat',
      textContent,
      htmlContent,
    }),
  });

  if (!response.ok) {
    await response.json().catch(() => ({} as BrevoErrorPayload));
    throw new EmailDeliveryError();
  }
}
