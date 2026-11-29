const path = require('path');
const fs = require('fs');
const webpack = require('webpack');
const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');

// Copia el contenido de /public a /dist (index.html, modelos glb, manifiesto, iconos).
class CopyPublicPlugin {
    apply(compiler) {
        compiler.hooks.afterEmit.tap('CopyPublicPlugin', () => {
            const src = path.resolve(__dirname, 'public');
            const dst = path.resolve(__dirname, 'dist');
            fs.cpSync(src, dst, { recursive: true });
        });
    }
}

module.exports = merge(common, {
    mode: 'production',
    devtool: false,
    plugins: [
        new webpack.BannerPlugin({
            banner:
`Sinú Quest — La ruta de los datos (c) Acosprimi Polo Romero, Universidad de Córdoba.
Motor: Sketchbook 0.4 (https://github.com/swift502/Sketchbook) MIT (c) swift502.
Built on three.js (https://github.com/mrdoob/three.js) MIT and cannon.js (https://github.com/schteppe/cannon.js) MIT.`,
        }),
        new CopyPublicPlugin()
    ]
});
