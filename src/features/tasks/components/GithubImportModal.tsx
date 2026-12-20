import React, { useMemo, useRef, useState } from 'react'
import { AlertCircle, CircleDot } from 'lucide-react'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { toast } from 'sonner'
import { useTasksStore } from '../../../store/tasksStore'
import { MAX_TASKS } from '../../../utils/backup'
import { canonicalIssueUrl, isValidGithubIssue, isValidRepo, normalizeRepo } from '../githubImport'
import type { GithubIssue } from '../githubImport'

interface GithubImportModalProps {
  isOpen: boolean
  onClose: () => void
}

export const GithubImportModal: React.FC<GithubImportModalProps> = ({ isOpen, onClose }) => {
  const { tasks, addTask } = useTasksStore()
  const [repo, setRepo] = useState('')
  const [issues, setIssues] = useState<GithubIssue[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedIssueIds, setSelectedIssueIds] = useState<Set<number>>(new Set())
  const [importing, setImporting] = useState(false)
  const searchRequestRef = useRef(0)
  const existingIssueUrls = useMemo(
    () => new Set(tasks.map((task) => canonicalIssueUrl(task.githubUrl || '')).filter((url): url is string => url !== null)),
    [tasks],
  )
  const duplicateCount = useMemo(
    () => issues.filter((issue) => {
      const url = canonicalIssueUrl(issue.html_url)
      return url !== null && existingIssueUrls.has(url)
    }).length,
    [issues, existingIssueUrls],
  )

  const handleSearch = async (event: React.FormEvent) => {
    event.preventDefault()
    const normalizedRepo = normalizeRepo(repo)
    if (!isValidRepo(normalizedRepo)) {
      setError('Use a valid public repository: owner/repo.')
      return
    }

    const requestId = ++searchRequestRef.current
    setLoading(true)
    setError(null)
    setIssues([])
    setSelectedIssueIds(new Set())

    try {
      const response = await fetch(
        'https://api.github.com/repos/' + normalizedRepo + '/issues?state=open&per_page=30',
        { headers: { Accept: 'application/vnd.github+json' } },
      )
      if (requestId !== searchRequestRef.current) return
      if (!response.ok) {
        const rateLimited = response.status === 429 ||
          (response.status === 403 && response.headers.get('x-ratelimit-remaining') === '0')
        if (rateLimited) {
          throw new Error('GitHub rate limit reached. Try again later.')
        }
        if (response.status === 403) {
          throw new Error('GitHub denied the request. Check repository access and try again.')
        }
        if (response.status === 404) {
          throw new Error('Repository not found or not public. Check the owner/repo name.')
        }
        throw new Error('GitHub returned an error while fetching issues.')
      }

      const data: unknown = await response.json()
      if (requestId !== searchRequestRef.current) return
      if (!Array.isArray(data)) throw new Error('GitHub returned an unexpected response.')
      const validIssues = data.filter(isValidGithubIssue)
      setIssues(validIssues)
      if (validIssues.length === 0) toast.info('No open issues found in this repository.')
    } catch (err: unknown) {
      if (requestId !== searchRequestRef.current) return
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      if (requestId === searchRequestRef.current) setLoading(false)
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
      const currentTasks = useTasksStore.getState().tasks
      const remainingSlots = Math.max(0, MAX_TASKS - currentTasks.length)
      if (remainingSlots === 0) {
        toast.error('Task limit reached. Delete tasks before importing more.')
        return
      }

      const latestUrls = new Set(
        currentTasks
          .map((task) => canonicalIssueUrl(task.githubUrl || ''))
          .filter((url): url is string => url !== null),
      )
      const freshIssues = issuesToImport.filter((issue) => {
        const url = canonicalIssueUrl(issue.html_url)
        if (!url || latestUrls.has(url)) return false
        latestUrls.add(url)
        return true
      }).slice(0, remainingSlots)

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
                  <div key={issue.id} className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:border-accent/50">
                    <label className={'flex min-w-0 flex-1 items-start gap-3 text-left ' + (isDuplicate ? 'cursor-not-allowed opacity-50' : 'cursor-pointer')}>
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={isDuplicate}
                        onChange={() => toggleSelection(issue.id)}
                        aria-label={'Select issue #' + issue.number + ': ' + issue.title}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-border text-accent accent-accent focus:ring-accent disabled:cursor-not-allowed"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block line-clamp-1 text-sm font-medium text-text-primary">{issue.title}</span>
                        <span className="mt-1 flex items-center gap-2">
                          <span className="text-xs text-text-secondary">#{issue.number}</span>
                          {isDuplicate && <span className="text-xs text-text-secondary">Already imported</span>}
                        </span>
                      </span>
                    </label>
                    <a
                      href={issue.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex shrink-0 items-center gap-1 text-xs text-accent hover:underline"
                    >
                      <CircleDot className="h-3 w-3" />
                      View issue
                    </a>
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
