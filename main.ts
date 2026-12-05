// Entry program for make.fun competition u-hamsyh-sol-tomorrow-the-sharpest-call-wins-7941f882.
// Reads entry.txt, enforces the competition's output gate, writes the text
// byte-identical to $MAKEFUN_OUTPUT_DIR/entry.txt (default /output/entry.txt),
// reads the output back and exits non-zero unless the bytes match.
// Node 22+, standard library only, deterministic: no network, no randomness.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Competition gate for "SOL Tomorrow: The Sharpest Call Wins": 1 to 300 characters,
// single line, no control characters, not only white space.
const COMPETITION = 'u-hamsyh-sol-tomorrow-the-sharpest-call-wins-7941f882';
const GATE_MIN_CHARS = 1;
const GATE_MAX_CHARS = 300;

const root = dirname(fileURLToPath(import.meta.url));
const inputPath = join(root, 'entry.txt');
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const outPath = resolve(join(outDir, 'entry.txt'));

// The output file must stay inside the requested output directory, even if
// MAKEFUN_OUTPUT_DIR contains odd segments.
if (!outPath.startsWith(resolve(outDir) + '/') && outPath !== resolve(outDir)) {
  console.error(`gate failed [${COMPETITION}]: output path escapes output directory: ${outPath}`);
  process.exit(1);
}

// Collect every gate violation before failing, so one run reports all
// problems instead of stopping at the first.
function validate(text) {
  const problems = [];
  if (text.charCodeAt(0) === 0xfeff) problems.push('entry must not start with a UTF-8 byte-order mark');
  if (/[\r\n]/.test(text)) problems.push('entry must be a single line, got line break(s)');
  if (/[\u0000-\u001F\u007F]/.test(text)) problems.push('entry must not contain control characters');
  if (text.trim().length === 0) problems.push('entry must not be only white space');
  const chars = [...text].length;
  if (chars < GATE_MIN_CHARS || chars > GATE_MAX_CHARS) {
    problems.push(
      `entry must be ${GATE_MIN_CHARS} to ${GATE_MAX_CHARS} characters, got ${chars}`,
    );
  }
  return { problems, chars };
}

function fail(message) {
  console.error(`gate failed [${COMPETITION}]: ${message}`);
  process.exit(1);
}

const bytes = readFileSync(inputPath);
const text = bytes.toString('utf8');
const { problems, chars } = validate(text);
if (problems.length > 0) fail(problems.join('; '));

mkdirSync(outDir, { recursive: true });
if (!existsSync(outDir)) fail(`output directory does not exist after mkdir: ${outDir}`);

// Write atomically: land the bytes in a sibling temp file first, then
// rename over the destination, so a crash can never leave a partial
// entry.txt behind. The temp file is removed on any failure.
const tmpPath = `${outPath}.tmp-${process.pid}`;
try {
  writeFileSync(tmpPath, bytes);
  renameSync(tmpPath, outPath);
} catch (error) {
  try {
    rmSync(tmpPath, { force: true });
  } catch {
    // Best effort cleanup only; the original error is what matters.
  }
  fail(`could not write output: ${error.message}`);
}

// Read the output back and verify it byte-for-byte, then confirm the
// written text still satisfies the character gate (a partial or
// re-encoded write must not slip through silently).
const written = readFileSync(outPath);
if (!written.equals(bytes)) {
  fail(`output mismatch: expected ${bytes.length} bytes, got ${written.length} bytes at ${outPath}`);
}
const writtenChars = [...written.toString('utf8')].length;
if (writtenChars !== chars) {
  fail(`output char count mismatch: expected ${chars}, got ${writtenChars} at ${outPath}`);
}
console.log(`ok: wrote ${written.length} bytes (${chars} chars) to ${outPath}`);
