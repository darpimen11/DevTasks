export interface GithubIssue {
  id: number
  number: number
  title: string
  body: string | null
  html_url: string
  pull_request?: { url: string; html_url: string }
}

const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

export const normalizeRepo = (value: string) =>
  value
    .trim()
    .replace(/^https?:\/\/(?:www\.)?github\.com\//i, '')
    .replace(/\/+$/, '')
    .replace(/\.git$/i, '')

export const isValidRepo = (value: string) => {
  if (!REPO_PATTERN.test(value)) return false
  const [owner, repo] = value.split('/')
  return owner !== '.' && owner !== '..' && repo !== '.' && repo !== '..'
}

export const canonicalIssueUrl = (value: string): string | null => {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.hostname !== 'github.com') return null
    if (!/^\/[^/]+\/[^/]+\/issues\/\d+\/?$/i.test(url.pathname)) return null
    url.search = ''
    url.hash = ''
    return url.toString().replace(/\/$/, '').toLowerCase()
  } catch {
    return null
  }
}

export const isValidGithubIssue = (value: unknown): value is GithubIssue => {
  if (typeof value !== 'object' || value === null) return false
  const issue = value as Partial<GithubIssue>
  return (
    typeof issue.id === 'number' && Number.isInteger(issue.id) &&
    typeof issue.number === 'number' && Number.isInteger(issue.number) &&
    typeof issue.title === 'string' && issue.title.trim().length > 0 &&
    typeof issue.html_url === 'string' &&
    canonicalIssueUrl(issue.html_url) !== null &&
    !issue.pull_request
  )
}
