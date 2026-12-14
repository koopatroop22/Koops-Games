/**
 * ============================================================================
 * SHADOW PROTOCOL - 3D Tactical Stealth Facility
 * Required Level Main Objectives Unlocking Extraction Lift
 * + 10-Level Story + Outdoor Watchtower Maze + Lift-to-Lift Transitions
 * + Sub-Level Vent Ducts (-2.25m) + Multi-Sized Side Rooms + Active Perks
 * + Surrender Mechanic [G] + Lockpick Minigame + 3D Holographic Map [M]
 * ============================================================================
 */

// ============================================================================
// 1. PROCEDURAL AUDIO SYNTHESIZER (WEB AUDIO API)
// ============================================================================
class SoundSystem {
    constructor() {
        this.ctx = null;
        this.alarmInterval = null;
        this.bgm = new Audio('./Decals_Music/BGM.ogg');
        this.bgm.loop = true;
        this.bgm.volume = 0.32;
        this.bgm.preload = 'auto';
        this.bgm.addEventListener('error', () => console.error('Failed to load Shadow Protocol background music.'));
    }

    init() {
        try {
            if (!this.ctx) {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                if (AudioCtx) {
                    this.ctx = new AudioCtx();
                }
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        } catch (err) {
            void err;
        }
        if (this.bgm.paused) {
            this.bgm.play().catch((error) => {
                if (error.name !== 'NotAllowedError') {
                    console.error('Failed to start Shadow Protocol background music:', error);
                }
            });
        }
    }

    playMainObjectiveNode() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [440, 660, 880].forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(freq, now + idx * 0.06);
                gain.gain.setValueAtTime(0.12, now + idx * 0.06);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + idx * 0.06);
                osc.stop(now + idx * 0.06 + 0.17);
            });
        } catch (err) { void err; }
    }

    playLiftUnlockedFanfare() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.075);
                gain.gain.setValueAtTime(0.15, now + idx * 0.075);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.075 + 0.28);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + idx * 0.075);
                osc.stop(now + idx * 0.075 + 0.3);
            });
        } catch (err) { void err; }
    }

    playPerkUnlockedChord() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.065);
                gain.gain.setValueAtTime(0.13, now + idx * 0.065);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.24);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + idx * 0.065);
                osc.stop(now + idx * 0.065 + 0.25);
            });
        } catch (err) { void err; }
    }

    playSurrenderChime() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [620, 465].forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + idx * 0.09);
                gain.gain.setValueAtTime(0.14, now + idx * 0.09);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.16);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + idx * 0.09);
                osc.stop(now + idx * 0.09 + 0.17);
            });
        } catch (err) { void err; }
    }

    playVentHatchClimb(descending = true) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            for (let i = 0; i < 4; i++) {
                const t = now + i * 0.085;
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                const f0 = descending ? (210 - i * 24) : (120 + i * 26);
                osc.frequency.setValueAtTime(f0, t);
                osc.frequency.exponentialRampToValueAtTime(f0 * 0.72, t + 0.06);
                gain.gain.setValueAtTime(0.12, t);
                gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(t);
                osc.stop(t + 0.07);
            }
        } catch (err) { void err; }
    }

    playWaterEntrySplash() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const sampleCount = Math.floor(this.ctx.sampleRate * 0.42);
            const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
            const samples = buffer.getChannelData(0);
            for (let i = 0; i < sampleCount; i++) {
                const fade = 1 - i / sampleCount;
                samples[i] = (Math.random() * 2 - 1) * fade * fade;
            }
            const source = this.ctx.createBufferSource();
            const filter = this.ctx.createBiquadFilter();
            const gain = this.ctx.createGain();
            source.buffer = buffer;
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(1150, now);
            filter.frequency.exponentialRampToValueAtTime(320, now + 0.38);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(0.18, now + 0.035);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
            source.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            source.start(now);
            source.stop(now + 0.43);

            const glug = this.ctx.createOscillator();
            const glugGain = this.ctx.createGain();
            glug.type = 'sine';
            glug.frequency.setValueAtTime(190, now + 0.025);
            glug.frequency.exponentialRampToValueAtTime(68, now + 0.34);
            glugGain.gain.setValueAtTime(0.0001, now);
            glugGain.gain.exponentialRampToValueAtTime(0.11, now + 0.055);
            glugGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
            glug.connect(glugGain);
            glugGain.connect(this.ctx.destination);
            glug.start(now);
            glug.stop(now + 0.37);
        } catch (err) { void err; }
    }

    playHeartbeatThump(intensity = 0.7) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const vol = Math.max(0.05, Math.min(0.28, intensity * 0.25));

            [0, 0.17].forEach((offset, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                const startFreq = idx === 0 ? 66 : 54;
                osc.frequency.setValueAtTime(startFreq, now + offset);
                osc.frequency.exponentialRampToValueAtTime(25, now + offset + 0.13);

                const beatGain = idx === 0 ? vol : vol * 0.78;
                gain.gain.setValueAtTime(beatGain, now + offset);
                gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);

                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + offset);
                osc.stop(now + offset + 0.15);
            });
        } catch (err) {
            void err;
        }
    }

    playLockpickTick(pitchHz = 740) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(pitchHz, now);
            osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.62, now + 0.045);
            gain.gain.setValueAtTime(0.09, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.055);
        } catch (err) { void err; }
    }

    playLockpickTumblerSet() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [523.25, 783.99].forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.06);
                gain.gain.setValueAtTime(0.14, now + idx * 0.06);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.12);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + idx * 0.06);
                osc.stop(now + idx * 0.06 + 0.13);
            });
        } catch (err) { void err; }
    }

    playLockpickSnap() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(260, now);
            osc.frequency.exponentialRampToValueAtTime(58, now + 0.18);
            gain.gain.setValueAtTime(0.2, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.2);
        } catch (err) { void err; }
    }

    playHoloToggle(active = true) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(active ? 420 : 680, now);
            osc.frequency.exponentialRampToValueAtTime(active ? 860 : 320, now + 0.12);
            gain.gain.setValueAtTime(0.09, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.14);
        } catch (err) { void err; }
    }

    playTakedownImpact() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(165, now);
            osc.frequency.exponentialRampToValueAtTime(28, now + 0.22);
            gain.gain.setValueAtTime(0.36, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.24);
        } catch (err) { void err; }
    }

    playEnemyTakedownSequence() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [0, 0.28, 0.56].forEach((offset, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = idx === 2 ? 'sawtooth' : 'triangle';
                const f0 = idx === 0 ? 150 : idx === 1 ? 185 : 115;
                osc.frequency.setValueAtTime(f0, now + offset);
                osc.frequency.exponentialRampToValueAtTime(24, now + offset + 0.22);
                gain.gain.setValueAtTime(idx === 2 ? 0.38 : 0.24, now + offset);
                gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.24);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + offset);
                osc.stop(now + offset + 0.25);
            });
        } catch (err) { void err; }
    }

    playStunShot() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(1480, now);
            osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
            gain.gain.setValueAtTime(0.22, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.18);
        } catch (err) { void err; }
    }

    playStunArcHit() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [980, 1340, 740].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'square';
                osc.frequency.setValueAtTime(freq, now + i * 0.03);
                osc.frequency.exponentialRampToValueAtTime(190, now + i * 0.03 + 0.12);
                gain.gain.setValueAtTime(0.11, now + i * 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.13);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + i * 0.03);
                osc.stop(now + i * 0.03 + 0.14);
            });
        } catch (err) { void err; }
    }

    playFootstep(mode, isOutdoor = false, inVent = false) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();

            const vol = inVent ? 0.065 : (mode === 'sprint' ? 0.24 : mode === 'walk' ? 0.08 : 0.025);
            const baseFreq = inVent ? 105 : (isOutdoor ? 72 : 88);
            const freq = mode === 'sprint' ? baseFreq * 1.28 : mode === 'walk' ? baseFreq : baseFreq * 0.75;

            osc.type = inVent ? 'square' : (isOutdoor ? 'sine' : 'triangle');
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(28, now + 0.085);

            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(inVent ? 480 : (mode === 'sprint' ? (isOutdoor ? 290 : 420) : 210), now);

            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);

            osc.start(now);
            osc.stop(now + 0.09);
        } catch (err) { void err; }
    }

    playThrow() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(280, now);
            osc.frequency.exponentialRampToValueAtTime(620, now + 0.12);

            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.14);
        } catch (err) { void err; }
    }

    playDecoyImpact() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [1180, 1760, 2340].forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + idx * 0.045);
                osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + idx * 0.045 + 0.18);

                gain.gain.setValueAtTime(0.16, now + idx * 0.045);
                gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.19);

                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + idx * 0.045);
                osc.stop(now + idx * 0.045 + 0.2);
            });
        } catch (err) { void err; }
    }

    playSuspiciousChime() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(340, now);
            osc.frequency.linearRampToValueAtTime(480, now + 0.16);

            gain.gain.setValueAtTime(0.08, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.2);
        } catch (err) { void err; }
    }

    playDoorServo(opening = true) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(opening ? 140 : 210, now);
            osc.frequency.exponentialRampToValueAtTime(opening ? 250 : 110, now + 0.18);
            gain.gain.setValueAtTime(0.11, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.2);
        } catch (err) { void err; }
    }

    playCellBreakout() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(110, now);
            osc.frequency.exponentialRampToValueAtTime(320, now + 0.22);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        } catch (err) { void err; }
    }

    playLockerLatch(entering = true) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(entering ? 240 : 170, now);
            osc.frequency.exponentialRampToValueAtTime(entering ? 95 : 280, now + 0.14);
            gain.gain.setValueAtTime(0.14, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.16);
        } catch (err) { void err; }
    }

    playPickupChime() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [587.33, 880].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, now + i * 0.07);
                gain.gain.setValueAtTime(0.12, now + i * 0.07);
                gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.18);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + i * 0.07);
                osc.stop(now + i * 0.07 + 0.2);
            });
        } catch (err) { void err; }
    }

    playFlashlightClick() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'square';
            osc.frequency.setValueAtTime(920, now);
            osc.frequency.exponentialRampToValueAtTime(340, now + 0.04);
            gain.gain.setValueAtTime(0.09, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.05);
        } catch (err) { void err; }
    }

    playGunshot(dist = 5) {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const atten = Math.max(0.15, Math.min(1.0, 10 / Math.max(2, dist)));

            const bufferSize = Math.floor(this.ctx.sampleRate * 0.22);
            const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = buffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.045));
            }

            const noise = this.ctx.createBufferSource();
            noise.buffer = buffer;

            const filter = this.ctx.createBiquadFilter();
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(1100, now);
            filter.Q.setValueAtTime(0.8, now);

            const gain = this.ctx.createGain();
            gain.gain.setValueAtTime(0.45 * atten, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

            noise.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            noise.start(now);

            const punch = this.ctx.createOscillator();
            const punchGain = this.ctx.createGain();
            punch.type = 'triangle';
            punch.frequency.setValueAtTime(170, now);
            punch.frequency.exponentialRampToValueAtTime(32, now + 0.12);
            punchGain.gain.setValueAtTime(0.35 * atten, now);
            punchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
            punch.connect(punchGain);
            punchGain.connect(this.ctx.destination);
            punch.start(now);
            punch.stop(now + 0.14);
        } catch (err) { void err; }
    }

    playPlayerHit() {
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(130, now);
            osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
            gain.gain.setValueAtTime(0.28, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        } catch (err) { void err; }
    }

    setRaidAlarm(active) {
        if (active && !this.alarmInterval) {
            const triggerKlaxon = () => {
                if (!this.ctx || this.ctx.state !== 'running') return;
                try {
                    const now = this.ctx.currentTime;
                    const osc = this.ctx.createOscillator();
                    const gain = this.ctx.createGain();
                    osc.type = 'sawtooth';
                    osc.frequency.setValueAtTime(520, now);
                    osc.frequency.linearRampToValueAtTime(370, now + 0.45);
                    gain.gain.setValueAtTime(0.07, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
                    osc.connect(gain);
                    gain.connect(this.ctx.destination);
                    osc.start(now);
                    osc.stop(now + 0.5);
                } catch (err) { void err; }
            };
            triggerKlaxon();
            this.alarmInterval = setInterval(triggerKlaxon, 1150);
        } else if (!active && this.alarmInterval) {
            clearInterval(this.alarmInterval);
            this.alarmInterval = null;
        }
    }

    playDeathSound() {
        this.setRaidAlarm(false);
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(160, now);
            osc.frequency.exponentialRampToValueAtTime(28, now + 1.8);
            gain.gain.setValueAtTime(0.32, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 2.0);
        } catch (err) { void err; }
    }

    playWinSound() {
        this.setRaidAlarm(false);
        if (!this.ctx || this.ctx.state !== 'running') return;
        try {
            const now = this.ctx.currentTime;
            [440, 554.37, 659.25, 880].forEach((freq, i) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, now + i * 0.11);
                gain.gain.setValueAtTime(0.14, now + i * 0.11);
                gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.45);
                osc.connect(gain);
                gain.connect(this.ctx.destination);
                osc.start(now + i * 0.11);
                osc.stop(now + i * 0.11 + 0.48);
            });
        } catch (err) { void err; }
    }
}

const sound = new SoundSystem();
