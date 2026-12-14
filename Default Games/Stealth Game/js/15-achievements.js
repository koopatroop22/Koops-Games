// ============================================================================
// 15. CAREER ACHIEVEMENTS & CAMPAIGN CHALLENGES
// ============================================================================
const ACHIEVEMENTS_STORAGE_KEY = 'SHADOW_PROTOCOL_ACHIEVEMENTS_V1';
const ACHIEVEMENT_DEFINITIONS = [
    { id: 'first-deployment', name: 'First Deployment', description: 'Deploy on your first mission.', tier: 'EASY', stat: 'missionsStarted', target: 1 },
    { id: 'objective-secured', name: 'Objective Secured', description: 'Complete a required main objective.', tier: 'EASY', stat: 'objectivesCompleted', target: 1 },
    { id: 'supply-run', name: 'Supply Run', description: 'Collect 5 mission items.', tier: 'EASY', stat: 'itemsCollected', target: 5 },
    { id: 'vent-crawler', name: 'Vent Crawler', description: 'Complete a sub-vent recon route.', tier: 'EASY', stat: 'ventRoutes', target: 1 },
    { id: 'locksmith', name: 'Locksmith', description: 'Successfully pick a cell lock.', tier: 'EASY', stat: 'lockpicks', target: 1 },
    { id: 'first-exfil', name: 'First Exfil', description: 'Extract from your first sector.', tier: 'EASY', stat: 'levelsCleared', target: 1 },
    { id: 'quiet-exit', name: 'Quiet Exit', description: 'Extract from an armed sector without triggering a raid.', tier: 'FIELD', stat: 'noRaidClears', target: 1 },
    { id: 'ghost-runner', name: 'Ghost Runner', description: 'Extract without a raid or takedown.', tier: 'HARD', stat: 'cleanClears', target: 1 },
    { id: 'untouchable', name: 'Untouchable', description: 'Extract without taking damage.', tier: 'HARD', stat: 'noDamageClears', target: 1 },
    { id: 'perk-collector', name: 'Perk Collector', description: 'Earn all three optional perks in one sector.', tier: 'HARD', stat: 'fullPerkClears', target: 1 },
    { id: 'takedown-specialist', name: 'Takedown Specialist', description: 'Perform 25 stealth takedowns.', tier: 'FIELD', stat: 'takedowns', target: 25 },
    { id: 'supply-hoarder', name: 'Supply Hoarder', description: 'Collect 25 mission items.', tier: 'HARD', stat: 'itemsCollected', target: 25 },
    { id: 'objective-master', name: 'Objective Master', description: 'Complete 50 required main objectives.', tier: 'HARD', stat: 'objectivesCompleted', target: 50 },
    { id: 'field-veteran', name: 'Field Veteran', description: 'Clear 10 sectors across your career.', tier: 'HARD', stat: 'levelsCleared', target: 10 },
    { id: 'halfway-home', name: 'Halfway Home', description: 'Clear five different story levels.', tier: 'FIELD', stat: 'storyFloorsCleared', target: 5 },
    { id: 'facility-escaped', name: 'Facility Escaped', description: 'Complete all ten story levels.', tier: 'HARD', stat: 'storyEscapes', target: 1 },
    { id: 'ghost-protocol', name: 'Ghost Protocol', description: 'Finish the full story campaign without triggering a raid.', tier: 'EXTREME', stat: 'ghostCampaigns', target: 1 },
    { id: 'pacifist-protocol', name: 'Pacifist Protocol', description: 'Finish the full story campaign without a takedown.', tier: 'EXTREME', stat: 'pacifistCampaigns', target: 1 },
    { id: 'untouched-run', name: 'Untouched Run', description: 'Finish the full story campaign without taking damage.', tier: 'EXTREME', stat: 'untouchedCampaigns', target: 1 },
    { id: 'perfect-campaign', name: 'Perfect Campaign', description: 'Clear every story level without raids, damage, or takedowns—and earn all optional perks on each.', tier: 'EXTREME', stat: 'perfectCampaigns', target: 1 }
];

