/**
 * SUQ: the Rivage template's own glyphs (24 grid, 1.6 stroke), registered as the
 * UnoCSS icon collection `rivage`, so they are used like any Elk icon:
 * `i-rivage:spark`, `i-rivage:arrow-up-fill`…
 */
function glyph(body: string, filled = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`
}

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
  'comment': glyph('<path d="M20 14.5a1.5 1.5 0 0 1-1.5 1.5H9l-4 3.5v-3.5H5.5A1.5 1.5 0 0 1 4 14.5v-8A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5z"/>'),
  'share': glyph('<path d="M14 5h5v5"/><path d="M19 5l-8 8"/><path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>'),
  'more': glyph('<circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none"/>'),
  'left': glyph('<path d="m14.5 6-6 6 6 6"/>'),
  'right': glyph('<path d="m9.5 6 6 6-6 6"/>'),
  'search': glyph('<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>'),
  'eye-off': glyph('<path d="M3 3l18 18"/><path d="M10.6 6.3A9.6 9.6 0 0 1 12 6.2c5 0 9 5.8 9 5.8a17 17 0 0 1-3 3.4M6.4 8A17 17 0 0 0 3 12s4 5.8 9 5.8a9.4 9.4 0 0 0 3.3-.6"/>'),
}
