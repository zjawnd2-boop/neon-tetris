class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmNode = null;
    this.bgmPlaying = false;
    this.schedulerTimerId = null;
    
    // BGM properties
    this.tempo = 124; // BPM
    this.noteLength = 60 / this.tempo / 2; // Eighth note duration
    this.currentStep = 0;
    this.nextNoteTime = 0.0;
    this.scheduleAheadTime = 0.1; // How far ahead to schedule audio (seconds)
    this.lookahead = 25.0; // How frequently to call scheduling function (milliseconds)

    // A simple, catchy cyberpunk minor-key synth loop
    // Bassline (steps 0-15) and Lead melody (steps 0-31)
    // Notes: [freq, type, duration_ratio, volume] (null for rest)
    this.bassPattern = [
      'A2', 'A2', 'E2', 'A2', 'G2', 'G2', 'D2', 'G2',
      'F2', 'F2', 'C2', 'F2', 'E2', 'E2', 'B1', 'E2'
    ];
    
    this.melodyPattern = [
      'A4', null, 'C5', 'E5', 'D5', null, 'B4', null,
      'G4', null, 'B4', 'D5', 'C5', 'B4', 'A4', null,
      'E5', null, 'D5', null, 'C5', 'B4', 'A4', null,
      'B4', null, 'C5', 'B4', 'A4', 'G#4', 'A4', null
    ];

    this.noteFreqMap = {
      'B1': 61.74,
      'C2': 65.41, 'D2': 73.42, 'E2': 82.41, 'F2': 87.31, 'G2': 98.00, 'A2': 110.00, 'B2': 123.47,
      'G4': 392.00, 'G#4': 415.30, 'A4': 440.00, 'B4': 493.88, 'C5': 523.25, 'D5': 587.33, 'E5': 659.25
    };
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API is not supported in this browser.");
    }
  }

  // Set mute state
  setMute(isMuted) {
    this.muted = isMuted;
    if (this.muted) {
      this.stopBGM();
    } else if (this.ctx && !this.bgmPlaying && this.ctx.state === 'running') {
      this.startBGM();
    }
  }

  // Create sound utility
  createOscillator(type, freq, duration, gainStart, gainEnd = 0.001) {
    if (!this.ctx || this.muted) return null;
    
    // Resume context if suspended (browser security)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    
    gainNode.gain.setValueAtTime(gainStart, this.ctx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(gainEnd, this.ctx.currentTime + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    return { osc, gainNode };
  }

  // SFX: Move piece
  playMove() {
    this.init();
    const sound = this.createOscillator('triangle', 120, 0.08, 0.15);
    if (!sound) return;
    sound.osc.frequency.exponentialRampToValueAtTime(60, this.ctx.currentTime + 0.08);
    sound.osc.start();
    sound.osc.stop(this.ctx.currentTime + 0.08);
  }

  // SFX: Rotate piece
  playRotate() {
    this.init();
    const sound = this.createOscillator('triangle', 180, 0.1, 0.15);
    if (!sound) return;
    sound.osc.frequency.exponentialRampToValueAtTime(320, this.ctx.currentTime + 0.1);
    sound.osc.start();
    sound.osc.stop(this.ctx.currentTime + 0.1);
  }

  // SFX: Lock/Drop piece
  playDrop() {
    this.init();
    const sound = this.createOscillator('triangle', 90, 0.15, 0.25);
    if (!sound) return;
    sound.osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.15);
    sound.osc.start();
    sound.osc.stop(this.ctx.currentTime + 0.15);

    // Add a tiny noise-like snap using high-freq sine wave
    const snap = this.createOscillator('sine', 1500, 0.02, 0.08);
    if (snap) {
      snap.osc.start();
      snap.osc.stop(this.ctx.currentTime + 0.02);
    }
  }

  // SFX: Line Clear (scales frequency based on lines cleared)
  playLineClear(linesCount) {
    this.init();
    if (!this.ctx || this.muted) return;

    const baseNotes = [261.63, 329.63, 392.00, 523.25]; // C4, E4, G4, C5
    const now = this.ctx.currentTime;
    
    // Play an arpeggio
    let noteDelay = 0.06;
    let duration = 0.25;
    
    // Tetris (4 lines) gets an awesome major-seventh high energy sweep!
    if (linesCount === 4) {
      const tetrisNotes = [261.63, 329.63, 392.00, 493.88, 523.25, 659.25, 783.99, 1046.50]; // C4->E5 arpeggio
      tetrisNotes.forEach((freq, idx) => {
        setTimeout(() => {
          if (this.muted) return;
          const note = this.createOscillator('sine', freq, 0.3, 0.12);
          if (note) {
            note.osc.start();
            note.osc.stop(this.ctx.currentTime + 0.3);
          }
        }, idx * 50);
      });
      
      // Add heavy bass sweep
      const bassSweep = this.createOscillator('sawtooth', 80, 0.4, 0.2);
      if (bassSweep) {
        bassSweep.osc.frequency.exponentialRampToValueAtTime(300, this.ctx.currentTime + 0.4);
        bassSweep.osc.start();
        bassSweep.osc.stop(this.ctx.currentTime + 0.4);
      }
    } else {
      // Single, Double, Triple line clears
      for (let i = 0; i < linesCount * 2; i++) {
        const noteIndex = i % baseNotes.length;
        const freq = baseNotes[noteIndex] * (1 + Math.floor(i / baseNotes.length) * 0.5);
        
        setTimeout(() => {
          if (this.muted) return;
          const note = this.createOscillator('triangle', freq, duration, 0.15);
          if (note) {
            note.osc.start();
            note.osc.stop(this.ctx.currentTime + duration);
          }
        }, i * noteDelay * 1000);
      }
    }
  }

  // SFX: Level Up fanfare
  playLevelUp() {
    this.init();
    if (!this.ctx || this.muted) return;

    const notes = [523.25, 659.25, 783.99, 1046.50, 783.99, 1046.50]; // C5, E5, G5, C6, G5, C6
    const timing = [0, 80, 160, 240, 360, 480];
    
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        if (this.muted) return;
        const note = this.createOscillator('square', freq, 0.2, 0.1);
        if (note) {
          note.osc.start();
          note.osc.stop(this.ctx.currentTime + 0.2);
        }
      }, timing[idx]);
    });
  }

  // SFX: Game Over
  playGameOver() {
    this.init();
    const sound = this.createOscillator('sawtooth', 150, 1.5, 0.3, 0.0001);
    if (!sound) return;
    sound.osc.frequency.exponentialRampToValueAtTime(35, this.ctx.currentTime + 1.4);
    sound.osc.start();
    sound.osc.stop(this.ctx.currentTime + 1.5);
    
    // Add sub-bass rumble
    const sub = this.createOscillator('sine', 60, 1.5, 0.3);
    if (sub) {
      sub.osc.frequency.exponentialRampToValueAtTime(10, this.ctx.currentTime + 1.4);
      sub.osc.start();
      sub.osc.stop(this.ctx.currentTime + 1.5);
    }
  }

  // Background Music Sequencer Loop
  startBGM() {
    this.init();
    if (!this.ctx || this.muted || this.bgmPlaying) return;
    
    this.bgmPlaying = true;
    this.nextNoteTime = this.ctx.currentTime;
    this.scheduler();
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.schedulerTimerId) {
      clearTimeout(this.schedulerTimerId);
      this.schedulerTimerId = null;
    }
  }

  scheduler() {
    if (!this.bgmPlaying || this.muted) return;

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      this.scheduleNote(this.currentStep, this.nextNoteTime);
      this.advanceNote();
    }
    
    this.schedulerTimerId = setTimeout(() => this.scheduler(), this.lookahead);
  }

  advanceNote() {
    this.currentStep = (this.currentStep + 1) % 32;
    this.nextNoteTime += this.noteLength;
  }

  scheduleNote(step, time) {
    if (this.muted) return;

    // 1. Play Bassline (every step, i.e., 8th note)
    const bassNoteName = this.bassPattern[step % 16];
    if (bassNoteName && this.noteFreqMap[bassNoteName]) {
      this.playSynthNote('triangle', this.noteFreqMap[bassNoteName], time, this.noteLength * 0.9, 0.07);
    }

    // 2. Play Melody line
    const melodyNoteName = this.melodyPattern[step];
    if (melodyNoteName && this.noteFreqMap[melodyNoteName]) {
      // Play melody with a bit of delay or decay
      this.playSynthNote('sine', this.noteFreqMap[melodyNoteName], time, this.noteLength * 1.5, 0.035);
    }

    // 3. Play high-hat ticking sound on odd steps for rhythm
    if (step % 4 === 2) {
      this.playNoiseTick(time, 0.008);
    }
  }

  playSynthNote(type, freq, startTime, duration, volume) {
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    
    gainNode.gain.setValueAtTime(volume, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }

  playNoiseTick(startTime, volume) {
    // Generate brief white-noise tick for hi-hat rhythm
    const bufferSize = this.ctx.sampleRate * 0.03; // 30ms duration
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const noiseNode = this.ctx.createBufferSource();
    noiseNode.buffer = buffer;
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(8000, startTime);
    
    const gainNode = this.ctx.createGain();
    gainNode.gain.setValueAtTime(volume, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.03);
    
    noiseNode.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);
    
    noiseNode.start(startTime);
    noiseNode.stop(startTime + 0.03);
  }
}

// Instantiate sound manager globally
const soundManager = new SoundManager();
window.soundManager = soundManager;
