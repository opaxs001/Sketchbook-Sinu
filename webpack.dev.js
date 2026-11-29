const path = require('path');
const { merge } = require('webpack-merge');
const common = require('./webpack.common.js');

module.exports = merge(common, {
    mode: 'development',
    devtool: 'eval-cheap-module-source-map',
    devServer: {
        host: '0.0.0.0',
        port: 8080,
        allowedHosts: 'all',
        hot: false,
        liveReload: false,
        client: { overlay: { errors: true, warnings: false } },
        static: [{ directory: path.resolve(__dirname, 'public') }],
        headers: { 'Cache-Control': 'no-store' }
    },
});
