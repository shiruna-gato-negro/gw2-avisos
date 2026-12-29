/**
 * Envío al webhook de Discord. No imprime ni registra la URL.
 */

export async function postMessage(webhookUrl, content) {
  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
  });
  if (!response.ok) throw new Error(`Discord responded ${response.status}`);
  return response.json().catch(() => ({}));
}