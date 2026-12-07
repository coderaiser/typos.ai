// Benchmark: how well does the model pick the right candidate for
// genuinely ambiguous typos (entries in the `typos` dictionary with more
// than one possible correction)?
//
// Each case in dataset.json is a real dictionary entry (typo + all of its
// real candidate corrections, cross-checked against crate-ci/typos'
// words.csv) paired with a short, hand-written sentence whose context makes
// exactly one candidate the right answer.
//
// Usage: node bench/run.js [--json]
import {readFile} from 'node:fs/promises';
import process from 'node:process';
import {createEngine} from '../lib/engine/create.js';
import {DEFAULT_PREFIX} from '../lib/engine/score.js';
import {
    decide,
    DEFAULT_MIN_MARGIN,
} from '../lib/decide.js';
import {getCacheDir} from '../lib/cache.js';

const extractMargin = (row) => row.margin;
const isFiniteMargin = (margin) => Number.isFinite(margin);
const isSkip = (row) => row.skip;
const isDecidedCorrect = (row) => row.decided === row.expected;
const isCorrect = (row) => row.raw === row.expected;
const isNotSkip = (row) => !row.skip;
const pad = (str, len) => String(str).padEnd(len);
const round = (n) => Math.round(n * 100) / 100;

async function loadDataset() {
    const raw = await readFile(new URL('dataset.json', import.meta.url).pathname, 'utf8');
    return JSON.parse(raw);
}

async function main() {
    const asJson = process.argv.includes('--json');
    const prefix = process.env.BENCH_PREFIX || DEFAULT_PREFIX;
    const minMargin = Number(process.env.TYPOS_AI_MIN_MARGIN || DEFAULT_MIN_MARGIN);
    const dataset = await loadDataset();
    
    const engine = await createEngine({
        cacheDir: getCacheDir({
            env: process.env,
        }),
        env: process.env,
    });
    
    const rows = [];
    
    for (const {typo, corrections, text, expected} of dataset) {
        const event = {
            path: 'bench',
            line_num: 1,
            byte_offset: 0,
            typo,
            corrections,
        };
        
        const result = await engine.pick({
            event,
            file: text,
            prefix,
        });
        
        if (result.skip) {
            rows.push({
                typo,
                expected,
                raw: null,
                decided: null,
                margin: null,
                skip: result.skip,
            });
            continue;
        }
        
        const decision = decide({
            typo,
            picks: [result],
            minMargin,
        });
        
        rows.push({
            typo,
            expected,
            raw: result.output,
            decided: decision.skip ? null : decision.best,
            margin: decision.skip ? null : decision.margin,
            skip: decision.skip || null,
        });
    }
    
    await engine.dispose();
    
    const scored = rows.filter(isNotSkip);
    const rawCorrect = scored.filter(isCorrect);
    const decidedCorrect = scored.filter(isDecidedCorrect);
    const skipped = rows.filter(isSkip);
    
    const marginOf = (predicate) => scored
        .filter(predicate)
        .map(extractMargin)
        .filter(isFiniteMargin);
    
    const avg = (list) => list.length ? round(list.reduce((a, b) => a + b, 0) / list.length) : null;
    
    const summary = {
        prefix,
        total: dataset.length,
        scored: scored.length,
        skipped: skipped.length,
        rawAccuracy: round(rawCorrect.length / scored.length),
        decidedAccuracy: round(decidedCorrect.length / scored.length),
        avgMarginCorrect: avg(marginOf((row) => row.decided === row.expected)),
        avgMarginWrong: avg(marginOf((row) => row.decided !== null && row.decided !== row.expected)),
    };
    
    if (asJson) {
        console.log(JSON.stringify({
            summary,
            rows,
        }, null, 2));
        return;
    }
    
    console.log(pad('typo', 14), pad('expected', 14), pad('picked', 14), pad('margin', 8), 'status');
    console.log('-'.repeat(70));
    
    for (const row of rows) {
        const ok = row.decided === row.expected;
        const status = row.skip ? `skip (${row.skip})` : ok ? 'OK' : 'WRONG';
        
        console.log(pad(row.typo, 14), pad(row.expected, 14), pad(row.decided || row.raw || '-', 14), pad(row.margin == null ? '-' : round(row.margin), 8), status);
    }
    
    console.log('-'.repeat(70));
    
    if (prefix)
        console.log(`prefix: ${JSON.stringify(prefix)}`);
    
    console.log(`total: ${summary.total}, scored: ${summary.scored}, skipped (low confidence): ${summary.skipped}`);
    console.log(`raw pick accuracy (no margin threshold): ${(summary.rawAccuracy * 100).toFixed(1)}%`);
    console.log(`decided accuracy (with TYPOS_AI_MIN_MARGIN=${minMargin}): ${(summary.decidedAccuracy * 100).toFixed(1)}%`);
    console.log(`avg margin when correct: ${summary.avgMarginCorrect}, avg margin when wrong: ${summary.avgMarginWrong}`);
}

main().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
