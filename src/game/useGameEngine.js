import { useEffect, useRef, useState } from 'react';
import { EMPTY_SNAPSHOT, GameEngine } from './GameEngine.js';

/**
 * Mounts exactly one GameEngine against the canvas and keeps a React snapshot
 * of the simulation state in sync for the HUD.
 */
export function useGameEngine() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const engine = new GameEngine({ canvas, onSnapshot: setSnapshot });
    engineRef.current = engine;
    engine.start();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  return { canvasRef, engineRef, snapshot };
}

export default useGameEngine;
