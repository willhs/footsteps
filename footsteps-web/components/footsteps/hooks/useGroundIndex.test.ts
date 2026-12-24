import { loadGroundIndex } from './useGroundIndex';

const INDEX = { version: 3, scenes: ['savanna-holocene'] };
const answer = (status: number, body?: unknown) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

afterEach(() => jest.restoreAllMocks());

// One story in order: the module keeps its answer for the page, which is what is under test.
test('a failed request for the ground pictures is asked again, and a good answer is kept', async () => {
  const fetch = jest.fn()
    .mockImplementationOnce(() => Promise.reject(new TypeError('Failed to fetch')))
    .mockImplementationOnce(() => answer(503))
    .mockImplementation(() => answer(200, INDEX));
  global.fetch = fetch;

  await expect(loadGroundIndex()).rejects.toThrow('Failed to fetch');
  await expect(loadGroundIndex()).rejects.toThrow('HTTP 503');
  await expect(loadGroundIndex()).resolves.toEqual(INDEX);
  await expect(loadGroundIndex()).resolves.toEqual(INDEX);
  expect(fetch).toHaveBeenCalledTimes(3);
});
