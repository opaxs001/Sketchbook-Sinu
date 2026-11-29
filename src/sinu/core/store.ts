/**
 * Persistencia de partidas en localStorage.
 * El modo desarrollador usa un espacio de nombres separado: sus resultados
 * nunca se mezclan con el progreso académico normal.
 */
import { Profile, newProfile } from '../game/progress';

interface SaveFile { version: 2; profiles: { [id: string]: Profile }; lastProfileId?: string; }

export class Store
{
	public readonly key: string;
	public readonly dev: boolean;
	private data: SaveFile;
	private timer: any = null;
	private memoryOnly = false;

	constructor(dev: boolean)
	{
		this.dev = dev;
		this.key = dev ? 'sinuquest.dev.v2' : 'sinuquest.save.v2';
		this.data = { version: 2, profiles: {} };
		try
		{
			const raw = localStorage.getItem(this.key);
			if (raw)
			{
				const parsed = JSON.parse(raw);
				if (parsed && parsed.profiles) this.data = parsed;
			}
		}
		catch (e)
		{
			this.memoryOnly = true;
		}
	}

	public get persistent(): boolean { return !this.memoryOnly; }

	public profiles(): Profile[]
	{
		return Object.keys(this.data.profiles).map((k) => this.data.profiles[k]).sort((a, b) => b.updatedAt - a.updatedAt);
	}

	public get(id: string): Profile | undefined { return this.data.profiles[id]; }

	public last(): Profile | undefined
	{
		return this.data.lastProfileId ? this.data.profiles[this.data.lastProfileId] : this.profiles()[0];
	}

	public create(name: string, group: string): Profile
	{
		const p = newProfile(name, group, this.dev);
		this.data.profiles[p.id] = p;
		this.data.lastProfileId = p.id;
		this.flush();
		return p;
	}

	public setLast(id: string): void
	{
		this.data.lastProfileId = id;
		this.save();
	}

	public remove(id: string): void
	{
		delete this.data.profiles[id];
		if (this.data.lastProfileId === id) this.data.lastProfileId = undefined;
		this.flush();
	}

	/** Guardado diferido (agrupa cambios frecuentes). */
	public save(): void
	{
		if (this.timer) return;
		this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 400);
	}

	public flush(): void
	{
		if (this.timer) { clearTimeout(this.timer); this.timer = null; }
		if (this.memoryOnly) return;
		try { localStorage.setItem(this.key, JSON.stringify(this.data)); }
		catch (e) { console.warn('No se pudo guardar la partida', e); }
	}

	public exportProfile(id: string): string
	{
		return JSON.stringify({ app: 'sinu-quest', version: 2, exportedAt: new Date().toISOString(), profile: this.data.profiles[id] }, null, 2);
	}

	public importProfile(text: string): Profile
	{
		const obj = JSON.parse(text);
		const p: Profile = obj && obj.profile ? obj.profile : obj;
		if (!p || !p.id || !p.activities) throw new Error('Archivo no válido');
		if (p.dev && !this.dev) throw new Error('Esta partida es del modo desarrollador y no puede mezclarse con el progreso académico.');
		this.data.profiles[p.id] = p;
		this.data.lastProfileId = p.id;
		this.flush();
		return p;
	}

	public resetAll(): void
	{
		this.data = { version: 2, profiles: {} };
		this.flush();
	}
}
