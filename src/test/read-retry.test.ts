import { describe, expect, it } from 'vitest';
import { QueryClient } from '@tanstack/react-query';
import { READ_RETRY } from '@/lib/read-retry';

describe('public read retry', () => {
  it('loads on the third attempt after two failures', async () => {
    let calls = 0;
    const result = await new QueryClient().fetchQuery({ queryKey: ['t1'], ...READ_RETRY, queryFn: async () => { calls += 1; if (calls < 3) throw new Error('down'); return 'ok'; } });
    expect(result).toBe('ok');
    expect(calls).toBe(3);
  });
  it('gives up after three attempts', async () => {
    let calls = 0;
    await expect(new QueryClient().fetchQuery({ queryKey: ['t2'], ...READ_RETRY, queryFn: async () => { calls += 1; throw new Error('down'); } })).rejects.toThrow('down');
    expect(calls).toBe(3);
  });
});
