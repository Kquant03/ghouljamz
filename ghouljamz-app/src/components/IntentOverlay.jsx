/**
 * IntentOverlay — Floating Orpheus intent text display.
 * Shows Orpheus's poetic description of the current choreographic moment.
 * Fades gracefully between intent strings.
 */
import { useState, useEffect, useRef } from 'react';

export function IntentOverlay({ intent, visible = true }) {
  const [displayedIntent, setDisplayedIntent] = useState(intent);
  const [opacity, setOpacity]   = useState(1);
  const fadeTimer = useRef(null);

  useEffect(() => {
    if (intent === displayedIntent) return;
    // Fade out → update text → fade in
    setOpacity(0);
    fadeTimer.current = setTimeout(() => {
      setDisplayedIntent(intent);
      setOpacity(0.65);
    }, 800);
    return () => clearTimeout(fadeTimer.current);
  }, [intent]);

  if (!visible || !displayedIntent) return null;

  return (
    <div style={{
      position:      'fixed',
      bottom:        48,
      left:          '50%',
      transform:     'translateX(-50%)',
      color:         `rgba(200, 175, 255, ${opacity})`,
      fontSize:      15,
      fontStyle:     'italic',
      fontFamily:    'Georgia, serif',
      letterSpacing: '0.06em',
      textShadow:    '0 0 24px rgba(140, 80, 255, 0.5)',
      transition:    'opacity 0.8s ease',
      maxWidth:      520,
      textAlign:     'center',
      pointerEvents: 'none',
      userSelect:    'none',
      zIndex:        100,
    }}>
      {displayedIntent}
    </div>
  );
}
