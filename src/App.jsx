import { PHASE } from './game/constants.js';
import { useGameEngine } from './game/useGameEngine.js';
import Hud from './components/Hud.jsx';
import TutorialToast from './components/TutorialToast.jsx';
import TitleScreen from './components/TitleScreen.jsx';
import PauseOverlay from './components/PauseOverlay.jsx';
import VictoryOverlay from './components/VictoryOverlay.jsx';
import DefeatOverlay from './components/DefeatOverlay.jsx';
import TouchControls from './components/TouchControls.jsx';

export default function App() {
  const { canvasRef, engineRef, snapshot } = useGameEngine();
  const phase = snapshot.phase;
  const showHud = phase === PHASE.PLAYING || phase === PHASE.PAUSED;

  const start = () => engineRef.current?.startLevel();
  const resume = () => engineRef.current?.resume();
  const restart = () => engineRef.current?.restart();
  const menu = () => engineRef.current?.toTitle();

  return (
    <div className="app">
      <div className="stage">
        <canvas
          ref={canvasRef}
          className="game-canvas"
          aria-label="PARADOX: The Last Timeline — playable game canvas"
        />

        <div className="hud-frame" aria-hidden="true">
          <span className="hud-frame__corner hud-frame__corner--tl" />
          <span className="hud-frame__corner hud-frame__corner--tr" />
          <span className="hud-frame__corner hud-frame__corner--bl" />
          <span className="hud-frame__corner hud-frame__corner--br" />
          <span className="hud-frame__scan" />
        </div>

        <Hud snapshot={snapshot} visible={showHud} />
        {showHud && <TutorialToast toast={snapshot.toast} />}
        {showHud && <TouchControls engineRef={engineRef} />}

        {phase === PHASE.TITLE && <TitleScreen onStart={start} />}

        {phase === PHASE.PAUSED && (
          <PauseOverlay
            stats={snapshot.stats}
            onResume={resume}
            onRestart={restart}
            onMenu={menu}
          />
        )}

        {phase === PHASE.VICTORY && (
          <VictoryOverlay stats={snapshot.stats} onRestart={restart} onMenu={menu} />
        )}

        {phase === PHASE.DEFEAT && <DefeatOverlay onRestart={restart} onMenu={menu} />}

        <div className="rotate-hint" aria-hidden="true">Rotate device · landscape recommended</div>
      </div>
    </div>
  );
}
