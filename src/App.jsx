import { PHASE } from './game/constants.js';
import { useGameEngine } from './game/useGameEngine.js';
import Hud from './components/Hud.jsx';
import TutorialToast from './components/TutorialToast.jsx';
import TitleScreen from './components/TitleScreen.jsx';
import PauseOverlay from './components/PauseOverlay.jsx';
import VictoryOverlay from './components/VictoryOverlay.jsx';
import DefeatOverlay from './components/DefeatOverlay.jsx';
import TouchControls from './components/TouchControls.jsx';
import DevVisionPanel from './components/DevVisionPanel.jsx';
import DemoOverlay from './components/DemoOverlay.jsx';

export default function App() {
  const { canvasRef, engineRef, snapshot } = useGameEngine();
  const phase = snapshot.phase;
  const showHud = phase === PHASE.PLAYING || phase === PHASE.PAUSED;
  const demoActive = Boolean(snapshot.demo?.active);

  const start = () => engineRef.current?.startLevel();
  const startDemo = () => engineRef.current?.startDemo();
  const resume = () => engineRef.current?.resume();
  const restart = () => engineRef.current?.restart();
  const menu = () => engineRef.current?.toTitle();
  const nextLevel = () => engineRef.current?.nextLevel();
  const skipDemo = () => engineRef.current?.abortDemo();
  const toggleDevVision = () => engineRef.current?.toggleDevVision();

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

        <Hud
          snapshot={snapshot}
          visible={showHud}
          engineRef={engineRef}
          onToggleDevVision={toggleDevVision}
        />
        {showHud && !demoActive && <TutorialToast toast={snapshot.toast} />}
        {showHud && !demoActive && <TouchControls engineRef={engineRef} />}
        {showHud && <DemoOverlay demo={snapshot.demo} onSkip={skipDemo} />}
        {showHud && snapshot.devVision && <DevVisionPanel snapshot={snapshot} />}

        {phase === PHASE.TITLE && (
          <TitleScreen onStart={start} onDemo={startDemo} engineRef={engineRef} />
        )}

        {phase === PHASE.PAUSED && (
          <PauseOverlay stats={snapshot.stats} onResume={resume} onRestart={restart} onMenu={menu} />
        )}

        {phase === PHASE.VICTORY && (
          <VictoryOverlay
            stats={snapshot.stats}
            coresTotal={snapshot.coresTotal}
            levelIndex={snapshot.levelIndex}
            levelTotal={snapshot.levelTotal}
            hasNext={snapshot.hasNextLevel}
            demoComplete={snapshot.demoComplete}
            onRestart={restart}
            onNext={nextLevel}
            onMenu={menu}
          />
        )}

        {phase === PHASE.DEFEAT && <DefeatOverlay onRestart={restart} onMenu={menu} />}

        <div className="rotate-hint" aria-hidden="true">Rotate device · landscape recommended</div>
      </div>
    </div>
  );
}
