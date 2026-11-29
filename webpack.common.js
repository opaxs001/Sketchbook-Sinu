const path = require('path');

module.exports = {
    entry: {
        sinuquest: './src/sinu/main.ts'
    },
    output: {
        filename: 'js/[name].js',
        chunkFilename: 'js/[name].chunk.js',
        path: path.resolve(__dirname, 'dist'),
        publicPath: 'auto',
        assetModuleFilename: 'assets/fonts/[name][ext]',
        clean: false
    },
    resolve: {
        alias: {
            cannon: path.resolve(__dirname, './src/lib/cannon/cannon.js')
        },
        extensions: ['.tsx', '.ts', '.js'],
    },
    module: {
        rules: [
            {
                test: /\.tsx?$/,
                use: { loader: 'ts-loader', options: { transpileOnly: false } },
                exclude: /node_modules/,
            },
            {
                test: /\.css$/,
                use: [
                    { loader: 'style-loader', options: { injectType: 'singletonStyleTag' } },
                    { loader: 'css-loader' },
                ]
            },
            {
                test: /\.(woff2?|ttf|eot)$/,
                type: 'asset/resource'
            }
        ]
    },
    performance: {
        hints: false
    }
};
