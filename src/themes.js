export const BOARD_THEMES = [
  { id: 'slate', name: 'Slate & Gold', tile: 0x1e293b, frame: 0x0b0f19, p1: 0xef4444, p2: 0x3b82f6 },
  { id: 'ivory', name: 'Ivory & Coral', tile: 0xf1f5f9, frame: 0x1e293b, p1: 0xf43f5e, p2: 0x0ea5e9 },
  { id: 'emerald', name: 'Tournament Felt', tile: 0x134e4a, frame: 0x042f2e, p1: 0xf97316, p2: 0x38bdf8 },
];

const KEY = 'hex3d.themePrefs.v1';
export const getBoardTheme = (id) => BOARD_THEMES.find((t) => t.id === id) || BOARD_THEMES[0];
export function loadThemePrefs() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { boardId: getBoardTheme(p.boardId).id };
  } catch { return { boardId: BOARD_THEMES[0].id }; }
}
export function saveThemePrefs(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} }
