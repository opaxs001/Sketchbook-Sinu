/** Pantalla completa con alternativas para navegadores con restricciones (iOS Safari). */

export function fullscreenSupported(): boolean
{
	const d: any = document.documentElement;
	return !!(d.requestFullscreen || d.webkitRequestFullscreen || d.msRequestFullscreen);
}

export function isFullscreen(): boolean
{
	const d: any = document;
	return !!(d.fullscreenElement || d.webkitFullscreenElement || d.msFullscreenElement);
}

export function isStandalone(): boolean
{
	return window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
}

export async function toggleFullscreen(): Promise<'on' | 'off' | 'unsupported'>
{
	const d: any = document;
	const el: any = document.documentElement;
	try
	{
		if (isFullscreen())
		{
			if (d.exitFullscreen) await d.exitFullscreen();
			else if (d.webkitExitFullscreen) d.webkitExitFullscreen();
			return 'off';
		}
		if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
		else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
		else if (el.msRequestFullscreen) el.msRequestFullscreen();
		else return 'unsupported';
		// En móviles intenta fijar la orientación horizontal (si el navegador lo permite)
		try { const so: any = (screen as any).orientation; if (so && so.lock && window.innerWidth < 900) await so.lock('landscape'); } catch (e) { /* opcional */ }
		return 'on';
	}
	catch (e)
	{
		return 'unsupported';
	}
}

export function fullscreenHelpText(): string
{
	const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent);
	if (ios) return 'Tu navegador no permite pantalla completa. En Safari toca Compartir → «Agregar a pantalla de inicio» y abre Sinú Quest desde el ícono: se verá a pantalla completa.';
	return 'Tu navegador no permite pantalla completa en esta página. Puedes usar F11 en el computador o «Agregar a la pantalla de inicio» en el celular.';
}
