import { describe, expect, it } from 'vitest';
import { calculateWorldProgress, isWalkableTile } from './world-model';

describe('pixel world progression', () => {
  it('starts at level one with only the starter island features', () => {
    const progress = calculateWorldProgress(0);
    expect(progress.level).toBe(1);
    expect(progress.levelProgress).toBe(0);
    expect(progress.unlocks).toEqual({ garden: false, grove: false, lantern: false, dock: false });
  });

  it('unlocks the garden after thirty minutes of real study time', () => {
    const progress = calculateWorldProgress(30 * 60);
    expect(progress.totalMinutes).toBe(30);
    expect(progress.unlocks.garden).toBe(true);
    expect(progress.unlocks.grove).toBe(false);
  });

  it('levels up after two hours and unlocks the knowledge grove', () => {
    const progress = calculateWorldProgress(120 * 60);
    expect(progress.level).toBe(2);
    expect(progress.levelXp).toBe(0);
    expect(progress.unlocks.grove).toBe(true);
  });

  it('clamps negative or invalid study totals to zero', () => {
    expect(calculateWorldProgress(-10).totalMinutes).toBe(0);
    expect(calculateWorldProgress(Number.NaN).xp).toBe(0);
  });

  it('keeps movement inside the island walkable area', () => {
    expect(isWalkableTile(9, 9)).toBe(true);
    expect(isWalkableTile(0, 0)).toBe(false);
    expect(isWalkableTile(18, 9)).toBe(false);
  });
});

import { canOccupy, findWorldPath, validWorldSessions, loadWorldProfile, saveWorldProfile } from './world-model';
import type { StudySession } from '../../types';

const session: StudySession = {
  id:'s1', userId:'u1', startTime:'2026-10-01T10:00:00Z', endTime:'2026-10-01T11:00:00Z',
  studySeconds:1800, breakSeconds:0, pauseSeconds:0, timerType:'manual', deviceId:'device',
  createdAt:'2026-10-01T11:00:00Z', updatedAt:'2026-10-01T11:00:00Z', syncStatus:'pending'
};
const now = Date.parse('2026-10-02T00:00:00Z');

describe('world integrity and navigation', () => {
  it('counts valid completed study records once and only for the current user', () => {
    expect(validWorldSessions([session, session, {...session,id:'s2',userId:'u2'}], 'u1', now)).toEqual([session]);
  });
  it('rejects deleted, reversed, future and excessive sessions', () => {
    expect(validWorldSessions([
      {...session,deletedAt:session.updatedAt},
      {...session,id:'s2',endTime:session.startTime},
      {...session,id:'s3',studySeconds:3601},
      {...session,id:'s4',endTime:'2026-10-03T00:00:00Z'},
      {...session,id:'s5',studySeconds:NaN}
    ], 'u1', now)).toEqual([]);
  });
  it('does not resurrect a session from a stale duplicate', () => {
    const deleted = {...session,deletedAt:session.updatedAt,updatedAt:'2026-10-01T12:00:00Z'};
    expect(validWorldSessions([deleted,session], 'u1', now)).toEqual([]);
    expect(validWorldSessions([session,deleted], 'u1', now)).toEqual([]);
  });
  it('routes around the garden rather than walking through objects', () => {
    const from = {col:9,row:8}, to = {col:12,row:8};
    const path = findWorldPath(from,to);
    expect(path.at(-1)).toEqual(to);
    expect(path.length).toBeGreaterThan(3);
    let last = from;
    for (const tile of path) {
      expect(canOccupy(tile.col,tile.row)).toBe(true);
      expect(Math.abs(tile.col-last.col)+Math.abs(tile.row-last.row)).toBe(1);
      last = tile;
    }
  });
  it('blocks invalid and occupied positions', () => {
    expect(canOccupy(8,4)).toBe(false);
    expect(canOccupy(NaN,4)).toBe(false);
    expect(canOccupy(9.5,9)).toBe(false);
    expect(findWorldPath({col:9,row:9},{col:10,row:8})).toEqual([]);
    expect(findWorldPath({col:9,row:9},{col:0,row:0})).toEqual([]);
  });
  it('does not display full level progress prematurely', () => {
    expect(calculateWorldProgress(119*60).levelProgress).toBe(99);
    expect(calculateWorldProgress(120*60).level).toBe(2);
  });
  it('scopes profile storage and rejects blocked saved coordinates', () => {
    const entries = new Map<string,string>();
    const original = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>entries.get(k)??null,setItem:(k:string,v:string)=>entries.set(k,v)}});
    try {
      saveWorldProfile('alice',{avatarTone:'coral',position:{col:8,row:4}});
      expect(loadWorldProfile('alice')).toEqual({avatarTone:'coral',position:{col:9,row:9}});
      expect(loadWorldProfile('bob')).toEqual({avatarTone:'mint',position:{col:9,row:9}});
    } finally {
      if (original) Object.defineProperty(globalThis,'localStorage',original);
      else Reflect.deleteProperty(globalThis,'localStorage');
    }
  });
});


describe('lifetime milestones', () => {
  it('unlocks lantern and dock only at their exact thresholds', () => {
    expect(calculateWorldProgress(240 * 60 - 1).unlocks.lantern).toBe(false);
    expect(calculateWorldProgress(240 * 60).unlocks.lantern).toBe(true);
    expect(calculateWorldProgress(480 * 60 - 1).unlocks.dock).toBe(false);
    expect(calculateWorldProgress(480 * 60).unlocks.dock).toBe(true);
    expect(calculateWorldProgress(960 * 60).level).toBe(9);
  });
  it('keeps the same lifetime XP after a rest day without new records', () => {
    const before = validWorldSessions([session], 'u1', now);
    const after = validWorldSessions([session], 'u1', now + 7 * 86400000);
    expect(calculateWorldProgress(before.reduce((sum, item) => sum + item.studySeconds, 0))).toEqual(calculateWorldProgress(after.reduce((sum, item) => sum + item.studySeconds, 0)));
  });
});
