import { describe, expect, it } from 'vitest';
import type { StudySession } from '../types';
import { jalaliLeaderboardBoundsAt } from './leaderboardPeriod';
import { monthlyHistory, rewardMonthBoundsAt, sessionsInPeriod, validStudySessions } from './monthlyStudy';
import { calculateMonthlyReward } from './reward';

const boundary = Date.parse('2026-11-21T20:30:00Z');
function session(id: string, end: number, hours: number, extra: Partial<StudySession> = {}): StudySession {
  return { id, userId: 'a', startTime: new Date(end - hours*3600000).toISOString(), endTime: new Date(end).toISOString(),
    studySeconds: hours*3600, breakSeconds: 0, pauseSeconds: 0, timerType: 'manual', deviceId: 'test',
    createdAt: new Date(end).toISOString(), updatedAt: new Date(end).toISOString(), syncStatus: 'synced', ...extra };
}
const old = session('old', boundary - 1, 24);
const fresh = session('new', boundary, 2);
const sum = (rows: StudySession[]) => rows.reduce((total,row)=>total+row.studySeconds,0);

describe('Monthly reset and historical archive', () => {
  it('resets from 24 hours to zero at Tehran midnight without deleting the old month', () => {
    expect(sum(sessionsInPeriod([old], 'a', jalaliLeaderboardBoundsAt(boundary-1)))).toBe(86400);
    expect(sum(sessionsInPeriod([old], 'a', jalaliLeaderboardBoundsAt(boundary)))).toBe(0);
    const history=monthlyHistory([old],'a',boundary);
    expect(history[0]).toMatchObject({key:'1405-09',seconds:0,current:true});
    expect(history[1]).toMatchObject({key:'1405-08',seconds:86400,current:false});
  });
  it('new sessions and late sync stay in the correct months', () => {
    const rows=[old,fresh,session('late-sync', boundary-86400000,3)];
    expect(sum(sessionsInPeriod(rows,'a',jalaliLeaderboardBoundsAt(boundary)))).toBe(7200);
    expect(monthlyHistory(rows,'a',boundary)[1].seconds).toBe(27*3600);
  });
  it('deduplicates replayed rows and ignores other users, deleted and invalid records', () => {
    const rows=[old,old,fresh,session('foreign',boundary,100,{userId:'b'}),session('deleted',boundary,100,{deletedAt:'yes'}),session('invalid',boundary,1,{studySeconds:NaN}),session('bad-date',boundary,1,{endTime:'invalid'}),session('negative',boundary,1,{studySeconds:-1})];
    expect(sum(validStudySessions(rows,'a'))).toBe(26*3600);
    expect(sum(sessionsInPeriod(rows,'a',jalaliLeaderboardBoundsAt(boundary)))).toBe(7200);
  });
  it('does not resurrect a session from an older duplicate after deletion', () => {
    expect(validStudySessions([old,{...old,deletedAt:'2026-11-22',updatedAt:'2026-11-22'}],'a')).toEqual([]);
  });
  it('the same boundary resets Jalali reward eligibility, keeping the 28-hour rule', () => {
    const oldReward=calculateMonthlyReward(sum(sessionsInPeriod([old,session('extra',boundary-1,4)],'a',rewardMonthBoundsAt(boundary-1,'jalali'))));
    const nextReward=calculateMonthlyReward(sum(sessionsInPeriod([old,fresh],'a',rewardMonthBoundsAt(boundary,'jalali'))));
    expect(oldReward.earnedToman).toBe(5000000);
    expect(nextReward.earnedToman).toBe(0);
    expect(nextReward.monthlyHours).toBe(2);
  });
  it('keeps explicitly selected local Gregorian reward months', () => {
    const date=new Date(2026,11,1,0,0,0);
    const period=rewardMonthBoundsAt(date,'gregorian');
    expect(period.monthKey).toBe('2026-12');
    expect(rewardMonthBoundsAt(date.getTime()-1,'gregorian').end).toBe(period.start);
  });
  it('retains the previous year at Nowruz, including empty new month', () => {
    const now=Date.parse('2026-03-20T20:30:00Z');
    const rows=monthlyHistory([session('esfand',now-1,24)],'a',now);
    expect(rows[0]).toMatchObject({key:'1405-01',seconds:0});
    expect(rows[1]).toMatchObject({key:'1404-12',seconds:86400});
  });
  it('does not change lifetime records or count the exact boundary twice', () => {
    const rows=[old,fresh];const before=JSON.stringify(rows);
    expect(sum(sessionsInPeriod(rows,'a',jalaliLeaderboardBoundsAt(boundary-1)))+sum(sessionsInPeriod(rows,'a',jalaliLeaderboardBoundsAt(boundary)))).toBe(26*3600);
    expect(JSON.stringify(rows)).toBe(before);
  });
});
