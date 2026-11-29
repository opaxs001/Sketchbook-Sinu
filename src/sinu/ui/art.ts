/** Ilustraciones vectoriales propias (sin imágenes externas). */
import { s } from '../core/dom';

/** SINU-01: dron asistente con anillo de trenza zenú. */
export function sinuAvatar(cls = ''): SVGElement
{
	const el = s('svg', { viewBox: '0 0 200 200', class: cls, role: 'img', 'aria-label': 'SINU-01, asistente de aprendizaje' });
	el.innerHTML = `
	<defs>
		<radialGradient id="sbody" cx="40%" cy="35%" r="70%">
			<stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#ead9b8"/><stop offset="1" stop-color="#c9b48c"/>
		</radialGradient>
		<radialGradient id="seye" cx="50%" cy="45%" r="55%">
			<stop offset="0" stop-color="#bff7f0"/><stop offset=".45" stop-color="#3fd0c4"/><stop offset="1" stop-color="#0d5a5c"/>
		</radialGradient>
		<pattern id="strenza" width="14" height="14" patternUnits="userSpaceOnUse">
			<rect width="14" height="14" fill="#f4ecda"/>
			<path d="M0 7 L7 0 L14 7 L7 14Z" fill="#1f1a14"/>
		</pattern>
	</defs>
	<ellipse cx="100" cy="188" rx="46" ry="7" fill="#000" opacity=".18"/>
	<g>
		<line x1="52" y1="62" x2="34" y2="40" stroke="#1f1a14" stroke-width="5" stroke-linecap="round"/>
		<line x1="148" y1="62" x2="166" y2="40" stroke="#1f1a14" stroke-width="5" stroke-linecap="round"/>
		<ellipse cx="34" cy="38" rx="24" ry="5" fill="#1f1a14" opacity=".85"><animateTransform attributeName="transform" type="scale" values="1 1;.3 1;1 1" dur=".18s" repeatCount="indefinite" additive="sum"/></ellipse>
		<ellipse cx="166" cy="38" rx="24" ry="5" fill="#1f1a14" opacity=".85"/>
	</g>
	<circle cx="100" cy="104" r="62" fill="url(#sbody)" stroke="#1f1a14" stroke-width="5"/>
	<path d="M41 112 Q100 140 159 112 L157 124 Q100 152 43 124Z" fill="url(#strenza)" stroke="#1f1a14" stroke-width="3"/>
	<rect x="58" y="70" width="84" height="44" rx="22" fill="#0b1d20" stroke="#1f1a14" stroke-width="4"/>
	<g class="eye-blink">
		<circle cx="100" cy="92" r="15" fill="url(#seye)"/>
		<circle cx="95" cy="87" r="4.5" fill="#fff" opacity=".9"/>
	</g>
	<circle cx="100" cy="168" r="6" fill="#e9a23b" stroke="#1f1a14" stroke-width="3"/>
	`;
	return el;
}

