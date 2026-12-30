// Over-the-top, arcade-style screen transitions for the mobile menu system.
//
// Design goals (per spec): slam-in-from-the-side with bounce, explosive
// scale+rotation, a comic "punch" zoom, staggered button entrances — all
// done with CSS transforms + opacity only (no layout thrashing), 300-500ms,
// plus a short impact sound on the bigger transitions. Kept generic/modular
// so any screen can be wired in with one `transitionToScreen()` call rather
// than each screen hand-rolling its own enter/exit animation.
import { playTransitionImpact } from '../audio/sfx';

export type TransitionStyle = 'slam' | 'punch-zoom' | 'explode';

// Matches the CSS keyframe durations below (350ms slam/explode, 420ms punch-zoom).
const DURATION_MS: Record<TransitionStyle, number> = {
  slam: 350,
  'punch-zoom': 420,
  explode: 400,
};

/**
 * Hides `fromEl`, shows `toEl`, and plays a juicy enter animation + impact
 * sound on `toEl`. Both elements are expected to already carry whatever
 * screen-level `.hidden` toggle class the app uses — this only adds the
 * animation classes around that toggle so it composes with the existing
 * show()/hide() logic in main.ts rather than replacing it.
 */
export function transitionToScreen(fromEl: HTMLElement | null, toEl: HTMLElement, style: TransitionStyle = 'slam') {
  if (fromEl && fromEl !== toEl) {
    fromEl.classList.add(`screen-exit-${style}`);
    window.setTimeout(() => {
      fromEl.classList.remove(`screen-exit-${style}`);
      fromEl.classList.add('hidden');
    }, DURATION_MS[style]);
  }

  toEl.classList.remove('hidden');
  // Force reflow so re-adding the same animation class restarts it even if
  // this screen was shown (and the class removed) very recently.
  void toEl.offsetWidth;
  toEl.classList.add(`screen-enter-${style}`);
  playTransitionImpact();
  window.setTimeout(() => toEl.classList.remove(`screen-enter-${style}`), DURATION_MS[style]);

  staggerChildEntrance(toEl);
}

/**
 * Staggered button entrances: every direct "action" child of a newly-shown
 * screen (buttons, cards) pops in one after another rather than all at once.
 * Opt-in via the `.stagger-children` class on a container, so it only
 * applies where it actually reads as a reveal (menu action lists, grids)
 * and not to every single element on every screen.
 */
export function staggerChildEntrance(toEl: HTMLElement) {
  toEl.querySelectorAll<HTMLElement>('.stagger-children').forEach(container => {
    const children = Array.from(container.children) as HTMLElement[];
    children.forEach((child, i) => {
      child.style.animation = 'none';
      // Reflow before re-applying so repeated visits to the same screen
      // restart the stagger instead of silently no-op'ing.
      void child.offsetWidth;
      child.style.animation = '';
      child.style.animationDelay = `${i * 60}ms`;
      child.classList.remove('stagger-pop');
      void child.offsetWidth;
      child.classList.add('stagger-pop');
    });
  });
}
