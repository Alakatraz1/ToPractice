import { Problem, Level } from '@/data/types';
import { getAllProblems, getLevels, getProblem } from '@/data/levels';
import { getAmazonPrepProblems } from '@/data/interviewPrep';
import { getProgress, getCombinedDailyActivity, calculateStreak } from '@/lib/progress';

export interface RankTier {
    title: string;
    tierName: string;
    accentColor: string;
    badgeBg: string;
    badgeBorder: string;
    glowShadow: string;
    minLevel: number;
}

export const RANK_TIERS: RankTier[] = [
    {
        minLevel: 1,
        title: 'Novice Initiate',
        tierName: 'Tier I • Iron Circuit',
        accentColor: 'text-slate-300',
        badgeBg: 'bg-slate-800/80',
        badgeBorder: 'border-slate-600/60',
        glowShadow: 'shadow-[0_0_20px_rgba(148,163,184,0.18)]',
    },
    {
        minLevel: 3,
        title: 'Syntax Operative',
        tierName: 'Tier II • Cobalt Vanguard',
        accentColor: 'text-cyan-400',
        badgeBg: 'bg-cyan-950/70',
        badgeBorder: 'border-cyan-500/40',
        glowShadow: 'shadow-[0_0_25px_rgba(6,182,212,0.25)]',
    },
    {
        minLevel: 6,
        title: 'Algorithm Ranger',
        tierName: 'Tier III • Emerald Striker',
        accentColor: 'text-emerald-400',
        badgeBg: 'bg-emerald-950/70',
        badgeBorder: 'border-emerald-500/40',
        glowShadow: 'shadow-[0_0_25px_rgba(16,185,129,0.28)]',
    },
    {
        minLevel: 10,
        title: 'Memory Knight',
        tierName: 'Tier IV • Violet Sentinel',
        accentColor: 'text-violet-400',
        badgeBg: 'bg-violet-950/70',
        badgeBorder: 'border-violet-500/40',
        glowShadow: 'shadow-[0_0_28px_rgba(139,92,246,0.3)]',
    },
    {
        minLevel: 15,
        title: 'Systems Warlord',
        tierName: 'Tier V • Amber Sovereign',
        accentColor: 'text-amber-400',
        badgeBg: 'bg-amber-950/70',
        badgeBorder: 'border-amber-500/50',
        glowShadow: 'shadow-[0_0_30px_rgba(245,158,11,0.35)]',
    },
    {
        minLevel: 21,
        title: 'Apex Architect',
        tierName: 'Tier VI • Crimson Overlord',
        accentColor: 'text-rose-400',
        badgeBg: 'bg-rose-950/70',
        badgeBorder: 'border-rose-500/50',
        glowShadow: 'shadow-[0_0_32px_rgba(244,63,94,0.35)]',
    },
    {
        minLevel: 28,
        title: 'SDE Grandmaster',
        tierName: 'Tier VII • Mythic Legend',
        accentColor: 'text-fuchsia-300',
        badgeBg: 'bg-gradient-to-r from-amber-950/80 via-fuchsia-950/80 to-cyan-950/80',
        badgeBorder: 'border-amber-400/60',
        glowShadow: 'shadow-[0_0_35px_rgba(217,70,239,0.45)]',
    },
];

export interface CampaignAct {
    id: string;
    actNumber: number;
    codeName: string;
    title: string;
    subtitle: string;
    minLevel: number;
    maxLevel: number;
    accent: string;
    borderAccent: string;
    bgAccent: string;
}

export const CAMPAIGN_ACTS: CampaignAct[] = [
    {
        id: 'act-1',
        actNumber: 1,
        codeName: 'ACT I',
        title: 'Genesis Protocol',
        subtitle: 'Core Syntax, I/O Streams, Control Branching, Loops & Modular Functions',
        minLevel: 1,
        maxLevel: 5,
        accent: 'text-cyan-400',
        borderAccent: 'border-cyan-500/40',
        bgAccent: 'from-cyan-500/15 to-blue-600/5',
    },
    {
        id: 'act-2',
        actNumber: 2,
        codeName: 'ACT II',
        title: 'Data Armory',
        subtitle: 'Contiguous Arrays, String Manipulation, Dynamic Vectors/Lists & 2D Matrices',
        minLevel: 6,
        maxLevel: 9,
        accent: 'text-emerald-400',
        borderAccent: 'border-emerald-500/40',
        bgAccent: 'from-emerald-500/15 to-teal-600/5',
    },
    {
        id: 'act-3',
        actNumber: 3,
        codeName: 'ACT III',
        title: 'Algorithmic Warfare',
        subtitle: 'Binary Search, Custom Sorting, Big-O Complexity, Hash Maps, Stacks & Queues',
        minLevel: 10,
        maxLevel: 15,
        accent: 'text-violet-400',
        borderAccent: 'border-violet-500/40',
        bgAccent: 'from-violet-500/15 to-purple-600/5',
    },
    {
        id: 'act-4',
        actNumber: 4,
        codeName: 'ACT IV',
        title: 'Neural Architecture',
        subtitle: 'Linked Lists, Recursion & Backtracking, Bitwise Ops, Sliding Windows, Trees & Graphs',
        minLevel: 16,
        maxLevel: 22,
        accent: 'text-amber-400',
        borderAccent: 'border-amber-500/40',
        bgAccent: 'from-amber-500/15 to-orange-600/5',
    },
    {
        id: 'act-5',
        actNumber: 5,
        codeName: 'ACT V',
        title: 'Endgame Gauntlet',
        subtitle: 'Priority Heaps, Dynamic Programming, Classic Bosses & FAANG Final Trials',
        minLevel: 23,
        maxLevel: 27,
        accent: 'text-rose-400',
        borderAccent: 'border-rose-500/40',
        bgAccent: 'from-rose-500/15 to-red-600/5',
    },
];

