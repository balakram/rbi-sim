// Default Phase II pattern for Officers in Grade 'B' (DR) – General.
// Based on the pattern reported for the 2025 and 2026 notifications. Verify against the
// latest official RBI notification; administrators can change every value in Admin → Exam pattern.
export const DEFAULT_PATTERN = {
  notification: '2026 (as reported)',
  negative: 0.25, // fraction of the question's marks deducted for a wrong objective answer
  interviewMarks: 75,
  papers: {
    ESI: {
      objective: { minutes: 30, questions: 30, oneMark: 10, twoMark: 20, marks: 50 },
      descriptive: { minutes: 90, shown: { 15: 3, 10: 3 }, attempt: { 15: 2, 10: 2 }, marks: 50, words: { 15: 500, 10: 300 } },
    },
    FM: {
      objective: { minutes: 30, questions: 30, oneMark: 10, twoMark: 20, marks: 50 },
      descriptive: { minutes: 90, shown: { 15: 3, 10: 3 }, attempt: { 15: 2, 10: 2 }, marks: 50, words: { 15: 500, 10: 300 } },
    },
    ENG: {
      descriptive: { minutes: 90, marks: 100, sections: [
        { qtype: 'essay', label: 'Essay', marks: 40, choose: 1, shown: 3 },
        { qtype: 'precis', label: 'Precis', marks: 30, choose: 1, shown: 1 },
        { qtype: 'rc', label: 'Reading comprehension', marks: 30, choose: 1, shown: 1 },
      ] },
    },
  },
};

export function mergePattern(over) {
  const out = structuredClone(DEFAULT_PATTERN);
  const deep = (a, b) => { for (const [k, v] of Object.entries(b || {})) { if (v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object') deep(a[k], v); else a[k] = v; } };
  deep(out, over || {});
  return out;
}

export const MODES = {
  strict: { label: 'Strict examination', desc: 'Exam conditions: timer, automatic submission, no hints, no AI and no answers until you submit.' },
  learning: { label: 'Learning & practice', desc: 'Formatting tools, key-point checklist, model answers and AI feedback right after each answer.' },
};
