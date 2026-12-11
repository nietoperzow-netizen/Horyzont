export default async function handler(request, response) {
  if (request.method !== 'GET') {
    return response.status(405).json({ error: 'Method not allowed' });
  }

  const { uniqueId, ...positionParams } = request.query;

  if (!uniqueId || !uniqueId.endsWith('_Horyzont_Track')) {
    return response.status(200).json({ ignored: true });
  }

  console.log(`Pozycja od ${uniqueId}:`, positionParams);

  return response.status(200).json({ ok: true });
}