export function getActForLevelNumber(levelNumber: number): CampaignAct {
    return (
        CAMPAIGN_ACTS.find(a => levelNumber >= a.minLevel && levelNumber <= a.maxLevel) ||
        CAMPAIGN_ACTS[0]
    );
}

export function getProblemXP(problem?: Pick<Problem, 'id' | 'difficulty' | 'isLevelChallenge'> | null): number {
    if (!problem) return 100;
    const id = problem.id || '';
    if (id.includes('amz-oa')) return 600;
    if (id.includes('amz-basic')) return 200;
    let base = 100;
    switch (problem.difficulty) {
        case 'beginner':
            base = 100;
            break;
        case 'easy':
            base = 150;
            break;
        case 'medium':
            base = 300;
            break;
        case 'hard':
            base = 500;
            break;
        default:
            base = 150;
    }
    if (problem.isLevelChallenge) base += 50;
    return base;
}

export interface Achievement {
    id: string;
    title: string;
    description: string;
    unlocked: boolean;
    progressLabel: string;
    progressPct: number;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    xpReward: number;
}

export interface PlayerStats {
    trackXP: number;
    combinedXP: number;
    playerLevel: number;
    currentLevelXP: number;
    nextLevelXP: number;
    levelProgressPct: number;
    rank: RankTier;
    nextRank: RankTier | null;
    currentStreak: number;
    longestStreak: number;
    completedLevelsCount: number;
    totalLevelsCount: number;
    achievements: Achievement[];
    unlockedAchievementsCount: number;
}

function computeXPFromCompletedIds(completedIds: string[]): number {
    let xp = 0;
    for (const id of completedIds) {
        const prob = getProblem(id);
        xp += getProblemXP(prob || { id, difficulty: 'easy' });
    }
    return xp;
}