const ACHIEVEMENT_EMPTY_STATS = {
    missionsStarted: 0,
    objectivesCompleted: 0,
    itemsCollected: 0,
    ventRoutes: 0,
    lockpicks: 0,
    levelsCleared: 0,
    noRaidClears: 0,
    cleanClears: 0,
    noDamageClears: 0,
    fullPerkClears: 0,
    takedowns: 0,
    storyFloorsCleared: 0,
    storyEscapes: 0,
    ghostCampaigns: 0,
    pacifistCampaigns: 0,
    untouchedCampaigns: 0,
    perfectCampaigns: 0
};

function createEmptyStoryAchievementRun() {
    return {
        active: false,
        nextLevel: 1,
        noRaids: true,
        noDamage: true,
        noTakedowns: true,
        allPerks: true
    };
}

function loadAchievementData() {
    const empty = {
        unlocked: {},
        stats: { ...ACHIEVEMENT_EMPTY_STATS },
        storyRun: createEmptyStoryAchievementRun()
    };

    try {
        const raw = localStorage.getItem(ACHIEVEMENTS_STORAGE_KEY);
        if (!raw) return empty;
        const parsed = JSON.parse(raw);
        const stats = { ...ACHIEVEMENT_EMPTY_STATS };
        Object.keys(stats).forEach(key => {
            const value = Number(parsed.stats?.[key]);
            stats[key] = Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;
        });
        const unlocked = {};
        ACHIEVEMENT_DEFINITIONS.forEach(({ id }) => {
            const unlockedAt = Number(parsed.unlocked?.[id]);
            if (Number.isFinite(unlockedAt) && unlockedAt > 0) unlocked[id] = unlockedAt;
        });
        const savedRun = parsed.storyRun || {};
        return {
            unlocked,
            stats,
            storyRun: {
                active: Boolean(savedRun.active),
                nextLevel: Math.max(1, Math.min(10, Math.floor(Number(savedRun.nextLevel) || 1))),
                noRaids: savedRun.noRaids !== false,
                noDamage: savedRun.noDamage !== false,
                noTakedowns: savedRun.noTakedowns !== false,
                allPerks: savedRun.allPerks !== false
            }
        };
    } catch (error) {
        console.error('Unable to load Shadow Protocol achievements:', error);
        return empty;
    }
}

let achievementData = loadAchievementData();
let achievementToastQueue = [];
let achievementToastActive = false;

function saveAchievementData() {
    try {
        localStorage.setItem(ACHIEVEMENTS_STORAGE_KEY, JSON.stringify(achievementData));
    } catch (error) {
        console.error('Unable to save Shadow Protocol achievements:', error);
    }
}

function isAchievementRunEligible() {
    return !CUSTOM_LEVEL_OVERRIDE && gameState.phase !== 'EDITOR_3D';
}

function unlockEligibleAchievements() {
    ACHIEVEMENT_DEFINITIONS.forEach((achievement) => {
        if (achievementData.unlocked[achievement.id]) return;
        if ((achievementData.stats[achievement.stat] || 0) < achievement.target) return;
        achievementData.unlocked[achievement.id] = Date.now();
        achievementToastQueue.push(achievement);
    });
    if (achievementToastQueue.length) showNextAchievementToast();
}

function beginAchievementMission() {
    if (!isAchievementRunEligible()) return;
    achievementData.stats.missionsStarted++;

    const mode = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
    const isSoloStory = Boolean(mode.isStory) && !isCoopRoomActive();
    if (isSoloStory && currentFloorLevel === 1) {
        achievementData.storyRun = {
            ...createEmptyStoryAchievementRun(),
            active: true
        };
    } else if (isSoloStory && achievementData.storyRun.active && currentFloorLevel !== achievementData.storyRun.nextLevel) {
        achievementData.storyRun.active = false;
    } else if (!isSoloStory && achievementData.storyRun.active) {
        achievementData.storyRun.active = false;
    }

    unlockEligibleAchievements();
    saveAchievementData();
    refreshAchievementUI();
}

