import { describe, expect, it } from 'vitest';
import { costOf, isChatModel, priceOf } from './openai';

describe('OpenAI', () => {
  it('calcula el costo con el precio de referencia o el corregido', () => {
    expect(costOf(10000, 500, priceOf('gpt-6-sol', { prices: {} }))).toBeCloseTo(0.025);
    expect(priceOf('gpt-6-sol-2026-09-22', { prices: {} })).toEqual([2, 10]);
    expect(priceOf('gpt-6-sol', { prices: { 'gpt-6-sol': [1, 1] } })).toEqual([1, 1]);
    expect(priceOf('modelo-nuevo', { prices: {} })).toBeUndefined();
  });
  it('deja solo modelos de conversación', () => {
    expect(['gpt-6-luna', 'o3', 'gpt-6-sol-pro', 'gpt-image-2', 'text-embedding-3-small', 'gpt-realtime'].filter(isChatModel)).toEqual(['gpt-6-luna', 'o3']);
  });
});