export function calculatePlayerStats(language: 'cpp' | 'python'): PlayerStats {
    const cppProg = getProgress('cpp');
    const pyProg = getProgress('python');
    const activeProg = language === 'python' ? pyProg : cppProg;

    const cppCompleted = cppProg.completedProblems.filter(id => !id.startsWith('py-'));
    const pyCompleted = pyProg.completedProblems.filter(id => id.startsWith('py-'));
    const activeCompleted = language === 'python' ? pyCompleted : cppCompleted;

    const activeLevels = getLevels(language);
    const activeCurriculumProblems = getAllProblems(language);

    let completedLevelsCount = 0;
    for (const lvl of activeLevels) {
        const lvlProbs = activeCurriculumProblems.filter(p => p.levelId === lvl.id);
        if (lvlProbs.length > 0 && lvlProbs.every(p => activeCompleted.includes(p.id))) {
            completedLevelsCount++;
        }
    }

    const amzProblems = getAmazonPrepProblems(language);
    const amzSolvedCount = amzProblems.filter(p => activeCompleted.includes(p.id)).length;
    const amzBosses = getAmazonPrepProblems(language, 'challenges');
    const amzBossSolvedCount = amzBosses.filter(p => activeCompleted.includes(p.id)).length;

    const combinedActivity = getCombinedDailyActivity();
    const streakInfo = calculateStreak(combinedActivity);

    // Base XP from problems + bonus from completed levels
    const baseTrackXP = computeXPFromCompletedIds(activeCompleted) + completedLevelsCount * 250;
    const otherLangCompleted = language === 'python' ? cppCompleted : pyCompleted;
    const otherTrackXP = computeXPFromCompletedIds(otherLangCompleted);

    const achievements: Achievement[] = [
        {
            id: 'first-blood',
            title: 'First Blood',
            description: 'Clear your very first coding quest in the arena.',
            unlocked: activeCompleted.length >= 1,
            progressLabel: `${Math.min(activeCompleted.length, 1)} / 1 Quest`,
            progressPct: activeCompleted.length >= 1 ? 100 : 0,
            rarity: 'common',
            xpReward: 100,
        },
        {
            id: 'vanguard-10',
            title: 'Decurion Striker',
            description: 'Solve 10 coding quests in your active language class.',
            unlocked: activeCompleted.length >= 10,
            progressLabel: `${Math.min(activeCompleted.length, 10)} / 10 Quests`,
            progressPct: Math.min(100, Math.round((activeCompleted.length / 10) * 100)),
            rarity: 'common',
            xpReward: 250,
        },
        {
            id: 'streak-ignited',
            title: 'Thermal Momentum',
            description: 'Maintain an active coding streak of 2 or more consecutive days.',
            unlocked: streakInfo.longestStreak >= 2,
            progressLabel: `${Math.min(streakInfo.longestStreak, 2)} / 2 Days`,
            progressPct: Math.min(100, Math.round((streakInfo.longestStreak / 2) * 100)),
            rarity: 'rare',
            xpReward: 300,
        },
        {
            id: 'quarter-century',
            title: 'Centurion Vanguard',
            description: 'Conquer 25 coding quests in your active language track.',
            unlocked: activeCompleted.length >= 25,
            progressLabel: `${Math.min(activeCompleted.length, 25)} / 25 Quests`,
            progressPct: Math.min(100, Math.round((activeCompleted.length / 25) * 100)),
            rarity: 'rare',
            xpReward: 500,
        },
        {
            id: 'sector-conqueror',
            title: 'Sector Conqueror',
            description: 'Achieve 100% completion across 3 full curriculum levels.',
            unlocked: completedLevelsCount >= 3,
            progressLabel: `${Math.min(completedLevelsCount, 3)} / 3 Levels`,
            progressPct: Math.min(100, Math.round((completedLevelsCount / 3) * 100)),
            rarity: 'epic',
            xpReward: 600,
        },
        {
            id: 'polyglot-operative',
            title: 'Dual-Core Polyglot',
            description: 'Complete at least 5 quests in C++17 and 5 quests in Python 3.',
            unlocked: cppCompleted.length >= 5 && pyCompleted.length >= 5,
            progressLabel: `C++: ${Math.min(cppCompleted.length, 5)}/5 • Py: ${Math.min(pyCompleted.length, 5)}/5`,
            progressPct: Math.min(
                100,
                Math.round(((Math.min(cppCompleted.length, 5) + Math.min(pyCompleted.length, 5)) / 10) * 100)
            ),
            rarity: 'epic',
            xpReward: 750,
        },
        {
            id: 'amazon-spec-ops',
            title: 'Amazon Raid Specialist',
            description: 'Clear 10 quests in the Amazon SDE 1 Intern Virtual Assessment Hub.',
            unlocked: amzSolvedCount >= 10,
            progressLabel: `${Math.min(amzSolvedCount, 10)} / 10 Raid Quests`,
            progressPct: Math.min(100, Math.round((amzSolvedCount / 10) * 100)),
            rarity: 'epic',
            xpReward: 800,
        },
        {
            id: 'boss-slayer',
            title: 'OA Boss Slayer',
            description: 'Defeat at least 3 Challenging Amazon SDE 1 Intern OA Boss Quests.',
            unlocked: amzBossSolvedCount >= 3 || activeCompleted.length >= 50,
            progressLabel: `${Math.min(amzBossSolvedCount, 3)} / 3 Bosses`,
            progressPct: Math.min(100, Math.round((amzBossSolvedCount / 3) * 100)),
            rarity: 'legendary',
            xpReward: 1000,
        },
    ];

    const achievementBonusXP = achievements
        .filter(a => a.unlocked)
        .reduce((acc, a) => acc + a.xpReward, 0);

    const trackXP = baseTrackXP + achievementBonusXP;
    const combinedXP = trackXP + otherTrackXP;

    // Level progression curve: Level 1 -> 2 costs 400 XP, increasing by 100 XP per level
    let playerLevel = 1;
    let remainingXP = trackXP;
    let requiredForNext = 400;

    while (remainingXP >= requiredForNext) {
        remainingXP -= requiredForNext;
        playerLevel++;
        requiredForNext = 400 + (playerLevel - 1) * 100;
    }

    const levelProgressPct = Math.min(100, Math.round((remainingXP / Math.max(requiredForNext, 1)) * 100));

    let currentRank = RANK_TIERS[0];
    let nextRank: RankTier | null = null;
    for (let i = 0; i < RANK_TIERS.length; i++) {
        if (playerLevel >= RANK_TIERS[i].minLevel) {
            currentRank = RANK_TIERS[i];
            nextRank = RANK_TIERS[i + 1] || null;
        }
    }

    return {
        trackXP,
        combinedXP,
        playerLevel,
        currentLevelXP: remainingXP,
        nextLevelXP: requiredForNext,
        levelProgressPct,
        rank: currentRank,
        nextRank,
        currentStreak: streakInfo.currentStreak || activeProg.streak?.currentStreak || 0,
        longestStreak: Math.max(streakInfo.longestStreak, activeProg.streak?.longestStreak || 0),
        completedLevelsCount,
        totalLevelsCount: activeLevels.length,
        achievements,
        unlockedAchievementsCount: achievements.filter(a => a.unlocked).length,
    };
}
