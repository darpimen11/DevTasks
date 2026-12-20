import { describe, expect, it } from 'vitest'
import { canonicalIssueUrl, isValidGithubIssue, isValidRepo, normalizeRepo } from './githubImport'

describe('normalizeRepo', () => {
  it('normalizes GitHub URLs and git suffixes', () => {
    expect(normalizeRepo('  https://github.com/owner/repo.git/  ')).toBe('owner/repo')
    expect(normalizeRepo('http://www.github.com/owner/repo/')).toBe('owner/repo')
    expect(normalizeRepo('owner/repo')).toBe('owner/repo')
  })
})

describe('isValidRepo', () => {
  it('accepts owner/repo and rejects dot segments and malformed values', () => {
    expect(isValidRepo('owner/repo')).toBe(true)
    expect(isValidRepo('my-org/my.repo')).toBe(true)
    expect(isValidRepo('../..')).toBe(false)
    expect(isValidRepo('./.')).toBe(false)
    expect(isValidRepo('owner')).toBe(false)
    expect(isValidRepo('owner/repo/extra')).toBe(false)
  })
})

describe('canonicalIssueUrl', () => {
  it('canonicalizes GitHub issue URLs', () => {
    expect(canonicalIssueUrl('https://github.com/Owner/Repo/issues/42?x=1#note')).toBe(
      'https://github.com/owner/repo/issues/42',
    )
    expect(canonicalIssueUrl('https://github.com/owner/repo/issues/42/')).toBe(
      'https://github.com/owner/repo/issues/42',
    )
  })

  it('rejects non-issue and non-GitHub URLs', () => {
    expect(canonicalIssueUrl('https://github.com/owner/repo/pull/42')).toBeNull()
    expect(canonicalIssueUrl('https://github.com/owner/repo')).toBeNull()
    expect(canonicalIssueUrl('http://github.com/owner/repo/issues/42')).toBeNull()
    expect(canonicalIssueUrl('https://github.com.evil.test/owner/repo/issues/42')).toBeNull()
    expect(canonicalIssueUrl('not a url')).toBeNull()
  })
})

describe('isValidGithubIssue', () => {
  const issue = {
    id: 1,
    number: 2,
    title: 'Fix bug',
    body: null,
    html_url: 'https://github.com/owner/repo/issues/2',
  }

  it('accepts open issues and rejects pull requests and malformed objects', () => {
    expect(isValidGithubIssue(issue)).toBe(true)
    expect(isValidGithubIssue({ ...issue, pull_request: { url: 'x', html_url: 'y' } })).toBe(false)
    expect(isValidGithubIssue({ ...issue, title: '   ' })).toBe(false)
    expect(isValidGithubIssue({ ...issue, html_url: 'https://github.com/owner/repo/pull/2' })).toBe(false)
    expect(isValidGithubIssue({ ...issue, id: '1' })).toBe(false)
    expect(isValidGithubIssue(null)).toBe(false)
  })
})
