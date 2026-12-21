import { useUiText } from '../lib/uiLanguage';
import { ArrowUpRight, Banknote, Gift, Sparkles } from 'lucide-react';
import { useMonthlyReward } from '../hooks/useMonthlyReward';

type Props = {
  userId: string;
  calendarType: 'gregorian' | 'jalali';
  onOpenDetails: () => void;
};

function compactToman(value: number) {
  if (value >= 1_000_000) return `${new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(value / 1_000_000)}M`;
  return new Intl.NumberFormat('en-US').format(value);
}

export function SidebarRewardCard({ userId, calendarType, onOpenDetails }: Props) {
 const uiText=useUiText();
  const reward = useMonthlyReward(userId, calendarType);
  const percent = Math.max(0, Math.min(100, reward.progress * 100));
  const blockHours = reward.monthlyHours % reward.hoursPerReward;
  const remainingHours = Math.max(0, reward.nextMilestoneSeconds / 3600);
  const ready = reward.unpaidBlocks > 0;

  return <button type="button" className={`sidebar-reward-card ${ready ? 'is-ready' : ''}`} onClick={onOpenDetails} aria-label={uiText("Open monthly reward details")}>
    <span className="sidebar-reward-glow" aria-hidden="true"/>
    <span className="sidebar-reward-top">
      <span className="sidebar-reward-icon"><Gift size={15}/></span>
      <span className="sidebar-reward-label">{uiText("Monthly reward")}</span>
      <ArrowUpRight size={14}/>
    </span>
    <span style={{fontSize:"0.68rem",opacity:0.8,display:"block"}}>{reward.monthLabel}</span>
    <span className="sidebar-reward-value"><Banknote size={16}/><strong>{compactToman(reward.earnedToman)}</strong><small> {uiText("Toman earned")}</small></span>
    <span className="sidebar-reward-progress" aria-hidden="true"><i style={{ width: `${percent}%` }}/></span>
    <span className="sidebar-reward-meta">
      <span><b>{blockHours.toFixed(1)}{uiText("h")}</b> / {reward.hoursPerReward}{uiText("h")}</span>
      <span>{ready ? <><Sparkles size={12}/> {compactToman(reward.outstandingToman)} {uiText("Toman ready")}</> : <><b>{remainingHours.toFixed(1)}{uiText("h")}</b> {uiText("to +5M")}</>}</span>
      <span><b>{new Intl.NumberFormat('en-US').format(Math.round(reward.tomanPerHour))}</b> {uiText("/ hour")}</span>
    </span>
  </button>;
}
