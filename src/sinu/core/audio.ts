/**
 * Audio procedimental con Web Audio API: ambiente ribereño (agua, viento, aves e insectos)
 * y efectos de interfaz. No usa archivos externos (sin problemas de licencia y sin peso de descarga).
 */
import { Settings } from './settings';

export type Sfx = 'click' | 'open' | 'close' | 'correct' | 'wrong' | 'unlock' | 'complete' | 'splash' | 'repair' | 'hint' | 'step' | 'whoosh' | 'pop';

export class AudioEngine
{
	private ctx: AudioContext | null = null;
	private master: GainNode;
	private ambientBus: GainNode;
	private sfxBus: GainNode;
	private noiseBuffer: AudioBuffer;
	private ambientStarted = false;
	private birdTimer: any = null;
	private settings: Settings;
	private riverGain: GainNode;
	private riverFilter: BiquadFilterNode;
	public muted = false;

	constructor(settings: Settings)
	{
		this.settings = settings;
	}

	/** Debe llamarse desde un gesto del usuario (requisito de los navegadores). */
	public unlock(): void
	{
		if (this.ctx)
		{
			if (this.ctx.state === 'suspended') this.ctx.resume();
			return;
		}
		const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
		if (!AC) return;
		this.ctx = new AC();
		this.master = this.ctx.createGain();
		this.master.connect(this.ctx.destination);
		this.ambientBus = this.ctx.createGain();
		this.ambientBus.connect(this.master);
		this.sfxBus = this.ctx.createGain();
		this.sfxBus.connect(this.master);
		this.noiseBuffer = this.makeNoise();
		this.applyVolumes();
	}

	public applyVolumes(): void
	{
		if (!this.ctx) return;
		const st = this.settings;
		const t = this.ctx.currentTime;
		this.master.gain.setTargetAtTime(this.muted ? 0 : st.masterVolume, t, 0.05);
		this.ambientBus.gain.setTargetAtTime(st.ambientVolume * 0.5, t, 0.1);
		this.sfxBus.gain.setTargetAtTime(st.sfxVolume * 0.7, t, 0.05);
	}

	public setMuted(m: boolean): void
	{
		this.muted = m;
		this.applyVolumes();
	}

	private makeNoise(): AudioBuffer
	{
		const len = this.ctx.sampleRate * 3;
		const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
		const d = buf.getChannelData(0);
		// Ruido rosa aproximado (filtro de Paul Kellet)
		let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
		for (let i = 0; i < len; i++)
		{
			const white = Math.random() * 2 - 1;
			b0 = 0.99886 * b0 + white * 0.0555179; b1 = 0.99332 * b1 + white * 0.0750759;
			b2 = 0.96900 * b2 + white * 0.1538520; b3 = 0.86650 * b3 + white * 0.3104856;
			b4 = 0.55000 * b4 + white * 0.5329522; b5 = -0.7616 * b5 - white * 0.0168980;
			d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
			b6 = white * 0.115926;
		}
		return buf;
	}

	/** Ambiente del río (agua corriendo + viento suave + aves esporádicas). */
	public startAmbient(): void
	{
		if (!this.ctx || this.ambientStarted) return;
		this.ambientStarted = true;
		const c = this.ctx;

		// Agua
		const water = c.createBufferSource();
		water.buffer = this.noiseBuffer; water.loop = true;
		this.riverFilter = c.createBiquadFilter();
		this.riverFilter.type = 'lowpass'; this.riverFilter.frequency.value = 520; this.riverFilter.Q.value = 0.6;
		this.riverGain = c.createGain(); this.riverGain.gain.value = 0.55;
		const lfo = c.createOscillator(); lfo.frequency.value = 0.13;
		const lfoGain = c.createGain(); lfoGain.gain.value = 160;
		lfo.connect(lfoGain); lfoGain.connect(this.riverFilter.frequency);
		water.connect(this.riverFilter); this.riverFilter.connect(this.riverGain); this.riverGain.connect(this.ambientBus);
		water.start(); lfo.start();

		// Viento
		const wind = c.createBufferSource();
		wind.buffer = this.noiseBuffer; wind.loop = true; wind.playbackRate.value = 0.5;
		const wf = c.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.4;
		const wg = c.createGain(); wg.gain.value = 0.08;
		const wl = c.createOscillator(); wl.frequency.value = 0.07;
		const wlg = c.createGain(); wlg.gain.value = 0.06;
		wl.connect(wlg); wlg.connect(wg.gain);
		wind.connect(wf); wf.connect(wg); wg.connect(this.ambientBus);
		wind.start(); wl.start();

		// Insectos (chicharras) muy suaves
		const bugs = c.createBufferSource();
		bugs.buffer = this.noiseBuffer; bugs.loop = true; bugs.playbackRate.value = 1.7;
		const bf = c.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 5200; bf.Q.value = 8;
		const bg = c.createGain(); bg.gain.value = 0.0;
		const am = c.createOscillator(); am.frequency.value = 23;
		const amg = c.createGain(); amg.gain.value = 0.035;
		am.connect(amg); amg.connect(bg.gain);
		bugs.connect(bf); bf.connect(bg); bg.connect(this.ambientBus);
		bugs.start(); am.start();

		const scheduleBird = () =>
		{
			this.birdTimer = setTimeout(() => { this.bird(); scheduleBird(); }, 3500 + Math.random() * 9000);
		};
		scheduleBird();
	}

