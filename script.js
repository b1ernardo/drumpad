/**
 * Worship DrumPad - Core Logic
 */

// Registrar Service Worker para funcionamento Offline
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('SW registrado!', reg))
            .catch(err => console.log('Erro no SW:', err));
    });
}

class WorshipAudioEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.activePads = new Map(); // For sustaining worship pads
        this.isAudioStarted = false;

        // Frequências para os Pads (C, D, E, F, G, A, B)
        this.notes = {
            'C': 130.81,
            'D': 146.83,
            'E': 164.81,
            'F': 174.61,
            'G': 196.00,
            'A': 220.00,
            'B': 246.94
        };
    }

    async init() {
        if (this.ctx) return;
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.connect(this.ctx.destination);
        this.masterGain.gain.value = 0.7;
        this.isAudioStarted = true;
    }

    setMasterVolume(value) {
        if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(value, this.ctx.currentTime, 0.05);
        }
    }

    // --- Drum Synthesis ---

    playKick() {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

        gain.gain.setValueAtTime(1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.5);

        osc.start();
        osc.stop(this.ctx.currentTime + 0.5);
    }

    playSnare() {
        const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseBuffer.length; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const noiseSource = this.ctx.createBufferSource();
        noiseSource.buffer = noiseBuffer;

        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'highpass';
        noiseFilter.frequency.value = 1000;

        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(0.8, this.ctx.currentTime);
        noiseGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);

        // Snap component
        const osc = this.ctx.createOscillator();
        const oscGain = this.ctx.createGain();
        osc.frequency.setValueAtTime(180, this.ctx.currentTime);
        oscGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
        oscGain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);

        noiseSource.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.masterGain);

        osc.connect(oscGain);
        oscGain.connect(this.masterGain);

        noiseSource.start();
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playHiHat() {
        const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.1, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseBuffer.length; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 7000;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.05);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        source.start();
    }

    playCrash() {
        const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < noiseBuffer.length; i++) {
            output[i] = Math.random() * 2 - 1;
        }

        const source = this.ctx.createBufferSource();
        source.buffer = noiseBuffer;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 3000;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 1.5);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);

        source.start();
    }

    playTom(freq) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(freq / 2, this.ctx.currentTime + 0.4);
        gain.gain.setValueAtTime(0.8, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.4);
    }

    // --- Worship Pad Synthesis (Shimmer Style) ---

    toggleWorshipPad(key) {
        if (this.activePads.has(key)) {
            this.stopWorshipPad(key);
            return false;
        } else {
            // Stop other active pads with a fade
            this.activePads.forEach((_, activeKey) => this.stopWorshipPad(activeKey));
            this.startWorshipPad(key);
            return true;
        }
    }

    startWorshipPad(key) {
        const freq = this.notes[key];
        const nodes = [];
        const now = this.ctx.currentTime;

        // Main gain for the entire pad
        const padGain = this.ctx.createGain();
        padGain.gain.setValueAtTime(0, now);
        padGain.gain.linearRampToValueAtTime(0.45, now + 4); // Very smooth attack

        // Helper to keep code clean
        const createOsc = (type, f, g, detune = 0) => {
            const osc = this.ctx.createOscillator();
            osc.type = type;
            osc.frequency.setValueAtTime(f, now);
            osc.detune.setValueAtTime(detune, now);
            const gain = this.ctx.createGain();
            gain.gain.value = g;
            osc.connect(gain);
            gain.connect(padGain);
            osc.start();
            nodes.push(osc, gain);
            return osc;
        };

        // --- 1. Foundation: Thick Warmth ---
        createOsc('sine', freq / 2, 0.5); // Warm Sub
        createOsc('triangle', freq, 0.3); // Core Fundamental

        // --- 2. Keyboard Body: Lush Detuned Saws ---
        const sawDetunes = [-12, -5, 0, 5, 12];
        sawDetunes.forEach(d => {
            const osc = createOsc('sawtooth', freq, 0.1, d);

            // Subtle LFO for "Movement" (Chorus Effect)
            const lfo = this.ctx.createOscillator();
            const lfoGain = this.ctx.createGain();
            lfo.frequency.value = 0.1 + Math.random() * 0.1;
            lfoGain.gain.value = 8;
            lfo.connect(lfoGain);
            lfoGain.connect(osc.detune);
            lfo.start();
            nodes.push(lfo, lfoGain);
        });

        // Add a layer a fifth up (Power Chord feel)
        createOsc('triangle', freq * 1.5, 0.15, 8);

        // --- 3. Shimmer: Glassy Atmosphere ---
        const shimmerLayers = [2, 4]; // Octave and two-octaves up
        shimmerLayers.forEach(mult => {
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq * mult, now);

            const shimGain = this.ctx.createGain();
            shimGain.gain.setValueAtTime(0, now);
            shimGain.gain.linearRampToValueAtTime(0.08 / mult, now + 6); // Shimmer enters slower

            const sLfo = this.ctx.createOscillator();
            const sLfoGain = this.ctx.createGain();
            sLfo.frequency.value = 0.5 + Math.random();
            sLfoGain.gain.value = 0.03;
            sLfo.connect(sLfoGain);
            sLfoGain.connect(shimGain.gain);
            sLfo.start();

            osc.connect(shimGain);
            shimGain.connect(padGain);
            osc.start();
            nodes.push(osc, shimGain, sLfo, sLfoGain);
        });

        // --- 4. Tone Shaping: The "Worship" Filter ---
        const lpFilter = this.ctx.createBiquadFilter();
        lpFilter.type = 'lowpass';
        lpFilter.frequency.setValueAtTime(800, now);
        lpFilter.Q.value = 0.7;
        lpFilter.frequency.linearRampToValueAtTime(1500, now + 8);

        const fLfo = this.ctx.createOscillator();
        const fLfoGain = this.ctx.createGain();
        fLfo.frequency.value = 0.08;
        fLfoGain.gain.value = 300;
        fLfo.connect(fLfoGain);
        fLfoGain.connect(lpFilter.frequency);
        fLfo.start();

        padGain.connect(lpFilter);
        lpFilter.connect(this.masterGain);

        nodes.push(padGain, lpFilter, fLfo, fLfoGain);
        this.activePads.set(key, nodes);
    }

    stopWorshipPad(key) {
        const nodes = this.activePads.get(key);
        const now = this.ctx.currentTime;
        if (nodes) {
            const padGain = nodes.find(n => n instanceof GainNode);
            if (padGain) {
                padGain.gain.cancelScheduledValues(now);
                padGain.gain.setValueAtTime(padGain.gain.value, now);
                padGain.gain.linearRampToValueAtTime(0, now + 4); // Long release for atmosphere

                setTimeout(() => {
                    nodes.forEach(n => { if (n.stop) n.stop(); });
                }, 4500);
            }
            this.activePads.delete(key);
        }
    }
}