function failAchievementCampaignRun() {
    if (!achievementData.storyRun.active) return;
    achievementData.storyRun.active = false;
    saveAchievementData();
}

function recordAchievementEvent(eventName) {
    if (!isAchievementRunEligible()) return;

    if (eventName === 'objective') {
        achievementData.stats.objectivesCompleted++;
    } else if (eventName === 'pickup') {
        achievementData.stats.itemsCollected++;
    } else if (eventName === 'vent-route') {
        achievementData.stats.ventRoutes++;
    } else if (eventName === 'lockpick') {
        achievementData.stats.lockpicks++;
    } else if (eventName === 'takedown') {
        achievementData.stats.takedowns++;
    } else if (eventName === 'level-clear') {
        achievementData.stats.levelsCleared++;
        const armedSector = !isSewersLevel;
        const noRaids = gameState.raidsTriggered === 0 && !gameState.raidActive;
        const noDamage = gameState.damageTaken <= 0;
        const noTakedowns = gameState.takedownsCount === 0;
        const allPerks = levelObjectivesState.objectives.length >= 3 &&
            levelObjectivesState.objectives.every(objective => objective.completed);

        if (armedSector && noRaids) achievementData.stats.noRaidClears++;
        if (armedSector && noRaids && noTakedowns) achievementData.stats.cleanClears++;
        if (noDamage) achievementData.stats.noDamageClears++;
        if (allPerks) achievementData.stats.fullPerkClears++;

        const mode = GAMEMODE_CONFIGS[selectedGamemode] || GAMEMODE_CONFIGS.STANDARD;
        if (mode.isStory && !isCoopRoomActive()) {
            achievementData.stats.storyFloorsCleared = storyProgress.storyCompletedLevels.length;
            if (currentFloorLevel === 10) achievementData.stats.storyEscapes++;

            const run = achievementData.storyRun;
            if (run.active && currentFloorLevel === run.nextLevel) {
                run.noRaids = run.noRaids && noRaids;
                run.noDamage = run.noDamage && noDamage;
                run.noTakedowns = run.noTakedowns && noTakedowns;
                run.allPerks = run.allPerks && allPerks;
                run.nextLevel++;
                if (currentFloorLevel === 10) {
                    if (run.noRaids) achievementData.stats.ghostCampaigns++;
                    if (run.noTakedowns) achievementData.stats.pacifistCampaigns++;
                    if (run.noDamage) achievementData.stats.untouchedCampaigns++;
                    if (run.noRaids && run.noDamage && run.noTakedowns && run.allPerks) {
                        achievementData.stats.perfectCampaigns++;
                    }
                    run.active = false;
                }
            } else if (run.active && currentFloorLevel !== run.nextLevel) {
                run.active = false;
            }
        }
    } else {
        return;
    }

    unlockEligibleAchievements();
    saveAchievementData();
    refreshAchievementUI();
}

function getAchievementTierClass(tier) {
    return tier === 'EXTREME'
        ? 'text-fuchsia-300 border-fuchsia-400/40 bg-fuchsia-950/40'
        : tier === 'HARD'
        ? 'text-rose-300 border-rose-400/40 bg-rose-950/40'
        : tier === 'FIELD'
        ? 'text-amber-300 border-amber-400/40 bg-amber-950/40'
        : 'text-emerald-300 border-emerald-400/40 bg-emerald-950/40';
}

