import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, BookOpen, Check, Clock3, Compass,
  Gamepad2, House, LockKeyhole, Palette, Sparkles, Sprout, TreePine, Trophy, Waves
} from 'lucide-react';
import { db } from '../../lib/db';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import { useUiLanguage } from '../../lib/uiLanguage';
import { formatAppNumber, localText } from '../../lib/locale';
import { formatDuration, startOfLocalDay } from '../../utils/time';
import { dailySeries } from '../../utils/stats';
import {
  calculateWorldProgress, canOccupy, findWorldPath, validWorldSessions, WORLD_ACHIEVEMENTS, loadWorldProfile,
  saveWorldProfile, type AvatarTone, type WorldPlace, type WorldProfile
} from './world-model';
import { drawWorld, hitTestPlace, screenToTile, WORLD_HEIGHT, WORLD_WIDTH } from './world-engine';
import './world.css';

const toneOptions: Array<{ id: AvatarTone; label: string; color: string }> = [
  { id: 'mint', label: 'Mint', color: '#69c49a' },
  { id: 'ocean', label: 'Ocean', color: '#6da8d3' },
  { id: 'coral', label: 'Coral', color: '#e58b79' }
];

function placeCopy(place: WorldPlace, fa: boolean, unlocked: boolean) {
  const content: Record<WorldPlace, { title: string; description: string; action: string }> = {
    home: {
      title: fa ? '\u062e\u0627\u0646\u0647 \u0645\u0637\u0627\u0644\u0639\u0647' : 'Study cottage',
      description: fa ? '\u0627\u06cc\u0646\u062c\u0627 \u0645\u06a9\u0627\u0646 \u0622\u0631\u0627\u0645 \u062a\u0648\u0633\u062a. \u0628\u0631\u0627\u06cc \u06cc\u06a9 \u062c\u0644\u0633\u0647 \u0645\u0637\u0627\u0644\u0639\u0647 \u0622\u0645\u0627\u062f\u0647\u200c\u0627\u06cc\u061f' : 'Your quiet place on the island. Ready for a focused study session?',
      action: fa ? '\u0634\u0631\u0648\u0639 \u0645\u0637\u0627\u0644\u0639\u0647' : 'Start studying'
    },
    garden: {
      title: fa ? '\u0628\u0627\u063a\u0686\u0647 \u06a9\u0648\u0686\u06a9' : 'Little garden',
      description: unlocked ? (fa ? '\u0628\u0627\u063a\u0686\u0647\u200c\u0627\u062a \u0628\u0627 \u0647\u0631 \u062c\u0644\u0633\u0647 \u0645\u0637\u0627\u0644\u0639\u0647 \u0633\u0631\u0632\u0646\u062f\u0647\u200c\u062a\u0631 \u0645\u06cc\u200c\u0634\u0648\u062f.' : 'Your garden grows as you build a steady study habit.') : (fa ? '\u0628\u0627 \u06f3\u06f0 \u062f\u0642\u06cc\u0642\u0647 \u0645\u0637\u0627\u0644\u0639\u0647\u060c \u0627\u0648\u0644\u06cc\u0646 \u0628\u0630\u0631\u0647\u0627 \u0631\u0627 \u0622\u0632\u0627\u062f \u06a9\u0646.' : 'Study for 30 minutes to unlock the first seeds.'),
      action: fa ? '\u0628\u0631\u0648 \u0628\u0647 \u062a\u0627\u06cc\u0645\u0631' : 'Open focus timer'
    },
    grove: {
      title: fa ? '\u0628\u0648\u0633\u062a\u0627\u0646 \u062f\u0627\u0646\u0634' : 'Knowledge grove',
      description: unlocked ? (fa ? '\u062f\u0631\u062e\u062a\u200c\u0647\u0627\u06cc \u062a\u0648 \u0646\u0634\u0627\u0646\u0647\u200c\u06cc \u0633\u0627\u0639\u062a\u200c\u0647\u0627\u06cc \u062a\u0645\u0631\u06a9\u0632 \u0648 \u062a\u0644\u0627\u0634\u200c\u0647\u0627\u06cc \u062a\u0648\u0646\u062f.' : 'These trees represent the time and effort you have invested in learning.') : (fa ? '\u0628\u0627 \u06f2 \u0633\u0627\u0639\u062a \u0645\u0637\u0627\u0644\u0639\u0647\u060c \u062f\u0631\u062e\u062a \u062f\u0627\u0646\u0634 \u062f\u0648\u0645 \u0631\u0627 \u0622\u0632\u0627\u062f \u06a9\u0646.' : 'Reach 2 hours of study to grow the knowledge grove.'),
      action: fa ? '\u0627\u062f\u0627\u0645\u0647 \u0645\u0637\u0627\u0644\u0639\u0647' : 'Keep studying'
    },
    dock: {
      title: fa ? '\u0627\u0633\u06a9\u0644\u0647 \u0622\u0631\u0627\u0645' : 'Quiet dock',
      description: unlocked ? (fa ? '\u0627\u0633\u06a9\u0644\u0647\u200c\u0627\u062a \u0622\u0645\u0627\u062f\u0647 \u06a9\u0634\u0641 \u0628\u062e\u0634\u200c\u0647\u0627\u06cc \u062c\u062f\u06cc\u062f \u062f\u0646\u06cc\u0627\u0633\u062a.' : 'Your dock is ready. More places will arrive as your island grows.') : (fa ? '\u0628\u0627 \u06f8 \u0633\u0627\u0639\u062a \u0645\u0637\u0627\u0644\u0639\u0647\u060c \u0627\u0633\u06a9\u0644\u0647 \u0631\u0627 \u0628\u0627\u0632 \u06a9\u0646.' : 'Reach 8 hours of study to unlock the dock.'),
      action: fa ? '\u0628\u0631\u0648 \u0628\u0647 \u062a\u0627\u06cc\u0645\u0631' : 'Open focus timer'
    },
    mailbox: {
      title: fa ? '\u0635\u0646\u062f\u0648\u0642 \u067e\u0633\u062a' : 'Mailbox',
      description: fa ? 'یادداشت امروز: قدم‌های کوچک مهم‌اند. یک جلسه کوتاه مطالعه هم ارزشمند است.' : 'Today’s note: Small steps count. Even one short focus session matters.',
      action: fa ? '\u0628\u0633\u062a\u0646' : 'Close'
    }
  };
  return content[place];
}