/** Paisaje del menú: atardecer sobre el Sinú, con palafito, ceibas y garzas. */
export function landscape(): SVGElement
{
	const el = s('svg', { class: 'landscape', viewBox: '0 0 1600 900', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
	el.innerHTML = `
	<defs>
		<linearGradient id="lsky" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#0d2f36"/><stop offset=".45" stop-color="#2b5b5b"/>
			<stop offset=".72" stop-color="#d98f4a"/><stop offset=".86" stop-color="#f2c46b"/><stop offset="1" stop-color="#f6d58e"/>
		</linearGradient>
		<radialGradient id="lsun" cx="50%" cy="50%" r="50%">
			<stop offset="0" stop-color="#fff4cf"/><stop offset=".35" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#f2a33b" stop-opacity="0"/>
		</radialGradient>
		<linearGradient id="lriver" x1="0" y1="0" x2="0" y2="1">
			<stop offset="0" stop-color="#e9b86a"/><stop offset=".25" stop-color="#7d8f72"/><stop offset="1" stop-color="#1e4f52"/>
		</linearGradient>
		<linearGradient id="lfade" x1="0" y1="0" x2="1" y2="0">
			<stop offset="0" stop-color="#071518" stop-opacity=".88"/><stop offset=".45" stop-color="#071518" stop-opacity=".35"/><stop offset="1" stop-color="#071518" stop-opacity="0"/>
		</linearGradient>
	</defs>
	<rect width="1600" height="900" fill="url(#lsky)"/>
	<circle class="sunglow" cx="1120" cy="560" r="260" fill="url(#lsun)"/>
	<circle cx="1120" cy="560" r="62" fill="#fff1c4"/>
	<path d="M0 560 Q180 500 360 540 T760 520 T1180 545 T1600 515 V900 H0Z" fill="#3e6a62" opacity=".55"/>
	<path d="M0 600 Q220 545 430 590 T880 575 T1290 600 T1600 570 V900 H0Z" fill="#294f4b"/>
	<path d="M0 650 Q260 610 520 640 T1040 630 T1600 640 V900 H0Z" fill="#1d3d39"/>
	<path d="M560 900 C700 780 980 740 1010 650 C1030 615 1100 600 1180 598 C1100 610 1060 640 1060 660 C1050 760 860 820 820 900Z" fill="url(#lriver)"/>
	<g stroke="#ffe7b0" stroke-width="3" stroke-linecap="round" fill="none" opacity=".55">
		<path class="shimmer" d="M720 860 C820 800 940 760 990 700" stroke-dasharray="40 200"/>
		<path class="shimmer" d="M780 880 C880 820 990 770 1030 690" stroke-dasharray="25 215" style="animation-delay:-2s"/>
		<path class="shimmer" d="M1040 640 C1070 620 1110 610 1160 604" stroke-dasharray="18 222" style="animation-delay:-4s"/>
	</g>
	<g fill="#0e2622">
		<path d="M1210 650 h120 l-60 -46z"/><rect x="1222" y="650" width="96" height="34"/>
		<rect x="1226" y="684" width="6" height="40"/><rect x="1260" y="684" width="6" height="40"/><rect x="1306" y="684" width="6" height="40"/>
		<rect x="1180" y="704" width="160" height="5"/>
	</g>
	<g fill="#0b201d">
		<rect x="300" y="560" width="12" height="130"/>
		<ellipse cx="306" cy="560" rx="120" ry="34"/><ellipse cx="250" cy="580" rx="70" ry="22"/><ellipse cx="368" cy="584" rx="76" ry="22"/>
		<rect x="1450" y="575" width="9" height="110"/>
		<ellipse cx="1454" cy="572" rx="86" ry="26"/><ellipse cx="1410" cy="590" rx="50" ry="16"/>
		<path d="M140 700 q6 -60 4 -120 q-30 10 -48 -6 q30 0 46 -10 q-36 -16 -42 -36 q30 18 50 22 q-6 -30 6 -48 q8 30 4 52 q24 -14 50 -12 q-28 14 -50 30 q30 0 48 18 q-30 -2 -48 -2 q4 60 0 112z"/>
	</g>
	<g fill="none" stroke="#fff6dd" stroke-width="3" stroke-linecap="round">
		<path class="bird" d="M300 300 q12 -10 24 0 q12 -10 24 0"/>
		<path class="bird b2" d="M200 360 q9 -8 18 0 q9 -8 18 0"/>
		<path class="bird" style="animation-delay:-5s" d="M120 250 q10 -9 20 0 q10 -9 20 0"/>
	</g>
	<path d="M0 760 Q300 720 600 770 T1600 760 V900 H0Z" fill="#0a1a18"/>
	<rect width="1600" height="900" fill="url(#lfade)"/>
	`;
	return el;
}

/** Medalla de actividad completada. */
export function medal(color = '#e9a23b'): SVGElement
{
	const el = s('svg', { viewBox: '0 0 100 100', class: 'medal', 'aria-hidden': 'true' });
	el.innerHTML = `
	<path d="M30 6 L44 40 L36 44 L22 10Z" fill="#1e6b6f"/><path d="M70 6 L56 40 L64 44 L78 10Z" fill="#b4442f"/>
	<circle cx="50" cy="62" r="30" fill="${color}" stroke="#1f1a14" stroke-width="4"/>
	<circle cx="50" cy="62" r="21" fill="none" stroke="#1f1a14" stroke-width="2" stroke-dasharray="4 4"/>
	<path d="M38 63 l8 8 l16 -18" fill="none" stroke="#1f1a14" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
	return el;
}

export function progressRing(pct: number, size = 54, color = '#e9a23b', track = 'rgba(255,255,255,.15)'): SVGElement
{
	const r = size / 2 - 4, c = 2 * Math.PI * r;
	const el = s('svg', { class: 'ring', width: size, height: size, viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' });
	el.innerHTML = `<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${track}" stroke-width="5"/>
	<circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"
	 stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0, Math.min(1, pct)))}" transform="rotate(-90 ${size / 2} ${size / 2})"/>`;
	return el;
}

/** Íconos de estación (para el mapa 2D y las tarjetas). */
export function stationGlyph(icon: string): string
{
	switch (icon)
	{
		case 'house': return '<path d="M-9 2 L0 -8 L9 2 Z" /><rect x="-7" y="2" width="14" height="7"/><path d="M-6 9v4M6 9v4M0 9v4" stroke-width="1.6"/>';
		case 'dock': return '<rect x="-10" y="-2" width="20" height="4"/><path d="M-7 2v7M0 2v7M7 2v7"/><path d="M-3 -10 v8 M-3 -10 h8 v5 h-8"/>';
		case 'bridge': return '<path d="M-11 3 h22 M-11 3 q11 -12 22 0 M-6 3 v-5 M0 3 v-7 M6 3 v-5"/>';
		case 'flask': return '<path d="M-3 -10 h6 M-2 -10 v6 l-6 12 h16 l-6 -12 v-6"/><path d="M-5 4 h10"/>';
		case 'tower': return '<path d="M-6 11 L0 -11 L6 11 M-4 4 h8 M-2 -3 h4"/><circle cx="0" cy="-11" r="2"/>';
		case 'eye': return '<path d="M-11 0 q11 -10 22 0 q-11 10 -22 0z"/><circle cx="0" cy="0" r="3.2"/>';
		case 'dome': return '<path d="M-10 6 a10 10 0 0 1 20 0 z"/><rect x="-11" y="6" width="22" height="4"/><path d="M2 -2 l7 -7"/>';
		case 'book': return '<path d="M-10 -6 q5 -3 10 0 q5 -3 10 0 v13 q-5 -3 -10 0 q-5 -3 -10 0z"/><path d="M0 -6 v13"/>';
		default: return '<circle r="6"/>';
	}
}
