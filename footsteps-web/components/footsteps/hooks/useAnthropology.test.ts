import { renderHook, waitFor } from '@testing-library/react';
import { useAnthropology } from './useAnthropology';

test('a portrait lookup asks for the record without starting a model gap-fill', async () => {
  const rec = { cell: { key: '30,40' }, era: { start: -3000, label: '' }, fields: {} };
  const fetchMock = jest.fn(async (_url: string) => ({ ok: true, json: async () => rec }));
  global.fetch = fetchMock as unknown as typeof fetch;

  const { result } = renderHook(() => useAnthropology(32.5, 44.4, -2500));

  await waitFor(() => expect(result.current).toEqual({ kind: 'settled', rec }));
  expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(['/api/anthropology?lat=32.500&lon=44.400&year=-2500&fill=0']);
});
