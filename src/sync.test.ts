import { describe, expect, it } from 'vitest';
import { Data, emptyData } from './finance';
import { Remote, sync } from './sync';

const fake = () => {
  let row: { data: Data; version: number } | null = null;
  const remote: Remote = {
    read: async () => row && structuredClone(row),
    write: async (data, base) => {
      if ((row?.version ?? 0) !== base) return false;
      row = { data: structuredClone(data), version: base + 1 };
      return true;
    },
  };
  return { remote, row: () => row };
};
const named = (name: string): Data => ({ ...emptyData(), name, geminiKey: 'secreta' });

describe('sincronización', () => {
  it('crea la fila sin subir la clave de IA', async () => {
    const s = fake();
    const r = await sync(s.remote, { data: named('Ana'), version: 0, dirty: true });
    expect(r.cache).toMatchObject({ version: 1, dirty: false });
    expect(s.row()!.data).toMatchObject({ name: 'Ana', geminiKey: '' });
  });
  it('sube cambios y baja los de otro dispositivo', async () => {
    const s = fake();
    const a = (await sync(s.remote, { data: named('uno'), version: 0, dirty: true })).cache;
    await sync(s.remote, { ...a, data: named('dos'), dirty: true });
    const b = await sync(s.remote, a);
    expect(b.cache.data).toMatchObject({ name: 'dos', geminiKey: 'secreta' });
    expect(b.conflict).toBeUndefined();
  });
  it('en un conflicto no pisa el servidor y conserva lo local aparte', async () => {
    const s = fake();
    const a = (await sync(s.remote, { data: named('base'), version: 0, dirty: true })).cache;
    await sync(s.remote, { ...a, data: named('celular'), dirty: true });
    const r = await sync(s.remote, { ...a, data: named('pc'), dirty: true });
    expect(s.row()!.data.name).toBe('celular');
    expect(r.conflict!.name).toBe('pc');
  });
});
