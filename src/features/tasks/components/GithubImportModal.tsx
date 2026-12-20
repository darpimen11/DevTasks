import React, { useMemo, useState } from 'react'
import { AlertCircle, CheckSquare, Square, CircleDot } from 'lucide-react'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { toast } from 'sonner'
import { useTasksStore } from '../../../store/tasksStore'

interface GithubIssue {
  id: number
  number: number
  title: string
  body: string | null
  html_url: string
  pull_request?: { url: string; html_url: string }
}

interface GithubImportModalProps {
  isOpen: boolean
  onClose: () => void
}

const REPO_PATTERN = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

const normalizeRepo = (value: string) => {
  const trimmed = value.trim().replace(/^https:\/\/github\.com\//i, '').replace(/\/+$/, '').replace(/\.git$/i, '')
  return trimmed
}

const canonicalIssueUrl = (value: string) => {
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.hostname !== 'github.com') return null
    url.search = ''
    url.hash = ''
    return url.toString().replace(/\/$/, '').toLowerCase()
  } catch {
    return null
  }
}

export const GithubImportModal: React.FC<GithubImportModalProps> = ({ isOpen, onClose }) => {
  const { tasks, addTask } = useTasksStore()
  const [repo, setRepo] = useState('')
  const [issues, setIssues] = useState<GithubIssue[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedIssueIds, setSelectedIssueIds] = useState<Set<number>>(new Set())
  const [importing, setImporting] = useState(false)
  const existingIssueUrls = useMemo(
    () => new Set(tasks.map((task) => canonicalIssueUrl(task.githubUrl || '')).filter((url): url is string => url !== null)),
    [tasks],
  )
  const duplicateCount = useMemo(
    () => issues.filter((issue) => canonicalIssueUrl(issue.html_url) && existingIssueUrls.has(canonicalIssueUrl(issue.html_url)!)).length,
    [issues, existingIssueUrls],
  )

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault()
    const normalizedRepo = normalizeRepo(repo)
    if (!REPO_PATTERN.test(normalizedRepo)) {
      setError('Use a valid public repository: owner/repo.')
      return
    }

    setLoading(true)
    setError(null)
    setIssues([])
    setSelectedIssueIds(new Set())

    try {
      const response = await fetch(
        'https://api.github.com/repos/' + normalizedRepo + '/issues?state=open&per_page=30',
        { headers: { Accept: 'application/vnd.github+json' } },
      )
      if (!response.ok) {
        if (response.status === 403 || response.status === 429) {
          throw new Error('GitHub rate limit reached. Try again later.')
        }
        if (response.status === 404) {
          throw new Error('Repository not found or not public. Check the owner/repo name.')
        }
        throw new Error('GitHub returned an error while fetching issues.')
      }

      const data: unknown = await response.json()
      if (!Array.isArray(data)) throw new Error('GitHub returned an unexpected response.')
      const validIssues = (data as GithubIssue[]).filter((issue) =>
        Number.isInteger(issue.id) &&
        Number.isInteger(issue.number) &&
        typeof issue.title === 'string' &&
        typeof issue.html_url === 'string' &&
        canonicalIssueUrl(issue.html_url) !== null &&
        !issue.pull_request,
      )
      setIssues(validIssues)
      if (validIssues.length === 0) toast.info('No open issues found in this repository.')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }

  const toggleSelection = (id: number) => {
    setSelectedIssueIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const importableIssues = useMemo(
    () => issues.filter((issue) => !existingIssueUrls.has(canonicalIssueUrl(issue.html_url) || '')),
    [issues, existingIssueUrls],
  )

  const toggleAll = () => {
    setSelectedIssueIds((current) =>
      current.size === importableIssues.length
        ? new Set()
        : new Set(importableIssues.map((issue) => issue.id)),
    )
  }

  const handleImport = () => {
    if (selectedIssueIds.size === 0 || importing) return
    setImporting(true)
    try {
      const issuesToImport = importableIssues.filter((issue) => selectedIssueIds.has(issue.id))
      const latestUrls = new Set(
        useTasksStore.getState().tasks
          .map((task) => canonicalIssueUrl(task.githubUrl || ''))
          .filter(Boolean),
      )
      const freshIssues = issuesToImport.filter((issue) => {
        const url = canonicalIssueUrl(issue.html_url)
        if (!url || latestUrls.has(url)) return false
        latestUrls.add(url)
        return true
      })

      freshIssues.forEach((issue) => {
        addTask(
          issue.title.trim(),
          (issue.body || '').slice(0, 10000),
          'medium',
          undefined,
          ['github', 'issue'],
          [],
          issue.html_url,
        )
      })

      if (freshIssues.length) toast.success(freshIssues.length + ' issue(s) imported.')
      else toast.info('All selected issues already exist in your tasks.')
      onClose()
      setRepo('')
      setIssues([])
      setSelectedIssueIds(new Set())
      setError(null)
    } finally {
      setImporting(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Import from GitHub">
      <div className="space-y-4">
        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={repo}
            onChange={(event) => setRepo(event.target.value)}
            placeholder="owner/repo or https://github.com/owner/repo"
            aria-label="GitHub repository"
            className="min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
            autoFocus
          />
          <Button type="submit" disabled={loading || !repo.trim()} variant="primary">
            {loading ? 'Searching...' : 'Search'}
          </Button>
        </form>

        {error && (
          <div role="alert" className="flex items-center gap-2 rounded-lg bg-red-400/10 p-3 text-sm text-red-400">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        {issues.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className="text-sm text-text-secondary">
                {issues.length} open issues · {duplicateCount} already imported
              </span>
              <button
                type="button"
                onClick={toggleAll}
                disabled={importableIssues.length === 0}
                className="text-xs text-accent hover:underline disabled:opacity-50"
              >
                {selectedIssueIds.size === importableIssues.length && importableIssues.length > 0 ? 'Deselect all' : 'Select all new'}
              </button>
            </div>

            <div className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
              {issues.map((issue) => {
                const isDuplicate = existingIssueUrls.has(canonicalIssueUrl(issue.html_url) || '')
                const selected = selectedIssueIds.has(issue.id)
                return (
                  <div
                    key={issue.id}
                    role="checkbox"
                    aria-checked={selected}
                    aria-disabled={isDuplicate}
                    tabIndex={isDuplicate ? -1 : 0}
                    onKeyDown={(event) => {
                      if (!isDuplicate && (event.key === 'Enter' || event.key === ' ')) {
                        event.preventDefault()
                        toggleSelection(issue.id)
                      }
                    }}
                    onClick={() => !isDuplicate && toggleSelection(issue.id)}
                    className={'flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-accent/50 ' +
                      (isDuplicate ? 'cursor-not-allowed opacity-50' : '')}
                  >
                    <div className="pt-0.5">
                      {selected ? <CheckSquare className="h-4 w-4 text-accent" /> : <Square className="h-4 w-4 text-text-secondary" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h4 className="line-clamp-1 text-sm font-medium text-text-primary">{issue.title}</h4>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="text-xs text-text-secondary">#{issue.number}</span>
                        {isDuplicate && <span className="text-xs text-text-secondary">Already imported</span>}
                        <a
                          href={issue.html_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex items-center gap-1 text-xs text-accent hover:underline"
                        >
                          <CircleDot className="h-3 w-3" />
                          View issue
                        </a>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleImport}
            disabled={selectedIssueIds.size === 0 || importing}
          >
            {importing ? 'Importing...' : 'Import Selected (' + selectedIssueIds.size + ')'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
