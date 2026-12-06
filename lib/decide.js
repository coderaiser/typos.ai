const extractScore = ({score}) => score;

// Raised from 1 to 3 after bench/ showed margin 1 let confidently wrong picks
// through (the "install*" family in particular): with the default prefix
// (see DEFAULT_PREFIX in ../engine/score.js) those drop to a margin around
// 1-4, so 3 turns most of them into a safe skip instead of a silent bad fix.
export const DEFAULT_MIN_MARGIN = 3;

const lower = (a) => a.toLowerCase();

// Pool the evidence of all occurrences of one typo: the log-likelihood gap of
// every candidate to the best one on each line is summed, plus a small prior
// for candidates that are already used in the code base.
export function decide({typo, picks, counts = {}, minMargin = DEFAULT_MIN_MARGIN}) {
    const total = new Map();
    const original = lower(typo);
    
    for (const {scores} of picks) {
        const top = Math.max(...scores.map(extractScore));
        
        for (const {correction, score} of scores) {
            const key = lower(correction);
            
            total.set(key, (total.get(key) || 0) + score - top);
        }
    }
    
    for (const [key, value] of total) {
        if (key !== original)
            total.set(key, value + Math.log1p(counts[key] || 0));
    }
    
    const [[best, score], second] = Array
        .from(total)
        .sort((a, b) => b[1] - a[1]);
    
    const margin = second ? score - second[1] : Infinity;
    
    if (margin < minMargin)
        return {
            skip: `low confidence (margin ${margin.toFixed(1)})`,
        };
    
    return {
        best,
        keep: best === original,
        margin,
    };
}
