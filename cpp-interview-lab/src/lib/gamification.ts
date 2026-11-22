import { Problem } from '@/data/types';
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

// Unified Zen palette: subtle stone, jade emerald, and warm sand
export const RANK_TIERS: RankTier[] = [
    {
        minLevel: 1,
        title: 'Novice',
        tierName: 'Rank I • Stone',
        accentColor: 'text-zinc-300',
        badgeBg: 'bg-zinc-900/90',
        badgeBorder: 'border-zinc-800',
        glowShadow: '',
    },
    {
        minLevel: 3,
        title: 'Apprentice',
        tierName: 'Rank II • Bamboo',
        accentColor: 'text-emerald-300',
        badgeBg: 'bg-zinc-900/90',
        badgeBorder: 'border-emerald-500/25',
        glowShadow: '',
    },
    {
        minLevel: 6,
        title: 'Practitioner',
        tierName: 'Rank III • Jade',
        accentColor: 'text-emerald-400',
        badgeBg: 'bg-emerald-950/30',
        badgeBorder: 'border-emerald-500/30',
        glowShadow: '',
    },
    {
        minLevel: 10,
        title: 'Artisan',
        tierName: 'Rank IV • Deep Jade',
        accentColor: 'text-emerald-300',
        badgeBg: 'bg-emerald-950/40',
        badgeBorder: 'border-emerald-500/35',
        glowShadow: '',
    },
    {
        minLevel: 15,
        title: 'Adept',
        tierName: 'Rank V • lotus',
        accentColor: 'text-teal-300',
        badgeBg: 'bg-teal-950/40',
        badgeBorder: 'border-teal-500/35',
        glowShadow: '',
    },
    {
        minLevel: 21,
        title: 'Master',
        tierName: 'Rank VI • Gold Leaf',
        accentColor: 'text-amber-300',
        badgeBg: 'bg-amber-950/30',
        badgeBorder: 'border-amber-500/30',
        glowShadow: '',
    },
    {
        minLevel: 28,
        title: 'Grandmaster',
        tierName: 'Rank VII • Zen Master',
        accentColor: 'text-amber-200',
        badgeBg: 'bg-amber-950/40',
        badgeBorder: 'border-amber-400/40',
        glowShadow: '',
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
        codeName: 'Chapter I',
        title: 'Foundations',
        subtitle: 'Program Structure, Variables, Conditions, Loops & Functions',
        minLevel: 1,
        maxLevel: 5,
        accent: 'text-emerald-400',
        borderAccent: 'border-emerald-500/40',
        bgAccent: 'from-emerald-500/10 to-transparent',
    },
    {
        id: 'act-2',
        actNumber: 2,
        codeName: 'Chapter II',
        title: 'Data Structures',
        subtitle: 'Arrays, Strings, Dynamic Lists/Vectors & 2D Matrices',
        minLevel: 6,
        maxLevel: 9,
        accent: 'text-emerald-400',
        borderAccent: 'border-emerald-500/40',
        bgAccent: 'from-emerald-500/10 to-transparent',
    },
    {
        id: 'act-3',
        actNumber: 3,
        codeName: 'Chapter III',
        title: 'Core Algorithms',
        subtitle: 'Binary Search, Sorting, Complexity, Hash Maps, Stacks & Queues',
        minLevel: 10,
        maxLevel: 15,
        accent: 'text-emerald-400',
        borderAccent: 'border-emerald-500/40',
        bgAccent: 'from-emerald-500/10 to-transparent',
    },
    {
        id: 'act-4',
        actNumber: 4,
        codeName: 'Chapter IV',
        title: 'Advanced Patterns',
        subtitle: 'Linked Lists, Recursion, Bitwise, Two Pointers, Trees & Graphs',
        minLevel: 16,
        maxLevel: 22,
        accent: 'text-emerald-400',
        borderAccent: 'border-emerald-500/40',
        bgAccent: 'from-emerald-500/10 to-transparent',
    },
    {
        id: 'act-5',
        actNumber: 5,
        codeName: 'Chapter V',
        title: 'Mastery & Synthesis',
        subtitle: 'Priority Heaps, Dynamic Programming, Classic Interviews & Mock Trials',
        minLevel: 23,
        maxLevel: 27,
        accent: 'text-emerald-400',
        borderAccent: 'border-emerald-500/40',
        bgAccent: 'from-emerald-500/10 to-transparent',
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

    const baseTrackXP = computeXPFromCompletedIds(activeCompleted) + completedLevelsCount * 250;
    const otherLangCompleted = language === 'python' ? cppCompleted : pyCompleted;
    const otherTrackXP = computeXPFromCompletedIds(otherLangCompleted);

    const achievements: Achievement[] = [
        {
            id: 'first-step',
            title: 'First Step',
            description: 'Complete your first problem on the path.',
            unlocked: activeCompleted.length >= 1,
            progressLabel: `${Math.min(activeCompleted.length, 1)} / 1`,
            progressPct: activeCompleted.length >= 1 ? 100 : 0,
            rarity: 'common',
            xpReward: 100,
        },
        {
            id: 'ten-steps',
            title: 'Steady Rhythm',
            description: 'Complete 10 problems in your active language track.',
            unlocked: activeCompleted.length >= 10,
            progressLabel: `${Math.min(activeCompleted.length, 10)} / 10`,
            progressPct: Math.min(100, Math.round((activeCompleted.length / 10) * 100)),
            rarity: 'common',
            xpReward: 250,
        },
        {
            id: 'streak-ignited',
            title: 'Daily Discipline',
            description: 'Practice for 2 or more consecutive days.',
            unlocked: streakInfo.longestStreak >= 2,
            progressLabel: `${Math.min(streakInfo.longestStreak, 2)} / 2 Days`,
            progressPct: Math.min(100, Math.round((streakInfo.longestStreak / 2) * 100)),
            rarity: 'rare',
            xpReward: 300,
        },
        {
            id: 'quarter-century',
            title: 'Deep Focus',
            description: 'Complete 25 problems in your active language track.',
            unlocked: activeCompleted.length >= 25,
            progressLabel: `${Math.min(activeCompleted.length, 25)} / 25`,
            progressPct: Math.min(100, Math.round((activeCompleted.length / 25) * 100)),
            rarity: 'rare',
            xpReward: 500,
        },
        {
            id: 'sector-conqueror',
            title: 'Chapter Mastery',
            description: 'Complete 100% of at least 3 full curriculum levels.',
            unlocked: completedLevelsCount >= 3,
            progressLabel: `${Math.min(completedLevelsCount, 3)} / 3 Levels`,
            progressPct: Math.min(100, Math.round((completedLevelsCount / 3) * 100)),
            rarity: 'epic',
            xpReward: 600,
        },
        {
            id: 'polyglot-operative',
            title: 'Dual-Language Fluency',
            description: 'Solve at least 5 problems in C++17 and 5 in Python 3.',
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
            title: 'Assessment Readiness',
            description: 'Solve 10 problems in the Amazon SDE 1 Intern Prep track.',
            unlocked: amzSolvedCount >= 10,
            progressLabel: `${Math.min(amzSolvedCount, 10)} / 10`,
            progressPct: Math.min(100, Math.round((amzSolvedCount / 10) * 100)),
            rarity: 'epic',
            xpReward: 800,
        },
        {
            id: 'boss-slayer',
            title: 'Fifty Milestones',
            description: 'Solve 50 problems in a track or 3 Amazon OA Challenges.',
            unlocked: amzBossSolvedCount >= 3 || activeCompleted.length >= 50,
            progressLabel: `${Math.min(activeCompleted.length, 50)} / 50`,
            progressPct: Math.min(100, Math.round((activeCompleted.length / 50) * 100)),
            rarity: 'legendary',
            xpReward: 1000,
        },
    ];

    const achievementBonusXP = achievements
        .filter(a => a.unlocked)
        .reduce((acc, a) => acc + a.xpReward, 0);

    const trackXP = baseTrackXP + achievementBonusXP;
    const combinedXP = trackXP + otherTrackXP;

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
