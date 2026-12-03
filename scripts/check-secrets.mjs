import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const allowedEnvironmentExamples = new Set(['.env.example'])
const ignoredContentFiles = new Set(['pnpm-lock.yaml'])
const patterns = [
  ['private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u],
  ['AWS access key', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/u],
  ['GitHub token', /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/u],
  ['OpenAI-style secret', /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}\b/u],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/u],
  ['Stripe live secret', /\bsk_live_[A-Za-z0-9]{16,}\b/u],
  ['credentialed database URL', /\bpostgres(?:ql)?:\/\/[^/\s:@]+:[^/\s@]+@/u],
]

const trackedFiles = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean)

const findings = []

for (const file of trackedFiles) {
  const basename = path.basename(file)

  if (basename.startsWith('.env') && !allowedEnvironmentExamples.has(file)) {
    findings.push({ file, kind: 'tracked environment file' })
    continue
  }

  if (ignoredContentFiles.has(file) || allowedEnvironmentExamples.has(file)) continue

  let content
  try {
    content = readFileSync(file, 'utf8')
  } catch {
    continue
  }

  // Skip binary files without printing any potentially sensitive content.
  if (content.includes('\0')) continue

  for (const [kind, pattern] of patterns) {
    if (pattern.test(content)) findings.push({ file, kind })
  }
}

if (findings.length > 0) {
  console.error('Potential secrets found in tracked files:')
  for (const finding of findings) {
    console.error(`- ${finding.file}: ${finding.kind}`)
  }
  process.exit(1)
}

console.log(`Secret-pattern scan passed (${trackedFiles.length} tracked files).`)
