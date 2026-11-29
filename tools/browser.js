/**
 * Lanza Chromium sin interfaz con WebGL por software (SwiftShader) para las pruebas.
 * Usa puppeteer-core + @sparticuz/chromium (devDependencies). Si existe la variable
 * CHROME_PATH se usa ese navegador local en su lugar.
 */
const fs = require('fs');
const path = require('path');

async function launch(opts = {})
{
	const puppeteer = require('puppeteer-core');
	const extra = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'];
	if (process.env.CHROME_PATH)
	{
		return puppeteer.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--no-sandbox', ...extra], ...opts });
	}
	const chromium = require('@sparticuz/chromium');
	const exe = await chromium.executablePath();
	// Bibliotecas del sistema empaquetadas (libnss3, etc.) para entornos mínimos.
	const al = path.join(path.dirname(require.resolve('@sparticuz/chromium/package.json')), 'bin', 'al2023.tar.br');
	if (fs.existsSync(al) && !fs.existsSync('/tmp/al2023/lib'))
	{
		const lambdafs = require('@sparticuz/chromium/build/lambdafs.js').default;
		await lambdafs.inflate(al);
	}
	process.env.LD_LIBRARY_PATH = ['/tmp/al2023/lib', '/tmp', process.env.LD_LIBRARY_PATH || ''].join(':');
	return puppeteer.launch({ executablePath: exe, headless: true, args: [...chromium.args.filter((a) => !/--single-process/.test(a)), ...extra], defaultViewport: { width: 1280, height: 800 }, ...opts });
}

module.exports = { launch };
