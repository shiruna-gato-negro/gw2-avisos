/**
 * Envío al webhook de Discord. No imprime ni registra la URL.
 */

export async function postMessage(webhookUrl, payload) {
  if (!payload || !Array.isArray(payload.embeds) || payload.embeds.length !== 1) {
    throw new Error('Se esperaba un payload de un solo embed');
  }

  const response = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`Discord responded ${response.status}`);
  return response.json().catch(() => ({}));
}