// --- UI Interaction ---

const engine = new WorshipAudioEngine();
const statusIndicator = document.getElementById('audio-status');
const volumeSlider = document.getElementById('master-volume');

statusIndicator.addEventListener('click', async () => {
    if (!engine.isAudioStarted) {
        await engine.init();
        statusIndicator.textContent = 'Audio On';
        statusIndicator.classList.add('active');
        if (engine.ctx.state === 'suspended') {
            await engine.ctx.resume();
        }
    } else {
        if (engine.ctx.state === 'running') {
            await engine.ctx.suspend();
            statusIndicator.textContent = 'Audio Off';
            statusIndicator.classList.remove('active');
        } else if (engine.ctx.state === 'suspended') {
            await engine.ctx.resume();
            statusIndicator.textContent = 'Audio On';
            statusIndicator.classList.add('active');
        }
    }
});

volumeSlider.addEventListener('input', (e) => {
    engine.setMasterVolume(parseFloat(e.target.value));
});

// Pad Handlers
document.querySelectorAll('.pad').forEach(pad => {
    pad.addEventListener('touchstart', (e) => {
        e.preventDefault();
        handlePadTrigger(pad);
    });

    pad.addEventListener('mousedown', (e) => {
        handlePadTrigger(pad);
    });
});

function handlePadTrigger(pad) {
    if (!engine.isAudioStarted) return;

    if (pad.classList.contains('drum-pad')) {
        const note = pad.dataset.note;
        pad.classList.add('active');
        setTimeout(() => pad.classList.remove('active'), 100);

        switch (note) {
            case 'kick': engine.playKick(); break;
            case 'snare': engine.playSnare(); break;
            case 'hihat': engine.playHiHat(); break;
            case 'crash': engine.playCrash(); break;
            case 'tom1': engine.playTom(200); break;
            case 'tom2': engine.playTom(150); break;
        }
    } else if (pad.classList.contains('worship-pad')) {
        const key = pad.dataset.key;
        const isActive = engine.toggleWorshipPad(key);

        // Update UI for all worship pads
        document.querySelectorAll('.worship-pad').forEach(p => p.classList.remove('active'));
        if (isActive) pad.classList.add('active');
    }
}
