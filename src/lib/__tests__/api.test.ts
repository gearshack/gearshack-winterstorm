import { ApiError, createApiClient } from '../api';

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function setup(responses: Response[], tokens: { current?: string | null; refreshed?: string | null } = {}) {
  const fetchImpl = jest.fn<Promise<Response>, [string, RequestInit]>();
  for (const response of responses) fetchImpl.mockResolvedValueOnce(response);
  const client = createApiClient({
    baseUrl: 'https://example.test',
    getAccessToken: async () => (tokens.current === undefined ? 'token-1' : tokens.current),
    refreshAccessToken: async () => (tokens.refreshed === undefined ? 'token-2' : tokens.refreshed),
    fetchImpl: fetchImpl as unknown as typeof fetch,
  });
  return { client, fetchImpl };
}

describe('createApiClient', () => {
  it('sendet das Access-Token als Bearer-Header an die Basis-URL', async () => {
    const { client, fetchImpl } = setup([jsonResponse(200, { ok: true })]);

    await expect(client.request('/api/ping')).resolves.toEqual({ ok: true });

    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://example.test/api/ping');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer token-1');
  });

  it('lässt den Authorization-Header weg, wenn niemand angemeldet ist', async () => {
    const { client, fetchImpl } = setup([jsonResponse(200, {})], { current: null });
    await client.request('/api/ping');
    expect((fetchImpl.mock.calls[0][1].headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('serialisiert JSON-Bodys mit Content-Type', async () => {
    const { client, fetchImpl } = setup([jsonResponse(200, {})]);
    await client.request('/api/x', { method: 'POST', json: { a: 1 } });

    const init = fetchImpl.mock.calls[0][1];
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('setzt bei Multipart keinen Content-Type (fetch ergänzt die Boundary)', async () => {
    const { client, fetchImpl } = setup([jsonResponse(200, {})]);
    const form = new FormData();
    form.append('a', 'b');
    await client.request('/api/x', { method: 'POST', form });

    const init = fetchImpl.mock.calls[0][1];
    expect(init.body).toBe(form);
    expect((init.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

  it('wiederholt bei 401 einmal mit erneuertem Token', async () => {
    const { client, fetchImpl } = setup([jsonResponse(401, { error: 'UNAUTHORIZED' }), jsonResponse(200, { done: 1 })]);

    await expect(client.request('/api/x')).resolves.toEqual({ done: 1 });

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect((fetchImpl.mock.calls[1][1].headers as Record<string, string>).Authorization).toBe('Bearer token-2');
  });

  it('gibt bei bleibendem 401 einen ApiError mit Code zurück', async () => {
    const { client } = setup([jsonResponse(401, { error: 'UNAUTHORIZED' }), jsonResponse(401, { error: 'UNAUTHORIZED' })]);
    await expect(client.request('/api/x')).rejects.toMatchObject({ status: 401, code: 'UNAUTHORIZED' });
  });

  it('wiederholt nicht, wenn die Session nicht erneuert werden kann', async () => {
    const { client, fetchImpl } = setup([jsonResponse(401, {})], { refreshed: null });
    await expect(client.request('/api/x')).rejects.toBeInstanceOf(ApiError);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('meldet fehlende Verbindung als ApiError mit Status 0', async () => {
    const fetchImpl = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    const client = createApiClient({
      baseUrl: 'https://example.test',
      getAccessToken: async () => 't',
      refreshAccessToken: async () => null,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    await expect(client.request('/api/x')).rejects.toMatchObject({ status: 0 });
  });

  it('gibt bei 204 undefined zurück', async () => {
    const { client } = setup([new Response(null, { status: 204 })]);
    await expect(client.request('/api/x', { method: 'DELETE' })).resolves.toBeUndefined();
  });
});
