import { RefObject, useEffect } from 'react';

/** Menú lateral en móvil: sigue al dedo al deslizar a la derecha (abrir) o a la izquierda (cerrar). */
export function useSwipeDrawer(ref: RefObject<HTMLElement | null>, open: boolean, setOpen: (v: boolean) => void) {
  useEffect(() => {
    let x = 0, y = 0, t = 0, dx = 0;
    let state: 'idle' | 'wait' | 'drag' = 'idle';
    const blocked = (el: Element | null) => {
      if (el?.closest('.overlay, input, select, textarea')) return true;
      // No robar el gesto a algo que ya se desliza de lado.
      for (; el && el !== document.body; el = el.parentElement) {
        if (el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
      }
      return false;
    };
    const start = (e: TouchEvent) => {
      state = 'idle';
      if (e.touches.length !== 1 || matchMedia('(min-width:1000px)').matches || blocked(e.target as Element)) return;
      ({ clientX: x, clientY: y } = e.touches[0]);
      t = e.timeStamp; dx = 0; state = 'wait';
    };
    const move = (e: TouchEvent) => {
      const el = ref.current;
      if (state === 'idle' || !el) return;
      dx = e.touches[0].clientX - x;
      const dy = e.touches[0].clientY - y;
      if (state === 'wait') {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        if (Math.abs(dx) < Math.abs(dy) * 1.2 || (open ? dx > 0 : dx < 0)) { state = 'idle'; return; }
        state = 'drag';
      }
      e.preventDefault();
      const w = el.offsetWidth;
      const pos = Math.max(-w, Math.min(0, (open ? 0 : -w) + dx));
      el.style.transition = 'none';
      el.style.visibility = 'visible';
      el.style.transform = `translateX(${pos}px)`;
    };
    const end = (e: TouchEvent) => {
      const el = ref.current;
      if (state !== 'drag' || !el) { state = 'idle'; return; }
      state = 'idle';
      el.style.transition = el.style.visibility = el.style.transform = '';
      const fast = Math.abs(dx) > 40 && e.timeStamp - t < 300;
      if (fast || Math.abs(dx) > el.offsetWidth * 0.35) setOpen(!open);
    };
    addEventListener('touchstart', start, { passive: true });
    addEventListener('touchmove', move, { passive: false });
    addEventListener('touchend', end);
    addEventListener('touchcancel', end);
    return () => { removeEventListener('touchstart', start); removeEventListener('touchmove', move); removeEventListener('touchend', end); removeEventListener('touchcancel', end); };
  }, [ref, open, setOpen]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open, setOpen]);
}
