import { createContext, useContext } from 'react';
import { Data, emptyData, uid, Movement } from './finance';

export const KEY = 'nexfin_v1';
export function load(key = KEY): Data {
  const raw = localStorage.getItem(key);
  if (!raw) return emptyData();
  try { return { ...emptyData(), ...JSON.parse(raw) }; }
  catch {
    // Nunca se descarta información: se aparta una copia antes de empezar de cero.
    localStorage.setItem(`${key}_danado_${Date.now()}`, raw);
    return emptyData();
  }
}
export const save = (d: Data, key = KEY) => localStorage.setItem(key, JSON.stringify(d));

export interface Account { email: string; status: 'ok' | 'saving' | 'offline'; signOut: () => void }
export interface Store { d: Data; set: (fn: (d: Data) => Data) => void; toast: (msg: string) => void; account?: Account }
export const Ctx = createContext<Store>(null!);
export const useStore = () => useContext(Ctx);

export const addMovement = (d: Data, m: Omit<Movement, 'id'>): Data => ({ ...d, movements: [{ ...m, id: uid() }, ...d.movements] });
export const upsert = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item]);

export function download(name: string, content: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
