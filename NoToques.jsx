/**
 * No Toques el Color Prohibido — React/JSX Version
 * Un archivo único, sin dependencias externas (solo React + Tailwind base)
 * Estilos via <style> tag inyectado + clases inline
 */

import { useState, useEffect, useRef, useCallback } from "react";

/* ============================================================
   DATOS Y CONFIGURACIÓN
============================================================ */

const COLORS = [
  { name: "ROJO",     hex: "#FF3B30" },
  { name: "AZUL",     hex: "#0A84FF" },
  { name: "VERDE",    hex: "#30D158" },
  { name: "AMARILLO", hex: "#FFD60A" },
  { name: "NARANJA",  hex: "#FF9F0A" },
  { name: "ROSA",     hex: "#FF375F" },
  { name: "CIAN",     hex: "#00C7BE" },
  { name: "PÚRPURA",  hex: "#BF5AF2" },
  { name: "LIMA",     hex: "#A8E063" },
  { name: "FUCSIA",   hex: "#FF6AD5" },
];

const SPEED_LEVELS  = [2000, 1700, 1400, 1200, 1000, 850, 700, 600]; // ms por ronda
const POINTS_PER_LVL = 5;   // aciertos para subir de nivel
const MIN_BLOCKS     = 4;
const MAX_BLOCKS     = 6;

/* ============================================================
   AUDIO SINTETIZADO (Web Audio API, sin archivos)
============================================================ */

let _audioCtx = null;
function getCtx() {
  if (!_audioCtx) _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return _audioCtx;
}

function playSound(type) {
  try {
    const ctx = getCtx();
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === "correct") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(820, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.18);

    } else if (type === "wrong") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.32);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.32);

    } else if (type === "levelup") {
      [600, 800, 1000].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.connect(g); g.connect(ctx.destination);
        o.type = "sine"; o.frequency.value = freq;
        const t = ctx.currentTime + i * 0.06;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.12, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        o.start(t); o.stop(t + 0.22);
      });
    }
  } catch (_) { /* silencio si el navegador bloquea */ }
}

/* ============================================================
   ESTILOS GLOBALES (inyectados una vez)
============================================================ */

const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Outfit:wght@400;600;800&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

  html, body, #root {
    height: 100%;
    background: #0a0a0f;
    color: #f0f0ff;
    font-family: 'Outfit', sans-serif;
    overscroll-behavior: none;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }

  body { overflow: hidden; }

  /* Animaciones */
  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(14px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes pop {
    0%   { transform: scale(0.75); opacity: 0; }
    60%  { transform: scale(1.08); }
    100% { transform: scale(1);    opacity: 1; }
  }
  @keyframes pulse-ring {
    0%, 100% { border-color: rgba(255,45,85,0.25); }
    50%       { border-color: rgba(255,45,85,0.7); }
  }
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20%     { transform: translateX(-9px) rotate(-4deg); }
    40%     { transform: translateX(9px)  rotate(4deg); }
    60%     { transform: translateX(-5px) rotate(-2deg); }
    80%     { transform: translateX(5px)  rotate(2deg); }
  }
  @keyframes countPop {
    0%   { transform: scale(1.6); opacity: 0; }
    25%  { transform: scale(0.9); opacity: 1; }
    80%  { transform: scale(1);   opacity: 1; }
    100% { transform: scale(0.8); opacity: 0; }
  }
  @keyframes ripple {
    to { transform: scale(4); opacity: 0; }
  }
  @keyframes flashBlock {
    0%   { filter: brightness(1); }
    50%  { filter: brightness(1.8); }
    100% { filter: brightness(1); }
  }
  @keyframes logoPulse {
    0%,100% { box-shadow: 0 0 40px rgba(0,229,255,.28), 0 0 80px rgba(255,45,85,.12); }
    50%     { box-shadow: 0 0 65px rgba(0,229,255,.5),  0 0 110px rgba(255,45,85,.25); }
  }
  @keyframes deathFlash {
    0%   { opacity: .4; }
    100% { opacity: 0; }
  }

  .fade-up   { animation: fadeUp   .3s ease both; }
  .pop-in    { animation: pop      .35s cubic-bezier(.17,.67,.5,1.4) both; }
  .shake     { animation: shake    .5s ease both; }
  .count-pop { animation: countPop .92s ease both; }
  .flash-block { animation: flashBlock .22s ease; }

  /* Grid cell táctil */
  .color-cell {
    border-radius: 20px;
    cursor: pointer;
    position: relative;
    overflow: hidden;
    border: 1.5px solid rgba(255,255,255,.07);
    transition: transform .15s cubic-bezier(.4,0,.2,1);
    user-select: none;
    -webkit-user-select: none;
  }
  .color-cell:active { transform: scale(.92); }

  .ripple-el {
    position: absolute;
    border-radius: 50%;
    background: rgba(255,255,255,.32);
    transform: scale(0);
    animation: ripple .44s linear;
    pointer-events: none;
  }

  /* Scrollbar oculto */
  ::-webkit-scrollbar { display: none; }

  /* Logo */
  .logo-icon {
    animation: logoPulse 3s ease-in-out infinite;
  }

  /* Forbidden ring pulse */
  .forbidden-ring {
    animation: pulse-ring 1s ease-in-out infinite;
  }
