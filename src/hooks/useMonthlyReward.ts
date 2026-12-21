import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTimePulse } from './useTimePulse';
import { db } from '../lib/db';
import { markAccountPreferencesDirty } from '../lib/accountPreferences';
import { getUiLanguage } from '../lib/uiLanguage';
import { calculateMonthlyReward, HOURS_PER_REWARD, REWARD_TOMAN } from '../utils/reward';
import { rewardMonthBoundsAt, validStudySessions } from '../utils/monthlyStudy';

type RewardLedger = Record<string, number>;

function ledgerKey(userId: string) { return `studyflow.rewardLedger.${userId}`; }

function readLedger(userId: string): RewardLedger {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(ledgerKey(userId)) || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    return value as RewardLedger;
  }
  catch { return {}; }
}

function monthLabel(date: Date, calendarType: 'gregorian' | 'jalali') {
  const fa=getUiLanguage()==='fa';
  const label = (value: Date) => new Intl.DateTimeFormat(fa?'fa-IR-u-ca-persian':'en-US-u-ca-gregory', {year:'numeric',month:'long',day:'numeric'}).format(value);
  if (calendarType === 'gregorian') {
    // Preserve the original Gregorian accounting period, represent its dates in Jalali.
    const begin = new Date(date.getFullYear(), date.getMonth(), 1, 12);
    const end = new Date(date.getFullYear(), date.getMonth() + 1, 0, 12);
    return `${label(begin)} ${fa?'تا':'to'} ${label(end)}`;
  }
  return new Intl.DateTimeFormat(fa?'fa-IR-u-ca-persian':'en-US-u-ca-persian-nu-latn',{year:'numeric',month:'long',timeZone:'Asia/Tehran'}).format(date);
}

export function useMonthlyReward(userId: string, calendarType: 'gregorian' | 'jalali' = 'gregorian') {
  const sessionsQuery = useLiveQuery(() => db.sessions.where('userId').equals(userId).filter(row => !row.deletedAt).toArray(), [userId]);
  const sessions = useMemo(() => validStudySessions(sessionsQuery ?? [], userId), [sessionsQuery, userId]);
  const [ledgerState, setLedgerState] = useState(() => ({ userId, ledger: readLedger(userId) }));
  const ledger = ledgerState.userId === userId ? ledgerState.ledger : readLedger(userId);
  const now = new Date(useTimePulse());
  const range = rewardMonthBoundsAt(now, calendarType);
  const key = range.monthKey;

  useEffect(() => setLedgerState({ userId, ledger: readLedger(userId) }), [userId]);
  useEffect(() => {
    const refresh = (event: Event) => {
      const detail = (event as CustomEvent<{userId?: string}>).detail;
      if (!detail?.userId || detail.userId === userId) setLedgerState({ userId, ledger: readLedger(userId) });
    };
    window.addEventListener('studyflow:account-preferences-applied', refresh);
    return () => window.removeEventListener('studyflow:account-preferences-applied', refresh);
  }, [userId]);

  const start = Date.parse(range.start);
  const end = Date.parse(range.end);
  const monthlySeconds = useMemo(() => sessions.reduce((sum, session) => {
    const ended = Date.parse(session.endTime);
    return ended >= start && ended < end ? sum + session.studySeconds : sum;
  }, 0), [sessions, start, end]);

  const rewardMath = calculateMonthlyReward(monthlySeconds);
  const earnedBlocks = rewardMath.earnedBlocks;
  const storedPaid = ledger[key];
  const paidBlocks = Math.min(earnedBlocks, Number.isFinite(storedPaid) ? Math.max(0, Math.floor(storedPaid)) : 0);
  const unpaidBlocks = Math.max(0, earnedBlocks - paidBlocks);
  const progress = rewardMath.progress;
  const nextMilestoneSeconds = rewardMath.nextMilestoneSeconds;
  const nextRewardSeconds = unpaidBlocks > 0 ? 0 : nextMilestoneSeconds;
  const tomanPerHour = rewardMath.tomanPerHour;
  const studyValueToman = rewardMath.studyValueToman;
  const earnedToman = rewardMath.earnedToman;
  const paidToman = paidBlocks * REWARD_TOMAN;
  const outstandingToman = unpaidBlocks * REWARD_TOMAN;

  const setPaidBlocks = (count: number) => {
    const next = { ...readLedger(userId), [key]: Math.max(0, Math.min(earnedBlocks, count)) };
    localStorage.setItem(ledgerKey(userId), JSON.stringify(next));
    markAccountPreferencesDirty(userId);
    setLedgerState({ userId, ledger: next });
  };

  return {
    monthKey: key,
    monthLabel: monthLabel(now, calendarType),
    hoursPerReward: HOURS_PER_REWARD,
    rewardToman: REWARD_TOMAN,
    tomanPerHour,
    studyValueToman,
    monthlySeconds,
    monthlyHours: monthlySeconds / 3600,
    earnedBlocks,
    paidBlocks,
    unpaidBlocks,
    earnedToman,
    paidToman,
    outstandingToman,
    progress,
    nextRewardSeconds,
    nextMilestoneSeconds,
    markOnePaid: () => setPaidBlocks(paidBlocks + 1),
    undoOnePaid: () => setPaidBlocks(paidBlocks - 1)
  };
}
