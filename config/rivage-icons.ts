/**
 * SUQ: the Rivage template's own glyphs (24 grid, 1.6 stroke), registered as the
 * UnoCSS icon collection `rivage`, so they are used like any Elk icon:
 * `i-rivage:spark`, `i-rivage:arrow-up-fill`…
 */
function glyph(body: string, filled = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}

// The vote glyphs (ben's template, icons/votes.ts): filled shapes, no stroke.
function solid(d: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="${d}"/></svg>`
}

const FIRE_LINE = 'M12 23a7.5 7.5 0 0 0 7.5-7.5c0-.866-.23-1.697-.5-2.47q-2.5 2.47-3.8 2.47c3.995-7 1.8-10-4.2-14c.5 5-2.796 7.274-4.138 8.537A7.5 7.5 0 0 0 12 23m.71-17.765c3.241 2.75 3.257 4.887.753 9.274c-.761 1.333.202 2.991 1.737 2.991c.688 0 1.384-.2 2.119-.595a5.5 5.5 0 1 1-9.087-5.412c.126-.118.765-.685.793-.71c.424-.38.773-.717 1.118-1.086c1.23-1.318 2.114-2.78 2.566-4.462'
const FIRE_FILL = 'M12 23a7.5 7.5 0 0 1-5.138-12.963C8.204 8.774 11.5 6.5 11 1.5c6 4 9 8 3 14c1 0 2.5 0 5-2.47c.27.773.5 1.604.5 2.47A7.5 7.5 0 0 1 12 23'
const SNOWFLAKE = 'm12 3.298l2.446-1.63l1.11 1.664L13 5.035v5.233l4.531-2.617l.198-3.064l1.996.13l-.19 2.932l2.635 1.303l-.886 1.792l-2.753-1.36L14.001 12l4.532 2.616l2.752-1.36l.886 1.792l-2.634 1.303l.19 2.932l-1.997.129l-.197-3.064L13 13.732v5.233l2.554 1.703l-1.109 1.664L12 20.702l-2.446 1.63l-1.109-1.664L11 18.965v-5.233l-4.532 2.616l-.198 3.064l-1.996-.128l.19-2.933l-2.635-1.303l.887-1.793l2.752 1.361L10 12L5.469 9.383l-2.752 1.361l-.887-1.793L4.465 7.65l-.19-2.933l1.997-.129l.197 3.064l4.532 2.616V5.035L8.446 3.332l1.11-1.664z'

const ARROW_UP = '<path d="M12 4.5 5.5 11h3.2v8.5h6.6V11h3.2z"/>'
const ARROW_DOWN = '<path d="M12 19.5 18.5 13h-3.2V4.5H8.7V13H5.5z"/>'

export const rivageIcons: Record<string, string> = {
  'spark': glyph('<path d="M12 4l1.8 4.7L18.5 10.5l-4.7 1.8L12 17l-1.8-4.7L5.5 10.5l4.7-1.8z"/>'),
  'popular': glyph('<path d="M4 17.5 9.5 11l3.5 3.5L20 6.5"/><path d="M15 6.5h5v5"/>'),
  'news': glyph('<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="M7.5 9h9M7.5 12.5h9M7.5 16h5"/>'),
  'chevron': glyph('<path d="m7 10 5 5 5-5"/>'),
  'caret': glyph('<path d="m9 8 6 4-6 4z" fill="currentColor" stroke="none"/>'),
  'arrow-up': glyph(ARROW_UP),
  'arrow-up-fill': glyph(ARROW_UP, true),
  'arrow-down': glyph(ARROW_DOWN),
  'arrow-down-fill': glyph(ARROW_DOWN, true),
  'fire': solid(FIRE_LINE),
  'fire-fill': solid(FIRE_FILL),
  'snowflake': solid(SNOWFLAKE),
  'comment': glyph('<path d="M20 14.5a1.5 1.5 0 0 1-1.5 1.5H9l-4 3.5v-3.5H5.5A1.5 1.5 0 0 1 4 14.5v-8A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5z"/>'),
  'share': glyph('<path d="M14 5h5v5"/><path d="M19 5l-8 8"/><path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>'),
  'more': glyph('<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  'left': glyph('<path d="m14.5 6-6 6 6 6"/>'),
  'right': glyph('<path d="m9.5 6 6 6-6 6"/>'),
  'search': glyph('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'),
  'eye-off': glyph('<path d="M3 3l18 18"/><path d="M10.6 6.3A9.6 9.6 0 0 1 12 6.2c5 0 9 5.8 9 5.8a17 17 0 0 1-3 3.4M6.4 8A17 17 0 0 0 3 12s4 5.8 9 5.8a9.4 9.4 0 0 0 3.3-.6"/>'),
}