`;

function injectStyles() {
  if (document.getElementById("ntcp-styles")) return;
  const el = document.createElement("style");
  el.id = "ntcp-styles";
  el.textContent = GLOBAL_CSS;
  document.head.appendChild(el);
}

/* ============================================================
   HOOK: useHighScore
============================================================ */

function useHighScore() {
  const [hs, setHs] = useState(() => parseInt(localStorage.getItem("ntcp_hs") || "0"));
  const save = useCallback((val) => {
    if (val > hs) {
      setHs(val);
      localStorage.setItem("ntcp_hs", String(val));
      return true;
    }
    return false;
  }, [hs]);
  return [hs, save];
}

/* ============================================================
   COMPONENTE: DeathOverlay
============================================================ */

function DeathOverlay({ visible }) {
  return (
    <div style={{
      position: "fixed", inset: 0,
      background: "rgba(255,0,50,.38)",
      zIndex: 200,
      pointerEvents: "none",
      animation: visible ? "deathFlash .4s ease forwards" : "none",
      opacity: visible ? 1 : 0,
    }} />
  );
}

/* ============================================================
   COMPONENTE: Countdown
============================================================ */

function Countdown({ count }) {
  return (
    <div style={{
      position: "fixed", inset: 0,
      background: "#0a0a0f",
      zIndex: 100,
      display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center",
      gap: 12,
    }}>
      <div
        key={count}          /* key fuerza re-mount y re-trigger de la animación */
        className="count-pop"
        style={{
          fontFamily: "'Bebas Neue', sans-serif",
          fontSize: "clamp(120px, 30vw, 160px)",
          letterSpacing: "-4px",
          lineHeight: 1,
          background: "linear-gradient(135deg, #00e5ff, #ff2d55)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
        }}
      >
        {count}
      </div>
      <div style={{
        fontSize: 14, letterSpacing: "3px",
        textTransform: "uppercase", color: "rgba(255,255,255,.4)",
      }}>
        ¡Prepárate!
      </div>
    </div>
  );
}

/* ============================================================
   COMPONENTE: StartScreen
============================================================ */

function StartScreen({ highScore, onPlay }) {
  return (
    <div className="fade-up" style={{
      width: "100%", display: "flex",
      flexDirection: "column", alignItems: "center", gap: 20,
    }}>
      {/* Logo */}
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
        <div className="logo-icon" style={{
          width: 74, height: 74, borderRadius: 20,
          background: "linear-gradient(135deg, #00e5ff 0%, #ff2d55 100%)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 38,
        }}>🚫</div>

        <h1 style={{
          fontFamily: "'Bebas Neue', sans-serif",
          fontSize: "clamp(28px, 9vw, 46px)",
          letterSpacing: "3px", textAlign: "center", lineHeight: 1.1,
          background: "linear-gradient(90deg, #00e5ff, #fff, #ff2d55)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          backgroundClip: "text",
        }}>
          No toques<br />el color<br />prohibido
        </h1>

        <p style={{
          fontSize: 12, letterSpacing: "1.5px",
          textTransform: "uppercase", color: "rgba(255,255,255,.35)",
        }}>
          Toca rápido · Piensa más rápido
        </p>
      </div>

      {/* High score badge */}
      {highScore > 0 && (
        <div className="pop-in" style={{
          display: "flex", alignItems: "center", gap: 8,
          background: "rgba(255,215,0,.08)",
          border: "1px solid rgba(255,215,0,.22)",
          borderRadius: 50, padding: "10px 22px",
          fontSize: 14, fontWeight: 600, color: "#ffd700",
        }}>
          🏆 &nbsp; Récord: {highScore} puntos
        </div>
      )}

      {/* Instrucciones */}
      <div style={{
        width: "100%",
        background: "#12121a",
        border: "1px solid rgba(255,255,255,.07)",
        borderRadius: 20, padding: 20,
        display: "flex", flexDirection: "column", gap: 12,
      }}>
        <p style={{ fontSize: 11, letterSpacing: "2px", textTransform: "uppercase", color: "#00e5ff", fontWeight: 600 }}>
          ¿Cómo jugar?
        </p>
        {[
          ["🔴", "Verás un color PROHIBIDO en la parte superior."],
          ["👆", "Toca cualquier bloque EXCEPTO el color prohibido."],
          ["⚡", "¡Tienes poco tiempo! La velocidad aumenta con cada acierto."],
          ["💀", "Si tocas el prohibido o se acaba el tiempo, ¡pierdes!"],
        ].map(([icon, text]) => (
          <div key={text} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 14, color: "rgba(255,255,255,.68)", lineHeight: 1.45 }}>
            <span style={{ fontSize: 18, flexShrink: 0 }}>{icon}</span>
            <span>{text}</span>
          </div>
        ))}
      </div>

      <Btn onClick={onPlay}>JUGAR</Btn>
    </div>
  );
}

/* ============================================================
   COMPONENTE: GameScreen
============================================================ */

function GameScreen({ score, highScore, forbidden, colors, timerPct, level, onTap }) {
  const maxLevel = SPEED_LEVELS.length;

  // Color de la barra según tiempo restante
  const barColor =
    timerPct < 0.3 ? "linear-gradient(90deg, #ff2d55, #ff6b6b)"
    : timerPct < 0.6 ? "linear-gradient(90deg, #ffd60a, #fff)"
    : "linear-gradient(90deg, #00e5ff, #fff)";

  // Columnas del grid: 3 si hay 6 bloques, 2 si no
  const cols = colors.length === 6 ? "1fr 1fr 1fr" : "1fr 1fr";

  return (
    <div style={{
      width: "100%", minHeight: "100dvh",
      display: "flex", flexDirection: "column",
    }}>
      {/* HUD */}
      <div style={{
        display: "flex", justifyContent: "space-between",
        padding: "16px 22px 10px",
      }}>
        <HudBlock label="Puntos" value={score} color="#00e5ff" />
        <HudBlock label="Récord" value={Math.max(score, highScore)} color="#ffd700" />
      </div>

      {/* Barra de tiempo */}
      <div style={{ padding: "0 20px 10px" }}>
        <div style={{
          height: 5, borderRadius: 99,
          background: "rgba(255,255,255,.06)", overflow: "hidden",
        }}>
          <div style={{
            height: "100%", borderRadius: 99,
            width: `${timerPct * 100}%`,
            background: barColor,
            transition: "width 0.05s linear, background 0.3s",
          }} />
        </div>
      </div>

      {/* Color prohibido */}
      <div style={{
        padding: "8px 20px 10px",
        display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
      }}>
        <p style={{ fontSize: 10, letterSpacing: "2px", textTransform: "uppercase", color: "#ff2d55", fontWeight: 600 }}>
          ⛔ NO TOCAR
        </p>
        <div className="forbidden-ring" style={{
          display: "flex", alignItems: "center", gap: 10,
          background: "rgba(255,45,85,.08)",
          border: "1px solid rgba(255,45,85,.3)",
          borderRadius: 50, padding: "10px 22px",
        }}>
          <div style={{
            width: 26, height: 26, borderRadius: "50%",
            background: forbidden?.hex,
            border: "2px solid rgba(255,255,255,.3)",
            flexShrink: 0,
            transition: "background .2s",
          }} />
          <span style={{
            fontFamily: "'Bebas Neue', sans-serif",
            fontSize: 22, letterSpacing: "2px",
          }}>
            {forbidden?.name}
          </span>
        </div>
      </div>

      {/* Dots de velocidad */}
      <div style={{ display: "flex", justifyContent: "center", gap: 6, padding: "0 20px 8px" }}>
        {Array.from({ length: maxLevel }).map((_, i) => (
          <div key={i} style={{
            width: 6, height: 6, borderRadius: "50%",
            background: i <= level
              ? (level >= maxLevel - 2 ? "#ff2d55" : "#00e5ff")
              : "rgba(255,255,255,.12)",
            transition: "background .3s",
          }} />
        ))}
      </div>

      {/* Grid de colores */}
      <div style={{
        flex: 1, padding: "6px 16px 20px",
        display: "grid",
        gridTemplateColumns: cols,
        gap: 12, alignContent: "stretch",
      }}>
        {colors.map((color) => (
          <ColorBlock key={color.name} color={color} onTap={onTap} />
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   COMPONENTE: ColorBlock (con ripple)
============================================================ */

function ColorBlock({ color, onTap }) {
  const ref = useRef(null);
  const [flashing, setFlashing] = useState(false);

  const handlePointerDown = (e) => {
    e.preventDefault();

    // Ripple
    const rect = ref.current.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = document.createElement("div");
    ripple.className = "ripple-el";
    ripple.style.cssText = `
      width: ${size}px; height: ${size}px;
      left: ${rect.width / 2 - size / 2}px;
      top: ${rect.height / 2 - size / 2}px;
    `;
    ref.current.appendChild(ripple);
    ripple.addEventListener("animationend", () => ripple.remove(), { once: true });

    // Notificar al padre
    onTap(color, () => {
      // callback "correcto" → flash
      setFlashing(true);
      setTimeout(() => setFlashing(false), 220);
    });
  };

  return (
    <div
      ref={ref}
      className={`color-cell${flashing ? " flash-block" : ""}`}
      style={{
        background: color.hex,
        boxShadow: `0 8px 28px ${color.hex}55`,
        minHeight: 120,
      }}
      onPointerDown={handlePointerDown}
    />
  );
}

/* ============================================================
   COMPONENTE: GameOver
============================================================ */

function GameOver({ score, highScore, isNewRecord, forbidden, byTimeout, onRetry, onMenu }) {
  return (
    <div className="fade-up" style={{
      width: "100%", display: "flex",
      flexDirection: "column", alignItems: "center", gap: 18,
    }}>
      <div className="shake" style={{ fontSize: 64 }}>💥</div>

      <h2 style={{
        fontFamily: "'Bebas Neue', sans-serif",
        fontSize: 52, letterSpacing: "5px",
        color: "#ff2d55",
        textShadow: "0 0 30px rgba(255,45,85,.5)",
      }}>
        GAME OVER
      </h2>

      {/* Motivo */}
      <div style={{
        display: "flex", alignItems: "center", gap: 10,
        background: "rgba(255,45,85,.06)",
        border: "1px solid rgba(255,45,85,.2)",
        borderRadius: 50, padding: "10px 20px",
        fontSize: 13, color: "rgba(255,255,255,.6)",
      }}>
        {byTimeout ? (
          <>
            <span style={{ fontSize: 16 }}>⏱</span>
            <span>Se acabó el tiempo</span>
          </>
        ) : (
          <>
            <div style={{
              width: 20, height: 20, borderRadius: "50%",
              background: forbidden?.hex,
              border: "2px solid rgba(255,255,255,.3)",
              flexShrink: 0,
            }} />
            <span>Tocaste {forbidden?.name} (era el prohibido)</span>
          </>
        )}
      </div>

      {/* Nuevo récord */}
      {isNewRecord && score > 0 && (
        <div className="pop-in" style={{
          background: "rgba(255,215,0,.1)",
          border: "1px solid rgba(255,215,0,.3)",
          borderRadius: 50, padding: "8px 22px",
          fontSize: 13, fontWeight: 600, color: "#ffd700",
          letterSpacing: "1px",
        }}>
          🏆 ¡Nuevo récord personal!
        </div>
      )}

      {/* Puntajes */}
      <div style={{
        width: "100%",
        background: "#12121a",
        border: "1px solid rgba(255,255,255,.07)",
        borderRadius: 20, padding: 24,
        display: "flex", flexDirection: "column", gap: 14,
      }}>
        <ScoreRow label="Puntuación" value={score} color="#00e5ff" />
        <div style={{ height: 1, background: "rgba(255,255,255,.07)" }} />
        <ScoreRow label="Mejor marca" value={highScore} color="#ffd700" />
      </div>

      <Btn onClick={onRetry}>REINTENTAR</Btn>
      <Btn variant="secondary" onClick={onMenu}>MENÚ</Btn>
    </div>
  );
}

/* ============================================================
   SUB-COMPONENTES PEQUEÑOS
============================================================ */

function HudBlock({ label, value, color }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
      <span style={{ fontSize: 10, letterSpacing: "1.5px", textTransform: "uppercase", color: "rgba(255,255,255,.35)", fontWeight: 600 }}>
        {label}
      </span>
      <span style={{
        fontFamily: "'Bebas Neue', sans-serif",
        fontSize: 34, letterSpacing: "2px", lineHeight: 1, color,
      }}>
        {value}
      </span>
    </div>
  );
}

function ScoreRow({ label, value, color }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <span style={{ fontSize: 12, color: "rgba(255,255,255,.4)", textTransform: "uppercase", letterSpacing: "1.5px", fontWeight: 600 }}>
        {label}
      </span>
      <span style={{
        fontFamily: "'Bebas Neue', sans-serif",
        fontSize: 38, letterSpacing: "2px", color,
      }}>
        {value}
      </span>
    </div>
  );
}

function Btn({ children, onClick, variant = "primary" }) {
  const isPrimary = variant === "primary";
  return (
    <button
      onClick={onClick}
      style={{
        width: "100%", padding: "18px 32px",
        border: isPrimary ? "none" : "1px solid rgba(255,255,255,.1)",
        borderRadius: 16,
        fontFamily: "'Bebas Neue', sans-serif",
        fontSize: 22, letterSpacing: "3px",
        cursor: "pointer",
        background: isPrimary
          ? "linear-gradient(135deg, #00e5ff 0%, #0099bb 100%)"
          : "#12121a",
        color: isPrimary ? "#000" : "#f0f0ff",
        boxShadow: isPrimary ? "0 4px 30px rgba(0,229,255,.28)" : "none",
        transition: "transform .15s, box-shadow .15s",
        touchAction: "manipulation",
      }}
      onPointerDown={e => { e.currentTarget.style.transform = "scale(.95)"; }}
      onPointerUp={e => { e.currentTarget.style.transform = "scale(1)"; }}
      onPointerLeave={e => { e.currentTarget.style.transform = "scale(1)"; }}
    >
      {children}
    </button>
  );
}

/* ============================================================
   UTILIDADES
============================================================ */

function shuffle(arr) {
  return [...arr].sort(() => Math.random() - 0.5);
}

function pickColors(level) {
  const n = Math.min(MIN_BLOCKS + Math.floor(level / 3), MAX_BLOCKS);
  return shuffle(COLORS).slice(0, n);
}

/* ============================================================
   COMPONENTE PRINCIPAL: App
============================================================ */

// Estados posibles del juego
const PHASE = {
  START:     "start",
  COUNTDOWN: "countdown",
  PLAYING:   "playing",
  GAMEOVER:  "gameover",
};

export default function App() {
  // Inyectar estilos globales una sola vez
  useEffect(() => { injectStyles(); }, []);

  const [phase, setPhase]           = useState(PHASE.START);
  const [countNum, setCountNum]     = useState(3);
  const [score, setScore]           = useState(0);
  const [level, setLevel]           = useState(0);
  const [colors, setColors]         = useState([]);
  const [forbidden, setForbidden]   = useState(null);
  const [timerPct, setTimerPct]     = useState(1);
  const [deathFlash, setDeathFlash] = useState(false);
  const [lostByTimeout, setLostByTimeout] = useState(false);

  const [highScore, saveHighScore]  = useHighScore();
  const [isNewRecord, setIsNewRecord] = useState(false);

  // Refs para el loop de timer (evitar stale closures)
  const rafRef       = useRef(null);
  const startTimeRef = useRef(0);
  const roundMsRef   = useRef(2000);
  const gameActiveRef = useRef(false);

  /* ------ Iniciar cuenta regresiva ------ */
  const startCountdown = useCallback(() => {
    setPhase(PHASE.COUNTDOWN);
    setCountNum(3);

    let n = 3;
    const tick = () => {
      n--;
      if (n <= 0) {
        beginGame();
        return;
      }
      setCountNum(n);
      setTimeout(tick, 920);
    };
    setTimeout(tick, 920);
  }, []); // eslint-disable-line

  /* ------ Comenzar partida ------ */
  const beginGame = useCallback(() => {
    setScore(0);
    setLevel(0);
    setIsNewRecord(false);
    gameActiveRef.current = true;
    setPhase(PHASE.PLAYING);

    // newRound se dispara en el efecto que observa phase === PLAYING
  }, []);

  /* ------ Nueva ronda ------ */
  const newRound = useCallback((currentScore, currentLevel) => {
    cancelAnimationFrame(rafRef.current);

    const newColors   = pickColors(currentLevel);
    const newForbidden = newColors[Math.floor(Math.random() * newColors.length)];

    setColors(newColors);
    setForbidden(newForbidden);
    setTimerPct(1);

    const ms = SPEED_LEVELS[Math.min(currentLevel, SPEED_LEVELS.length - 1)];
    roundMsRef.current = ms;
    startTimeRef.current = performance.now();

    // Loop del timer
    const tick = (now) => {
      if (!gameActiveRef.current) return;
      const elapsed = now - startTimeRef.current;
      const pct = Math.max(0, 1 - elapsed / roundMsRef.current);
      setTimerPct(pct);

      if (elapsed >= roundMsRef.current) {
        // Tiempo agotado
        triggerLoss(true);
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, []); // eslint-disable-line

  /* Lanzar primera ronda cuando el juego inicia */
  useEffect(() => {
    if (phase === PHASE.PLAYING) {
      newRound(0, 0);
    }
    return () => {
      cancelAnimationFrame(rafRef.current);
    };
  }, [phase]); // eslint-disable-line

  /* ------ Tap en un bloque ------ */
  const handleTap = useCallback((color, flashCallback) => {
    if (!gameActiveRef.current) return;

    setForbidden(prev => {
      if (!prev) return prev;

      if (color.name === prev.name) {
        // ❌ Prohibido
        triggerLoss(false);
      } else {
        // ✅ Correcto
        playSound("correct");
        flashCallback();

        setScore(s => {
          const ns = s + 1;
          setLevel(l => {
            const nl = Math.floor(ns / POINTS_PER_LVL);
            if (nl > l) {
              playSound("levelup");
              setTimeout(() => newRound(ns, nl), 80);
              return nl;
            }
            setTimeout(() => newRound(ns, l), 80);
            return l;
          });
          return ns;
        });
      }
      return prev;
    });
  }, [newRound]); // eslint-disable-line

  /* ------ Perder ------ */
  function triggerLoss(byTimeout) {
    gameActiveRef.current = false;
    cancelAnimationFrame(rafRef.current);
    playSound("wrong");

    setDeathFlash(true);
    setLostByTimeout(byTimeout);

    setTimeout(() => {
      setDeathFlash(false);
      setScore(s => {
        const nr = saveHighScore(s);
        setIsNewRecord(nr);
        return s;
      });
      setPhase(PHASE.GAMEOVER);
    }, 380);
  }

  /* ------ Prevenir scroll en móvil ------ */
  useEffect(() => {
    const prevent = (e) => e.preventDefault();
    document.addEventListener("touchmove", prevent, { passive: false });
    return () => document.removeEventListener("touchmove", prevent);
  }, []);

  /* ============================================================
     RENDER
  ============================================================ */
  return (
    <div style={{
      minHeight: "100dvh",
      background: "#0a0a0f",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: phase === PHASE.PLAYING ? "flex-start" : "center",
      position: "relative",
      overflowY: phase === PHASE.PLAYING ? "hidden" : "auto",
    }}>

      {/* Fondo decorativo */}
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
        backgroundImage:
          "linear-gradient(rgba(255,255,255,.02) 1px, transparent 1px)," +
          "linear-gradient(90deg, rgba(255,255,255,.02) 1px, transparent 1px)",
        backgroundSize: "40px 40px",
      }} />
      <div style={{
        position: "fixed", width: 380, height: 380,
        top: -100, right: -100, borderRadius: "50%",
        background: "rgba(0,229,255,.07)", filter: "blur(90px)",
        pointerEvents: "none", zIndex: 0,
      }} />
      <div style={{
        position: "fixed", width: 340, height: 340,
        bottom: -80, left: -80, borderRadius: "50%",
        background: "rgba(255,45,85,.07)", filter: "blur(90px)",
        pointerEvents: "none", zIndex: 0,
      }} />

      {/* Flash de muerte */}
      <DeathOverlay visible={deathFlash} />

      {/* Countdown */}
      {phase === PHASE.COUNTDOWN && <Countdown count={countNum} />}

      {/* Contenido principal */}
      <div style={{
        position: "relative", zIndex: 1,
        width: "100%", maxWidth: 480,
        padding: phase === PHASE.PLAYING ? 0 : 20,
        display: "flex", flexDirection: "column",
        alignItems: "center", gap: 20,
      }}>

        {phase === PHASE.START && (
          <StartScreen highScore={highScore} onPlay={startCountdown} />
        )}

        {phase === PHASE.PLAYING && (
          <GameScreen
            score={score}
            highScore={highScore}
            forbidden={forbidden}
            colors={colors}
            timerPct={timerPct}
            level={level}
            onTap={handleTap}
          />
        )}

        {phase === PHASE.GAMEOVER && (
          <GameOver
            score={score}
            highScore={highScore}
            isNewRecord={isNewRecord}
            forbidden={forbidden}
            byTimeout={lostByTimeout}
            onRetry={startCountdown}
            onMenu={() => setPhase(PHASE.START)}
          />
        )}

      </div>
    </div>
  );
}
