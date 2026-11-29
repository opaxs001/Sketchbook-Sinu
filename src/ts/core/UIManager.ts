// Sketchbook v0.4 (MIT, © 2020 swift502), modificado para Sinú Quest: tolera la ausencia de los elementos de la interfaz original.
// UIManager (Sketchbook) — adaptado: tolera la ausencia de los elementos originales,
// ya que Sinú Quest dibuja su propia interfaz.
export class UIManager
{
	public static setUserInterfaceVisible(value: boolean): void
	{
		const el = document.getElementById('ui-container');
		if (el) el.style.display = value ? 'block' : 'none';
	}

	public static setLoadingScreenVisible(value: boolean): void
	{
		const el = document.getElementById('loading-screen');
		if (el) el.style.display = value ? 'flex' : 'none';
	}

	public static setFPSVisible(value: boolean): void
	{
		const stats = document.getElementById('statsBox');
		if (stats) stats.style.display = value ? 'block' : 'none';
		const gui = document.getElementById('dat-gui-container');
		if (gui) gui.style.top = value ? '48px' : '0px';
	}
}