	/** El nivel del agua (trazador) modifica levemente el sonido del río. */
	public setRiverIntensity(level01: number): void
	{
		if (!this.ctx || !this.riverGain) return;
		const t = this.ctx.currentTime;
		this.riverGain.gain.setTargetAtTime(0.35 + 0.5 * level01, t, 0.3);
	}

	private bird(): void
	{
		if (!this.ctx || this.muted) return;
		const c = this.ctx, t0 = c.currentTime;
		const notes = 2 + Math.floor(Math.random() * 4);
		const base = 2200 + Math.random() * 1600;
		const pan = c.createStereoPanner ? c.createStereoPanner() : null;
		if (pan) { pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.ambientBus); }
		for (let i = 0; i < notes; i++)
		{
			const o = c.createOscillator(); o.type = 'sine';
			const g = c.createGain();
			const st = t0 + i * (0.11 + Math.random() * 0.06);
			o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.25), st);
			o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.4), st + 0.07);
			g.gain.setValueAtTime(0.0001, st);
			g.gain.exponentialRampToValueAtTime(0.05, st + 0.015);
			g.gain.exponentialRampToValueAtTime(0.0001, st + 0.09);
			o.connect(g); g.connect(pan || this.ambientBus);
			o.start(st); o.stop(st + 0.12);
		}
	}

	private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.2, slideTo?: number): void
	{
		const c = this.ctx;
		const o = c.createOscillator(); o.type = type;
		const g = c.createGain();
		o.frequency.setValueAtTime(freq, start);
		if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
		g.gain.setValueAtTime(0.0001, start);
		g.gain.exponentialRampToValueAtTime(vol, start + 0.012);
		g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
		o.connect(g); g.connect(this.sfxBus);
		o.start(start); o.stop(start + dur + 0.02);
	}

	private noise(start: number, dur: number, freq: number, vol: number, type: BiquadFilterType = 'lowpass', sweepTo?: number): void
	{
		const c = this.ctx;
		const src = c.createBufferSource(); src.buffer = this.noiseBuffer;
		const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, start);
		if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, start + dur);
		const g = c.createGain();
		g.gain.setValueAtTime(vol, start);
		g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
		src.connect(f); f.connect(g); g.connect(this.sfxBus);
		src.start(start, Math.random() * 2); src.stop(start + dur + 0.05);
	}

	public play(name: Sfx): void
	{
		if (!this.ctx || this.muted) return;
		const t = this.ctx.currentTime + 0.005;
		switch (name)
		{
			case 'click': this.tone(880, t, 0.05, 'triangle', 0.08); break;
			case 'pop': this.tone(520, t, 0.08, 'sine', 0.12, 900); break;
			case 'open': this.noise(t, 0.25, 600, 0.12, 'bandpass', 2400); this.tone(392, t + 0.05, 0.18, 'sine', 0.06); break;
			case 'close': this.noise(t, 0.2, 2000, 0.08, 'bandpass', 500); break;
			case 'whoosh': this.noise(t, 0.4, 300, 0.15, 'bandpass', 3000); break;
			case 'correct':
				this.tone(659.25, t, 0.16, 'sine', 0.16);
				this.tone(830.6, t + 0.09, 0.18, 'sine', 0.14);
				this.tone(987.8, t + 0.18, 0.32, 'sine', 0.13);
				break;
			case 'wrong': this.tone(330, t, 0.14, 'triangle', 0.1); this.tone(262, t + 0.12, 0.2, 'triangle', 0.09); break;
			case 'hint': this.tone(740, t, 0.12, 'sine', 0.08); this.tone(988, t + 0.08, 0.16, 'sine', 0.07); break;
			case 'unlock':
				[523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.08, 0.5, 'sine', 0.1));
				break;
			case 'complete':
				[392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.07, 0.6, i % 2 ? 'triangle' : 'sine', 0.1));
				this.noise(t + 0.3, 0.6, 6000, 0.03, 'highpass');
				break;
			case 'splash': this.noise(t, 0.7, 3000, 0.35, 'lowpass', 200); this.noise(t + 0.05, 0.3, 800, 0.2, 'bandpass'); break;
			case 'repair': this.tone(180, t, 0.08, 'square', 0.08); this.noise(t, 0.08, 1200, 0.2, 'bandpass'); this.tone(240, t + 0.12, 0.08, 'square', 0.06); this.noise(t + 0.12, 0.08, 1400, 0.15, 'bandpass'); break;
			case 'step': this.noise(t, 0.05, 900, 0.05, 'lowpass'); break;
		}
	}
}