function refreshAchievementUI() {
    const unlockedCount = ACHIEVEMENT_DEFINITIONS.filter(({ id }) => achievementData.unlocked[id]).length;
    const summary = `${unlockedCount}/${ACHIEVEMENT_DEFINITIONS.length}`;
    const menuButton = document.getElementById('achievement-open-btn');
    const winButton = document.getElementById('win-achievements-btn');
    const countEl = document.getElementById('achievement-count');
    if (menuButton) menuButton.textContent = `ACHIEVEMENTS // ${summary}`;
    if (winButton) winButton.textContent = `CAREER ACHIEVEMENTS // ${summary}`;
    if (countEl) countEl.textContent = `${summary} ACHIEVEMENTS`;

    const list = document.getElementById('achievement-list');
    if (!list) return;
    list.replaceChildren();

    ACHIEVEMENT_DEFINITIONS.forEach((achievement) => {
        const unlockedAt = achievementData.unlocked[achievement.id];
        const progress = Math.min(achievement.target, achievementData.stats[achievement.stat] || 0);
        const percent = Math.round(progress / achievement.target * 100);
        const card = document.createElement('article');
        card.className = `rounded-lg border p-2.5 ${unlockedAt ? 'border-emerald-500/40 bg-emerald-950/25' : 'border-slate-700 bg-slate-900/75'}`;

        const heading = document.createElement('div');
        heading.className = 'flex items-start justify-between gap-2';
        const title = document.createElement('div');
        title.className = `text-[11px] font-bold ${unlockedAt ? 'text-white' : 'text-slate-300'}`;
        title.textContent = `${unlockedAt ? '✓ ' : '◇ '}${achievement.name}`;
        const tier = document.createElement('span');
        tier.className = `rounded border px-1.5 py-0.5 text-[8px] font-mono-tech font-bold ${getAchievementTierClass(achievement.tier)}`;
        tier.textContent = achievement.tier;
        heading.append(title, tier);

        const description = document.createElement('p');
        description.className = 'mt-1 text-[9px] leading-snug text-slate-400';
        description.textContent = achievement.description;

        const progressRow = document.createElement('div');
        progressRow.className = 'mt-1.5 flex items-center justify-between gap-2 text-[8px] font-mono-tech text-slate-400';
        const progressText = document.createElement('span');
        progressText.textContent = unlockedAt
            ? `UNLOCKED ${new Date(unlockedAt).toLocaleDateString()}`
            : `PROGRESS ${progress}/${achievement.target}`;
        const state = document.createElement('span');
        state.className = unlockedAt ? 'text-emerald-300' : 'text-slate-500';
        state.textContent = unlockedAt ? 'EARNED' : 'LOCKED';
        progressRow.append(progressText, state);

        const bar = document.createElement('div');
        bar.className = 'mt-1 h-1 overflow-hidden rounded bg-slate-950';
        const fill = document.createElement('div');
        fill.className = `h-full ${unlockedAt ? 'bg-emerald-400' : 'bg-cyan-500'}`;
        fill.style.width = `${percent}%`;
        bar.append(fill);
        card.append(heading, description, progressRow, bar);
        list.append(card);
    });
}

function openAchievementScreen() {
    refreshAchievementUI();
    const screen = document.getElementById('achievement-screen');
    if (!screen) return;
    screen.classList.remove('hidden');
    screen.classList.add('flex');
    screen.setAttribute('aria-hidden', 'false');
    document.getElementById('achievement-close-btn')?.focus();
}

function closeAchievementScreen() {
    const screen = document.getElementById('achievement-screen');
    if (!screen) return;
    screen.classList.add('hidden');
    screen.classList.remove('flex');
    screen.setAttribute('aria-hidden', 'true');
}

function showNextAchievementToast() {
    if (achievementToastActive || !achievementToastQueue.length) return;
    const toast = document.getElementById('achievement-toast');
    const title = document.getElementById('achievement-toast-title');
    const detail = document.getElementById('achievement-toast-detail');
    if (!toast || !title || !detail) return;

    const achievement = achievementToastQueue.shift();
    achievementToastActive = true;
    title.textContent = `ACHIEVEMENT UNLOCKED // ${achievement.tier}`;
    detail.textContent = achievement.name;
    toast.classList.remove('hidden');
    window.setTimeout(() => {
        toast.classList.add('hidden');
        achievementToastActive = false;
        showNextAchievementToast();
    }, 3500);
}

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !document.getElementById('achievement-screen')?.classList.contains('hidden')) {
        closeAchievementScreen();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    refreshAchievementUI();
});