export default function WorldPage() {
  const { userId } = useCurrentUser();
  return <WorldForUser key={userId} userId={userId}/>;
}

function WorldForUser({ userId }: { userId: string }) {
  const navigate = useNavigate();
  const uiLanguage = useUiLanguage();
  const settings = useLiveQuery(() => db.settings.get(userId), [userId]);
  const fa = (settings?.language ?? uiLanguage) === 'fa';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [profile, setProfile] = useState<WorldProfile>(() => loadWorldProfile(userId));
  const previousPositionRef = useRef(profile.position);
  const [path, setPath] = useState<WorldProfile['position'][] >([]);
  const [clock, setClock] = useState(() => Date.now());
  const [interaction, setInteraction] = useState(0);
  const directionRef = useRef<1 | -1>(1);
  const reduceMotionSetting = !!settings?.reduceMotion;
  useEffect(() => {
    const tick = () => setClock(Date.now());
    const id = window.setInterval(tick, 15000);
    document.addEventListener('visibilitychange', tick);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); };
  }, []);
  const [selectedPlace, setSelectedPlace] = useState<WorldPlace>('home');
  const [customizing, setCustomizing] = useState(false);

  const sessionsQuery = useLiveQuery(() => db.sessions.where('userId').equals(userId).toArray(), [userId]);
  const sessionsReady = sessionsQuery !== undefined;
  const sessions = useMemo(() => validWorldSessions(sessionsQuery ?? [], userId, clock), [sessionsQuery, userId, clock]);
  const totalSeconds = useMemo(() => sessions.reduce((sum, session) => sum + Math.max(0, session.studySeconds), 0), [sessions]);
  const progress = useMemo(() => calculateWorldProgress(totalSeconds), [totalSeconds]);
  const playerCol = profile.position.col;
  const playerRow = profile.position.row;
  const gardenUnlocked = progress.unlocks.garden;
  const groveUnlocked = progress.unlocks.grove;
  const lanternUnlocked = progress.unlocks.lantern;
  const dockUnlocked = progress.unlocks.dock;
  const todayStart = startOfLocalDay(new Date(clock)).getTime();
  const todaySessions = sessions.filter(session => new Date(session.endTime).getTime() >= todayStart);
  const todaySeconds = useMemo(() => dailySeries(sessions, 1)[0]?.seconds ?? 0, [sessions]);
  const missionProgress = Math.min(100, Math.floor((todaySeconds / 1500) * 100));
  const missionDone = todaySeconds >= 1500;
  const sessionDone = todaySessions.length > 0;
  const completedMissions = Number(missionDone) + Number(sessionDone);

  useEffect(() => { saveWorldProfile(userId, profile); }, [userId, profile]);

  // Each destination is reached by adjacent, valid steps rather than teleporting.
  useEffect(() => {
    if (!path.length) return;
    const id = window.setTimeout(() => {
      const next = path[0];
      setProfile(current => Math.abs(current.position.col - next.col) + Math.abs(current.position.row - next.row) === 1 && canOccupy(next.col, next.row) ? ({ ...current, position: next }) : current);
      setPath(current => current.slice(1));
    }, 230);
    return () => window.clearTimeout(id);
  }, [path]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !sessionsReady) return;
    const from = previousPositionRef.current;
    const to = { col: playerCol, row: playerRow };
    const started = performance.now();
    const reduceMotion = reduceMotionSetting || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const moving = from.col !== to.col || from.row !== to.row;
    if (moving) directionRef.current = (to.col - from.col) - (to.row - from.row) < 0 ? -1 : 1;
    let frame = 0;
    let lastDraw = 0;
    let animationId = 0;
    const scene = { position: to, avatarTone: profile.avatarTone, facing: directionRef.current, level: progress.level, unlocks: { garden: gardenUnlocked, grove: groveUnlocked, lantern: lanternUnlocked, dock: dockUnlocked } };
    const render = (now: number) => {
      const amount = reduceMotion || document.hidden ? 1 : Math.min(1, (now - started) / (moving ? 220 : 360));
      const eased = 1 - Math.pow(1 - amount, 3);
      const position = {
        col: from.col + (to.col - from.col) * eased,
        row: from.row + (to.row - from.row) * eased
      };
      if (now - lastDraw > 24 || amount === 1) {
        frame += 1;
        drawWorld(canvas, { ...scene, position, walking: moving && amount < 1, celebrating: !moving && interaction > 0 && amount < 1 && !reduceMotion }, reduceMotion ? 0 : frame);
        previousPositionRef.current = position;
        lastDraw = now;
      }
      if (amount < 1) animationId = requestAnimationFrame(render);
      else previousPositionRef.current = to;
    };
    animationId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animationId);
  }, [playerCol, playerRow, profile.avatarTone, gardenUnlocked, groveUnlocked, lanternUnlocked, dockUnlocked, progress.level, interaction, reduceMotionSetting, sessionsReady]);

  const move = (deltaCol: number, deltaRow: number) => {
    setPath([]);
    setProfile(current => {
      const next = { col: current.position.col + deltaCol, row: current.position.row + deltaRow };
      if (!canOccupy(next.col, next.row)) return current;
      return { ...current, position: next };
    });
  };

  const handleCanvasClick = (event: MouseEvent<HTMLCanvasElement>) => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const y = ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    const place = hitTestPlace(x, y);
    if (place) {
      setSelectedPlace(place);
      setPath([]);
      setInteraction(value => value + 1);
      return;
    }
    const tile = screenToTile(x, y);
    if (tile) {
      setPath(findWorldPath(profile.position, tile));
    }
  };

  const handleCanvasKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const key = event.key.toLowerCase();
    const directions: Record<string, [number, number]> = {
      arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0]
    };
    const direction = directions[key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    move(direction[0], direction[1]);
  };

  const copy = placeCopy(selectedPlace, fa, selectedPlace === 'garden' ? progress.unlocks.garden : selectedPlace === 'grove' ? progress.unlocks.grove : selectedPlace === 'dock' ? progress.unlocks.dock : true);
  const number = (value: number) => formatAppNumber(value, settings);
  const missionOne = localText(settings, 'Focus for 25 minutes', '\u06f2\u06f5 \u062f\u0642\u06cc\u0642\u0647 \u062a\u0645\u0631\u06a9\u0632');
  const missionTwo = localText(settings, 'Complete one study session', '\u062a\u06a9\u0645\u06cc\u0644 \u06cc\u06a9 \u062c\u0644\u0633\u0647 \u0645\u0637\u0627\u0644\u0639\u0647');

  if (!sessionsReady) return <div className="page world-page" role="status">{localText(settings, 'Loading study history…', 'در حال خواندن سابقه مطالعه…')}</div>;

  return <div className="page world-page">
    <header className="world-page-header">
      <div>
        <div className="eyebrow world-eyebrow"><Sparkles size={13}/>{localText(settings, 'YOUR PERSONAL WORLD', '\u062f\u0646\u06cc\u0627\u06cc \u0634\u062e\u0635\u06cc \u062a\u0648')}</div>
        <h1>{localText(settings, 'A little world, built by you.', '\u062f\u0646\u06cc\u0627\u06cc\u06cc \u06a9\u0648\u0686\u06a9\u060c \u0633\u0627\u062e\u062a\u0647\u200c\u06cc \u062f\u0633\u062a\u200c\u0647\u0627\u06cc \u062e\u0648\u062f\u062a.')}</h1>
        <p>{localText(settings, 'Every focused minute helps your island grow. Take a look around.', '\u0647\u0631 \u062f\u0642\u06cc\u0642\u0647 \u062a\u0645\u0631\u06a9\u0632\u060c \u062c\u0632\u06cc\u0631\u0647\u200c\u0627\u062a \u0631\u0627 \u0628\u0632\u0631\u06af\u200c\u062a\u0631 \u0645\u06cc\u200c\u06a9\u0646\u062f. \u06cc\u06a9 \u0646\u06af\u0627\u0647 \u0628\u0647 \u0627\u0637\u0631\u0627\u0641\u062a \u0628\u06cc\u0646\u062f\u0627\u0632.')}</p>
      </div>
      <button className="button primary world-focus-button" type="button" onClick={() => navigate('/timer')}><Clock3 size={17}/>{localText(settings, 'Start a focus session', '\u0634\u0631\u0648\u0639 \u062c\u0644\u0633\u0647 \u062a\u0645\u0631\u06a9\u0632')}</button>
    </header>

    <div className="world-main-grid">
      <section className="world-scene-card" aria-label={localText(settings, 'Your island', '\u062c\u0632\u06cc\u0631\u0647 \u062a\u0648')}>
        <div className="world-scene-toolbar">
          <div className="world-scene-title"><span className="world-online-dot"/><span>{localText(settings, 'Your island', '\u062c\u0632\u06cc\u0631\u0647 \u062a\u0648')}</span><span className="world-coordinate-tag">{localText(settings, 'ISLAND', '\u062c\u0632\u06cc\u0631\u0647')} 01</span></div>
          <div className="world-weather"><span aria-hidden="true">{"☀"}</span>{localText(settings, 'Quiet island', 'جزیره آرام')}</div>
        </div>
        <div className="world-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="world-canvas"
            width={WORLD_WIDTH}
            height={WORLD_HEIGHT}
            role="img"
            aria-label={localText(settings, 'Pixel art island. Click a place to inspect it or click the ground to move your character.', '\u062c\u0632\u06cc\u0631\u0647 \u067e\u06cc\u06a9\u0633\u0644\u06cc. \u0628\u0631\u0627\u06cc \u0628\u0631\u0631\u0633\u06cc \u0631\u0648\u06cc \u0645\u06a9\u0627\u0646\u200c\u0647\u0627 \u0628\u0632\u0646 \u06cc\u0627 \u0628\u0631\u0627\u06cc \u062d\u0631\u06a9\u062a \u0631\u0648\u06cc \u0632\u0645\u06cc\u0646 \u06a9\u0644\u06cc\u06a9 \u06a9\u0646.')}
            tabIndex={0}
            onClick={handleCanvasClick}
            onKeyDown={handleCanvasKeyDown}
          />
          <div className="world-canvas-hint"><Compass size={13}/>{localText(settings, 'Click the island to explore', '\u0628\u0631\u0627\u06cc \u06af\u0634\u062a\u200c\u0648\u06af\u0630\u0627\u0631 \u0631\u0648\u06cc \u062c\u0632\u06cc\u0631\u0647 \u06a9\u0644\u06cc\u06a9 \u06a9\u0646')}</div>
        </div>
        <div className="world-scene-footer">
          <div className="world-dpad" aria-label={localText(settings, 'Character movement', '\u062d\u0631\u06a9\u062a \u06a9\u0627\u0631\u0627\u06a9\u062a\u0631')}>
            <span/>
            <button type="button" aria-label={localText(settings, 'Move up', '\u0628\u0627\u0644\u0627')} onClick={() => move(0, -1)}><ArrowUp size={16}/></button>
            <span/>
            <button type="button" aria-label={localText(settings, 'Move left', '\u0686\u067e')} onClick={() => move(-1, 0)}><ArrowLeft size={16}/></button>
            <button type="button" aria-label={localText(settings, 'Move down', '\u067e\u0627\u06cc\u06cc\u0646')} onClick={() => move(0, 1)}><ArrowDown size={16}/></button>
            <button type="button" aria-label={localText(settings, 'Move right', '\u0631\u0627\u0633\u062a')} onClick={() => move(1, 0)}><ArrowRight size={16}/></button>
          </div>
          <div className="world-control-copy"><strong>{localText(settings, 'Move your character', '\u06a9\u0627\u0631\u0627\u06a9\u062a\u0631\u062a \u0631\u0627 \u062d\u0631\u06a9\u062a \u0628\u062f\u0647')}</strong><span>{localText(settings, 'Use the arrow keys or the direction pad.', '\u0627\u0632 \u06a9\u0644\u06cc\u062f\u0647\u0627\u06cc \u062c\u0647\u062a \u06cc\u0627 \u062f\u06a9\u0645\u0647\u200c\u0647\u0627\u06cc \u062d\u0631\u06a9\u062a \u0627\u0633\u062a\u0641\u0627\u062f\u0647 \u06a9\u0646.')}</span></div>
          <div className="world-pixel-badge"><Gamepad2 size={15}/><span>{localText(settings, '2D PIXEL WORLD', 'دنیای پیکسلی دوبعدی')}</span></div>
        </div>
      </section>

      <aside className="world-side-column">
        <section className="world-level-card">
          <div className="world-level-top">
            <div className={`world-avatar-chip tone-${profile.avatarTone}`} aria-hidden="true"><span/><i/><b/></div>
            <div className="world-level-copy"><small>{localText(settings, 'ISLAND LEVEL', '\u0633\u0637\u062d \u062c\u0632\u06cc\u0631\u0647')}</small><strong>{localText(settings, 'Level', '\u0633\u0637\u062d')} {number(progress.level)}</strong></div>
            <div className="world-level-icon"><Trophy size={17}/></div>
          </div>
          <div className="world-xp-row"><span>XP</span><strong>{number(progress.levelXp)} / {number(progress.nextLevelXp)}</strong></div>
          <div className="world-xp-track" role="progressbar" aria-label="XP" aria-valuenow={progress.levelXp} aria-valuemax={progress.nextLevelXp} aria-valuemin={0}><span style={{ width: `${progress.levelProgress}%` }}/></div>
          <div className="world-level-foot"><span>{number(progress.levelProgress)}% {localText(settings, 'to next level', '\u062a\u0627 \u0633\u0637\u062d \u0628\u0639\u062f\u06cc')}</span><span>{formatDuration(totalSeconds)} {localText(settings, 'studied', '\u0645\u0637\u0627\u0644\u0639\u0647')}</span></div>
        </section>

        <section className="world-missions-card">
          <div className="world-card-heading"><div><small>{localText(settings, 'SMALL STEPS', '\u0642\u062f\u0645\u200c\u0647\u0627\u06cc \u06a9\u0648\u0686\u06a9')}</small><h2>{localText(settings, 'Today\'s quests', '\u0645\u0623\u0645\u0648\u0631\u06cc\u062a\u200c\u0647\u0627\u06cc \u0627\u0645\u0631\u0648\u0632')}</h2></div><span className="world-quest-count">{completedMissions}/2</span></div>
          <div className="world-mission-row">
            <div className={`world-mission-check ${missionDone ? 'done' : ''}`}>{missionDone ? <Check size={13}/> : <Clock3 size={13}/>}</div>
            <div className="world-mission-body"><strong>{missionOne}</strong><div className="world-mission-track"><span style={{ width: `${missionProgress}%` }}/></div><small>{formatDuration(todaySeconds)} / 25:00</small></div>
          </div>
          <div className="world-mission-row">
            <div className={`world-mission-check ${sessionDone ? 'done' : ''}`}>{sessionDone ? <Check size={13}/> : <BookOpen size={13}/>}</div>
            <div className="world-mission-body"><strong>{missionTwo}</strong><div className="world-mission-track"><span style={{ width: sessionDone ? '100%' : '0%' }}/></div><small>{sessionDone ? localText(settings, 'Completed', '\u0627\u0646\u062c\u0627\u0645 \u0634\u062f') : localText(settings, 'Not started yet', '\u0647\u0646\u0648\u0632 \u0634\u0631\u0648\u0639 \u0646\u0634\u062f\u0647')}</small></div>
          </div>
          <button className="world-quest-action" type="button" onClick={() => navigate('/timer')}>{localText(settings, 'Continue your progress', '\u0627\u062f\u0627\u0645\u0647 \u067e\u06cc\u0634\u0631\u0641\u062a')}<span>{fa ? "←" : "→"}</span></button>
        </section>

        <section className="world-place-card">
          <div className="world-card-heading"><div><small>{localText(settings, 'YOU ARE EXPLORING', '\u062f\u0631 \u062d\u0627\u0644 \u06a9\u0634\u0641')}</small><h2>{copy.title}</h2></div><span className="world-place-icon"><House size={17}/></span></div>
          <div className="world-place-list" aria-label={localText(settings, 'Places', 'مکان‌ها')}>
            {(['home','garden','grove','dock','mailbox'] as WorldPlace[]).map(place => <button key={place} type="button" aria-pressed={selectedPlace === place} onClick={() => { setSelectedPlace(place); setPath([]); setInteraction(value => value + 1); }}>{placeCopy(place, fa, true).title}</button>)}
          </div>
          <p aria-live="polite">{copy.description}</p>
          <button className="button world-place-action" type="button" onClick={() => selectedPlace === 'mailbox' ? setSelectedPlace('home') : navigate('/timer')}>{copy.action}</button>
        </section>
      </aside>

    <div className="world-bottom-grid">
      <section className="world-growth-card">
        <div className="world-card-heading"><div><small>{localText(settings, 'YOUR ISLAND JOURNEY', '\u0645\u0633\u06cc\u0631 \u062c\u0632\u06cc\u0631\u0647\u200c\u0627\u062a')}</small><h2>{localText(settings, 'Grow at your own pace', '\u0628\u0627 \u0633\u0631\u0639\u062a \u062e\u0648\u062f\u062a \u0631\u0634\u062f \u06a9\u0646')}</h2></div><Sprout size={20}/></div>
        <div className="world-growth-steps">
          <div className="world-growth-step complete"><span className="world-growth-art starter"><House size={20}/></span><strong>{localText(settings, 'A place to begin', '\u0646\u0642\u0637\u0647 \u0634\u0631\u0648\u0639')}</strong><small>{localText(settings, 'Ready', '\u0622\u0645\u0627\u062f\u0647')}</small></div>
          <div className={`world-growth-step ${progress.unlocks.garden ? 'complete' : ''}`}><span className="world-growth-art garden"><Sprout size={21}/>{!progress.unlocks.garden && <LockKeyhole size={11}/>}</span><strong>{localText(settings, 'First garden', '\u0628\u0627\u063a\u0686\u0647 \u0627\u0648\u0644')}</strong><small>{progress.unlocks.garden ? localText(settings, 'Unlocked', '\u0622\u0632\u0627\u062f \u0634\u062f') : localText(settings, '30 min', '\u06f3\u06f0 \u062f\u0642\u06cc\u0642\u0647')}</small></div>
          <div className={`world-growth-step ${progress.unlocks.grove ? 'complete' : ''}`}><span className="world-growth-art grove"><TreePine size={21}/>{!progress.unlocks.grove && <LockKeyhole size={11}/>}</span><strong>{localText(settings, 'Knowledge grove', '\u0628\u0648\u0633\u062a\u0627\u0646 \u062f\u0627\u0646\u0634')}</strong><small>{progress.unlocks.grove ? localText(settings, 'Unlocked', '\u0622\u0632\u0627\u062f \u0634\u062f') : localText(settings, '2 hours', '\u06f2 \u0633\u0627\u0639\u062a')}</small></div>
          <div className={`world-growth-step ${progress.unlocks.dock ? 'complete' : ''}`}><span className="world-growth-art dock"><Waves size={21}/>{!progress.unlocks.dock && <LockKeyhole size={11}/>}</span><strong>{localText(settings, 'Quiet dock', '\u0627\u0633\u06a9\u0644\u0647 \u0622\u0631\u0627\u0645')}</strong><small>{progress.unlocks.dock ? localText(settings, 'Unlocked', '\u0622\u0632\u0627\u062f \u0634\u062f') : localText(settings, '8 hours', '\u06f8 \u0633\u0627\u0639\u062a')}</small></div>
        </div>
      </section>

      <section className="world-customize-card">
        <div className="world-card-heading"><div><small>{localText(settings, 'MAKE IT YOURS', '\u0645\u0627\u0644 \u062e\u0648\u062f\u062a\u0634 \u06a9\u0646')}</small><h2>{localText(settings, 'Your character', '\u06a9\u0627\u0631\u0627\u06a9\u062a\u0631 \u062a\u0648')}</h2></div><button className="world-customize-toggle" type="button" aria-expanded={customizing} onClick={() => setCustomizing(value => !value)}><Palette size={17}/>{localText(settings, 'Customize', '\u0634\u062e\u0635\u06cc\u200c\u0633\u0627\u0632\u06cc')}</button></div>
        <div className="world-character-preview"><div className={`world-avatar-large tone-${profile.avatarTone}`}><span/><i/><b/></div><div><strong>{localText(settings, 'Island explorer', '\u06a9\u0627\u0634\u0641 \u062c\u0632\u06cc\u0631\u0647')}</strong><small>{localText(settings, 'A little more you, every day.', '\u0647\u0631 \u0631\u0648\u0632 \u06a9\u0645\u06cc \u0628\u06cc\u0634\u062a\u0631 \u0634\u0628\u06cc\u0647 \u062e\u0648\u062f\u062a.')}</small></div></div>
        {customizing && <div className="world-tone-picker" role="group" aria-label={localText(settings, 'Choose outfit color', '\u0631\u0646\u06af \u0644\u0628\u0627\u0633 \u0631\u0627 \u0627\u0646\u062a\u062e\u0627\u0628 \u06a9\u0646')}>
          {toneOptions.map(option => <button key={option.id} type="button" className={`world-tone-option ${profile.avatarTone === option.id ? 'active' : ''}`} onClick={() => setProfile(current => ({ ...current, avatarTone: option.id }))} aria-pressed={profile.avatarTone === option.id}><span style={{ background: option.color }}/>{fa ? ({mint:'نعنایی',ocean:'آبی',coral:'مرجانی'}[option.id]) : option.label}{profile.avatarTone === option.id && <Check size={13}/>}</button>)}
        </div>}
        {!customizing && <p className="world-customize-note">{localText(settings, 'Choose one of three outfits. Your selection is saved on this device.', 'یکی از سه رنگ لباس را انتخاب کن. انتخابت روی همین دستگاه ذخیره می‌شود.')}</p>}
      </section>
    </div>

    </div>

    <section className="world-growth-card world-achievement-card">
      <div className="world-card-heading"><div><small>{localText(settings, 'MILESTONES', 'نقاط عطف')}</small><h2>{localText(settings, 'Your achievements', 'دستاوردهای تو')}</h2></div><Trophy size={20}/></div>
      <div className="world-achievement-list">{WORLD_ACHIEVEMENTS.map(item => <div key={item.id} className="world-achievement" data-earned={progress.totalMinutes >= item.minutes}>
        {progress.totalMinutes >= item.minutes ? <Trophy size={19}/> : <LockKeyhole size={19}/>}
        <div><strong>{fa ? item.fa : item.en}</strong><small>{number(item.minutes)} {localText(settings, 'min', 'دقیقه')} · {progress.totalMinutes >= item.minutes ? localText(settings, 'Earned', 'به‌دست‌آمده') : localText(settings, 'In progress', 'در مسیر')}</small></div>
      </div>)}</div>
    </section>
    <div className="world-footnote"><Sparkles size={13}/>{localText(settings, 'Your island grows from real study sessions. Rest days never take progress away.', '\u062c\u0632\u06cc\u0631\u0647\u200c\u0627\u062a \u0628\u0627 \u062c\u0644\u0633\u0647\u200c\u0647\u0627\u06cc \u0648\u0627\u0642\u0639\u06cc \u0645\u0637\u0627\u0644\u0639\u0647 \u0631\u0634\u062f \u0645\u06cc\u200c\u06a9\u0646\u062f. \u0631\u0648\u0632\u0647\u0627\u06cc \u0627\u0633\u062a\u0631\u0627\u062d\u062a \u0647\u06cc\u0686 \u067e\u06cc\u0634\u0631\u0641\u062a\u06cc \u0631\u0627 \u0627\u0632 \u062a\u0648 \u0646\u0645\u06cc\u200c\u06af\u06cc\u0631\u0646\u062f.')}</div>
  </div>;
}
