import {run} from 'madrun';
import info from './package.json' with {
    type: 'json',
};

const env = {
    SUPERC8_RESPONSIVE: 1,
};

const parseVersion = (a) => a
    .split('.')
    .at(0);

export default {
    'test': () => `tape 'lib/**/*.spec.js' 'test/*.js'`,
    'bench': () => 'node bench/run.js',
    'bench:json': () => 'node bench/run.js --json',
    'watch:test': async () => `nodemon -w packages -w test -x "${await run('test')}"`,
    'lint': () => `putout .`,
    'lint:ai': () => 'ningen .',
    'fresh:lint': () => run('lint', '--fresh'),
    'lint:fresh': () => run('lint', '--fresh'),
    'fix:lint': () => run('lint', '--fix'),
    'fix:lint:ai': () => run('lint:ai', '--fix'),
    'coverage:c8': async () => [env, `c8 ${await run('test')}`],
    'coverage': async () => [env, `escover "${await run('test')}"`],
    'report': () => 'c8 report --reporter=lcov',
    'wisdom:done': () => {
        const version = parseVersion(info.version);
        return `git tag -f v${version} && git push origin v${version} -f`;
    },
};
