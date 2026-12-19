export const STORYBOARD_BEATS = [
  { start: 0.0, end: 3.0, text: 'RMS TITANIC', accent: '#ffe08a', mode: 'THE SHIP', voiceover: ['April 1912. The largest', 'luxury liner ever built.'] },
  { start: 3.0, end: 6.5, text: 'FIRST-CLASS LUXURY', accent: '#f5cb5c', mode: 'GALA', voiceover: ['Gold, fine wine, and chandeliers—', 'no expense was spared.'] },
  { start: 6.5, end: 9.5, text: 'APRIL 14, 1912 — 11:39 PM', accent: '#cbe8ff', mode: 'CRUISING', voiceover: ['Full speed through', 'a freezing Arctic night.'] },
  { start: 9.5, end: 12.5, text: '11:40 PM — IMPACT', accent: '#ff4d5a', mode: 'IMPACT', voiceover: ['A hidden wall of ice', 'tears open the starboard bow.'] },
  { start: 12.5, end: 16.0, text: '1:15 AM — NOT ENOUGH LIFEBOATS', accent: '#ffd166', mode: 'EVACUATION', voiceover: ['Flares light the sky—', 'there aren\'t enough lifeboats.'] },
  { start: 16.0, end: 19.5, text: '2:18 AM — BREAKUP', accent: '#ff6b6b', mode: 'BREAKUP', voiceover: ['Lights flicker dead', 'as the hull snaps in two.'] },
  { start: 19.5, end: 23.0, text: '28°F — FREEZING WATER', accent: '#90e0ef', mode: 'FREEZING', voiceover: ['In sub-freezing seas,', 'survival lasted minutes.'] },
  { start: 23.0, end: 26.5, text: '2:20 AM — ~1,500+ LOST', accent: '#a8dadc', mode: 'SINKING', voiceover: ['Both halves descend', 'into the crushing dark.'] },
  { start: 26.5, end: 30.0, text: '12,500 FT BELOW', accent: '#72efdd', mode: 'WRECK', voiceover: ['Silent on the seabed—', '12,500 feet below.'] },
];

export function getBeatAtTime(t) {
  return STORYBOARD_BEATS.find((b) => t >= b.start && t < b.end) || STORYBOARD_BEATS[0];
}

export function createHudOverlay(parent = document.body) {
  const el = document.createElement('div');
  el.id = 'titanic-hud';
  Object.assign(el.style, {
    position: 'fixed',
    top: '210px',
    left: '50%',
    transform: 'translateX(-50%)',
    width: '920px',
    textAlign: 'center',
    fontFamily: "'Press Start 2P', 'Space Grotesk', monospace",
    fontSize: '30px',
    fontWeight: '800',
    letterSpacing: '2px',
    color: '#fcfaf5',
    textShadow: '0 4px 16px rgba(0,0,0,0.85)',
    background: 'rgba(10, 18, 32, 0.72)',
    border: '3px solid rgba(255, 255, 255, 0.22)',
    borderRadius: '14px',
    padding: '18px 28px',
    pointerEvents: 'none',
    zIndex: '10',
  });
  parent.appendChild(el);

  function updateHud(t) {
    const beat = getBeatAtTime(t);
    el.textContent = beat.text;
    el.style.borderColor = beat.accent;
    el.style.color = beat.accent;
  }

  return { updateHud, el };
}
