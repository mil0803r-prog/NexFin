const P = {
  home: 'M3 10.5 12 3l9 7.500M5 9.5V20h5v-6h4v6h5V9.500', swap: 'M7 20V5M3.5 8.500 7 5l3.500 3.500M17 4v15M13.500 15.500 17 19l3.500-3.500',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6', wallet: 'M19 7V5H5a2 2 0 0 0 0 4h15v11H5a2 2 0 0 1-2-2V7M16 14.500h.01', pie: 'M11 3.5A8.500 8.500 0 1 0 20.500 13H11zM15 3v6h6a6 6 0 0 0-6-6z',
  target: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 12h.01', bank: 'M3 9.500 12 4l9 5.500zM6 10v7M10 10v7M14 10v7M18 10v7M3 20h18',
  calendar: 'M4 6h16v15H4zM4 11h16M8 3v5M16 3v5', bars: 'M5 20v-8M12 20V4M19 20v-5', chat: 'M4 5h16v11H10l-5 4v-4H4z', gear: 'M10.3 3h3.4l.5 2.4 1.7.7 2-1.4 2.4 2.4-1.4 2 .7 1.7 2.4.5v3.4l-2.4.5-.7 1.7 1.4 2-2.4 2.4-2-1.4-1.7.7-.5 2.4h-3.4l-.5-2.4-1.7-.7-2 1.4-2.4-2.4 1.4-2-.7-1.7-2.4-.5v-3.4l2.4-.5.7-1.7-1.4-2 2.4-2.4 2 1.4 1.7-.7zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  plus: 'M12 5v14M5 12h14', menu: 'M4 7h16M4 12h11M4 17h16', up: 'M7 17 17 7M8 7h9v9', down: 'M17 7 7 17M16 17H7V8', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M4 20h4L19 9l-4-4L4 16zM13.500 6.500l4 4',
  mic: 'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3', send: 'M4 12 20 4l-6 16-3-7z', left: 'M15 5l-7 7 7 7', right: 'M9 5l7 7-7 7', close: 'M6 6l12 12M18 6 6 18', check: 'M5 12.500 10 17l9-10',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.500 16.500 21 21', download: 'M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14', upload: 'M12 16V5M7.500 9 12 4.500 16.500 9M5 20h14', refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  food: 'M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 8h3v10z', bus: 'M6 4h12a1 1 0 0 1 1 1v12H5V5a1 1 0 0 1 1-1zM5 11h14M8 20v-3M16 20v-3M8.500 14h.01M15.500 14h.01', cup: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.500a2.500 2.500 0 0 1 0 5H16M8 3v3M12 3v3',
  bolt: 'M13 3 5 13h6l-1 8 8-10h-6z', heart: 'M12 20S4 15 4 9.500A4 4 0 0 1 12 7a4 4 0 0 1 8 2.500C20 15 12 20 12 20z', film: 'M4 5h16v14H4zM9 5v14M15 5v14M4 12h16', brief: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16', tag: 'M4 4h8l8 8-8 8-8-8zM8.500 8.500h.01', car: 'M5 16v-4l2-5h10l2 5v4zM5 12h14M7 19v-3M17 19v-3',
};
export type IconName = keyof typeof P;
export const Icon = ({ name, size = 20 }: { name: IconName; size?: number }) => (
  <svg className="i" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={P[name]} /></svg>
);
const WORDS: [RegExp, IconName][] = [[/taxi|auto|gasolina/i, 'car'], [/pasaje|bus|transp/i, 'bus'], [/caf|hormiga|snack/i, 'cup'], [/comida|almuerzo|cena|aliment|super/i, 'food'], [/servicio|luz|agua|internet/i, 'bolt'], [/salud|farmacia|gim/i, 'heart'], [/entreten|cine|ocio/i, 'film'], [/sueldo|trabajo|negocio/i, 'brief']];
export const iconFor = (name: string): IconName => WORDS.find(([r]) => r.test(name))?.[1] ?? 'tag';
