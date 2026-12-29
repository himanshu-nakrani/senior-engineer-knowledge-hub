// The card that opens when you point at a station on the home page's map.
import { useEffect, useRef, useState } from 'react';
import { FloatingPortal, autoUpdate, flip, offset, shift, useFloating } from '@floating-ui/react';
import { count } from './parts.jsx';

const hub = window.hub;

export function StationCards({ map }) {
  const [part, setPart] = useState(null);
  const timer = useRef(0);
  const { refs, floatingStyles } = useFloating({
    open: !!part,
    placement: 'bottom',
    strategy: 'absolute',
    whileElementsMounted: autoUpdate,
    middleware: [offset(14), flip({ fallbackPlacements: ['top'] }), shift({ padding: 16 })],
  });
  const later = (to, ms) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setPart(to), ms);
  };
  useEffect(() => {
    const stop = (e) => e.target.closest('a[data-p]');
    const enter = (e) => {
      const a = stop(e);
      if (!a || a.contains(e.relatedTarget)) return;
      if (e.type === 'focusin' && !a.matches(':focus-visible')) return;
      refs.setReference(a.querySelector('circle'));
      later(
        hub.parts.find((p) => p.id === a.dataset.p),
        e.type === 'focusin' ? 0 : 90,
      );
    };
    const leave = (e) => stop(e) && !stop(e).contains(e.relatedTarget) && later(null, 140);
    const press = (e) => e.key === 'Escape' && setPart(null);
    const gone = () => later(null, 0);
    map.addEventListener('pointerover', enter);
    map.addEventListener('pointerout', leave);
    map.addEventListener('focusin', enter);
    map.addEventListener('focusout', leave);
    addEventListener('keydown', press);
    document.addEventListener('hub:show', gone);
    return () => {
      map.removeEventListener('pointerover', enter);
      map.removeEventListener('pointerout', leave);
      map.removeEventListener('focusin', enter);
      map.removeEventListener('focusout', leave);
      removeEventListener('keydown', press);
      document.removeEventListener('hub:show', gone);
    };
  }, [map]);
  if (!part) return null;
  const lessons = hub.core.filter((d) => hub.home(d) === part && hub.on(d));
  const done = lessons.filter((d) => hub.done.has(d.id)).length;
  const next = lessons.filter((d) => !hub.done.has(d.id));
  const minutes = lessons.reduce((sum, d) => sum + Number(d.dataset.min), 0);
  return (
    <FloatingPortal>
      <div
        ref={refs.setFloating}
        role="tooltip"
        className="stop-card"
        style={floatingStyles}
        onPointerEnter={() => clearTimeout(timer.current)}
        onPointerLeave={() => later(null, 140)}
      >
        <b>{hub.names.get(part.id)}</b>
        {lessons.length > 0 ? (
          <>
            <p>
              {done
                ? `${done} of ${count(lessons.length, 'lesson')} done`
                : `${count(lessons.length, 'lesson')}, ${minutes < 60 ? `${minutes} minutes` : `about ${count(Math.round(minutes / 60), 'hour')}`}`}
            </p>
            <div className="meter" style={{ '--p': done / lessons.length }}>
              <i />
            </div>
            <ul>
              {(next.length ? next : lessons).slice(0, 3).map((d) => (
                <li key={d.id} className={hub.done.has(d.id) ? 'ok' : ''}>
                  {hub.title(d)}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>
            {part.id === 'p18'
              ? 'Interview questions, practice problems, mocks, companies, checklists and a glossary.'
              : 'Off the route you picked.'}
          </p>
        )}
      </div>
    </FloatingPortal>
  );
}
