import type { StudySession } from '../../types';

export type AvatarTone = 'mint' | 'ocean' | 'coral';
export type WorldPlace = 'home' | 'garden' | 'grove' | 'dock' | 'mailbox';

export interface WorldPosition {
  col: number;
  row: number;
}

export interface WorldProfile {
  avatarTone: AvatarTone;
  position: WorldPosition;
}

export interface WorldUnlocks {
  garden: boolean;
  grove: boolean;
  lantern: boolean;
  dock: boolean;
}

export interface WorldProgress {
  totalMinutes: number;
  xp: number;
  level: number;
  levelXp: number;
  nextLevelXp: number;
  levelProgress: number;
  unlocks: WorldUnlocks;
}

export const DEFAULT_WORLD_PROFILE: WorldProfile = {
  avatarTone: 'mint',
  position: { col: 9, row: 9 }
};

const WORLD_STORAGE_PREFIX = 'studyflow.world.v1.';

export function loadWorldProfile(userId: string): WorldProfile {
  try {
    const raw = localStorage.getItem(`${WORLD_STORAGE_PREFIX}${userId}`);
    if (!raw) return { ...DEFAULT_WORLD_PROFILE, position: { ...DEFAULT_WORLD_PROFILE.position } };
    const value = JSON.parse(raw) as Partial<WorldProfile>;
    const tone: AvatarTone = value.avatarTone === 'ocean' || value.avatarTone === 'coral' ? value.avatarTone : 'mint';
    const col = Number(value.position?.col);
    const row = Number(value.position?.row);
    const position = {
      col: Number.isFinite(col) ? Math.max(1, Math.min(16, Math.round(col))) : DEFAULT_WORLD_PROFILE.position.col,
      row: Number.isFinite(row) ? Math.max(1, Math.min(12, Math.round(row))) : DEFAULT_WORLD_PROFILE.position.row
    };
    if (!canOccupy(position.col, position.row)) {
      position.col = DEFAULT_WORLD_PROFILE.position.col;
      position.row = DEFAULT_WORLD_PROFILE.position.row;
    }
    return { avatarTone: tone, position };
  } catch {
    return { ...DEFAULT_WORLD_PROFILE, position: { ...DEFAULT_WORLD_PROFILE.position } };
  }
}

export function saveWorldProfile(userId: string, profile: WorldProfile) {
  try {
    localStorage.setItem(`${WORLD_STORAGE_PREFIX}${userId}`, JSON.stringify(profile));
  } catch {
    // The world remains usable when browser storage is unavailable or full.
  }
}

export function calculateWorldProgress(totalStudySeconds: number): WorldProgress {
  const safeSeconds = Number.isFinite(totalStudySeconds) ? Math.max(0, totalStudySeconds) : 0;
  const totalMinutes = Math.floor(safeSeconds / 60);
  const xp = totalMinutes;
  const nextLevelXp = 120;
  const level = Math.floor(xp / nextLevelXp) + 1;
  const levelXp = xp % nextLevelXp;
  return {
    totalMinutes,
    xp,
    level,
    levelXp,
    nextLevelXp,
    levelProgress: Math.floor((levelXp / nextLevelXp) * 100),
    unlocks: {
      garden: totalMinutes >= 30,
      grove: totalMinutes >= 120,
      lantern: totalMinutes >= 240,
      dock: totalMinutes >= 480
    }
  };
}

export function isWalkableTile(col: number, row: number): boolean {
  if (!Number.isInteger(col) || !Number.isInteger(row)) return false;
  if (col < 0 || row < 0 || col >= 18 || row >= 14) return false;
  const dx = (col - 8.5) / 8.8;
  const dy = (row - 6.5) / 6.8;
  return (dx * dx) + (dy * dy) < 0.88;
}

// Pure, read-only view of completed sessions. Never creates study or money rewards.
export function validWorldSessions(sessions: StudySession[], userId: string, now = Date.now()): StudySession[] {
  const latest = new Map<string, StudySession>();
  for (const session of sessions) {
    if (session.userId !== userId || !session.id) continue;
    const old = latest.get(session.id);
    const revision = Date.parse(session.updatedAt);
    if (!Number.isFinite(revision)) continue;
    const oldRevision = old ? Date.parse(old.updatedAt) : -Infinity;
    if (!old || revision > oldRevision || (revision === oldRevision && !!session.deletedAt)) latest.set(session.id, session);
  }
  return [...latest.values()].filter(session => {
    const start = Date.parse(session.startTime), end = Date.parse(session.endTime);
    return !session.deletedAt && Number.isFinite(start) && Number.isFinite(end) && end > start && end <= now
      && Number.isFinite(session.studySeconds) && session.studySeconds > 0 && session.studySeconds <= Math.ceil((end - start) / 1000);
  });
}

export const WORLD_ACHIEVEMENTS = [
  { id: 'seed', minutes: 30, en: 'First seeds', fa: 'اولین بذرها' },
  { id: 'grove', minutes: 120, en: 'Knowledge grove', fa: 'بوستان دانش' },
  { id: 'lantern', minutes: 240, en: 'Light keeper', fa: 'نگهبان فانوس' },
  { id: 'dock', minutes: 480, en: 'Island explorer', fa: 'کاشف جزیره' },
  { id: 'home', minutes: 960, en: 'Cottage keeper', fa: 'صاحب کلبه' },
] as const;

// Object footprints are blocked even when a landmark is still locked.
const blocked = new Set(['4,4','7,4','8,4','9,4','7,5','9,5','10,8','11,8','13,5','11,10','15,8','3,7','6,2','12,3','5,10']);
export function canOccupy(col: number, row: number): boolean {
  return isWalkableTile(col, row) && !blocked.has(`${col},${row}`);
}

export function findWorldPath(start: WorldPosition, target: WorldPosition): WorldPosition[] {
  if (!canOccupy(start.col, start.row) || !canOccupy(target.col, target.row)) return [];
  const key = (p: WorldPosition) => `${p.col},${p.row}`;
  const queue = [start];
  const parents = new Map<string, WorldPosition | null>([[key(start), null]]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (key(current) === key(target)) {
      const path: WorldPosition[] = [];
      let cursor: WorldPosition | null = current;
      while (cursor && key(cursor) !== key(start)) {
        path.unshift(cursor); cursor = parents.get(key(cursor)) ?? null;
      }
      return path;
    }
    for (const [dc, dr] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const next = { col: current.col + dc, row: current.row + dr };
      if (!canOccupy(next.col, next.row) || parents.has(key(next))) continue;
      parents.set(key(next), current); queue.push(next);
    }
  }
  return [];
}
