import React from 'react'
import { Plus, Menu, Search, X, LayoutList, LayoutDashboard, GitPullRequest } from 'lucide-react'
import { Button } from '../ui/Button'
import { PRIORITY_CONFIG } from '../../features/tasks/components/PriorityBadge'
import type { Priority } from '../../features/tasks/types'

type SortOrder = 'createdAt' | 'priority' | 'dueDate' | 'alphabetical' | 'manual'

interface HeaderProps {

  onMenuClick: () => void
  onNewTaskClick: () => void
  onGithubImportClick: () => void
  priorityFilter: Priority[]
  onPriorityFilterChange: (p: Priority[]) => void
  sortOrder: SortOrder
  onSortOrderChange: (s: SortOrder) => void
  searchQuery: string
  onSearchQueryChange: (q: string) => void
  viewMode: 'list' | 'kanban'
  onViewModeChange: (mode: 'list' | 'kanban') => void
}

const ALL_PRIORITIES: Priority[] = ['urgent', 'high', 'medium', 'low']

export const Header: React.FC<HeaderProps> = ({
  onMenuClick,
  onNewTaskClick,
  priorityFilter,
  onPriorityFilterChange,
  sortOrder,
  onSortOrderChange,
  searchQuery,
  onSearchQueryChange,
  viewMode,
  onViewModeChange,
  onGithubImportClick,
}) => {
  const togglePriority = (p: Priority) => {
    if (priorityFilter.includes(p)) {
      onPriorityFilterChange(priorityFilter.filter((x) => x !== p))
    } else {
      onPriorityFilterChange([...priorityFilter, p])
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xl shrink-0 transition-colors duration-300">
      {/* Top row */}
      <div className="h-14 flex items-center justify-between px-5 gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {/* Mobile burger */}
          <button
            type="button"
            onClick={onMenuClick}
            aria-label="Open navigation menu"
            className="md:hidden p-1.5 rounded-lg text-text-secondary hover:text-text-primary hover:bg-border/20 transition-colors shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>

          {/* Search Bar */}
          <div className="relative min-w-0 max-w-md w-full">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-text-secondary">
              <Search className="h-4 w-4" />
            </span>
            <input
              id="search-input"
              type="search"
              aria-label="Search tasks"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search tasks..."
              className="w-full pl-9 pr-8 py-1.5 text-sm rounded-lg border border-border bg-background/50 text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent transition-colors duration-300"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Clear search"
                className="absolute inset-y-0 right-2 flex items-center text-text-secondary hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            {!searchQuery && (
              <kbd className="absolute inset-y-0 right-3 flex items-center text-[10px] text-text-secondary/40 font-mono pointer-events-none">
                /
              </kbd>
            )}
          </div>

          {/* View Mode Toggle — desktop (lg+) only */}
          <div role="group" aria-label="View mode" className="hidden lg:flex bg-background/70 border border-border rounded-lg p-0.5 ml-2 shrink-0">
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              aria-pressed={viewMode === 'list'}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-surface shadow-sm text-text-primary' : 'text-text-secondary hover:text-text-primary'}`}
              title="List view"
            >
              <LayoutList className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('kanban')}
              aria-pressed={viewMode === 'kanban'}
              className={`p-1.5 rounded-md transition-colors ${viewMode === 'kanban' ? 'bg-surface shadow-sm text-text-primary' : 'text-text-secondary hover:text-text-primary'}`}
              title="Kanban view"
            >
              <LayoutDashboard className="h-4 w-4" />
            </button>
          </div>

          {/* Sort selector */}
          <select
            aria-label="Sort tasks"
            value={sortOrder}
            onChange={(e) => onSortOrderChange(e.target.value as SortOrder)}
            className="hidden sm:block text-xs rounded-lg border border-border bg-surface text-text-secondary px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-accent transition-colors duration-300"
          >
            <option value="createdAt">Newest</option>
            <option value="priority">Priority</option>
            <option value="dueDate">Due date</option>
            <option value="alphabetical">Alphabetical</option>
            <option value="manual">Manual</option>
          </select>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button onClick={onGithubImportClick} variant="ghost" className="px-2" title="Import from GitHub" aria-label="Import from GitHub">
            <GitPullRequest className="h-4 w-4" />
          </Button>
          <Button onClick={onNewTaskClick} className="flex items-center gap-1.5 shadow-sm" title="New task (N)">
            <Plus className="h-4 w-4" />
            <span className="hidden sm:inline">New task</span>
            <span className="sm:hidden">New</span>
            <kbd className="hidden xl:inline-flex ml-1 rounded border border-white/20 px-1.5 py-0.5 text-[9px] font-mono opacity-70">N</kbd>
          </Button>
        </div>
      </div>

      {/* Priority filter row */}
      <div className="px-5 pb-3 flex items-center gap-1.5 flex-wrap">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-secondary mr-1">
          Priority:
        </span>
        {ALL_PRIORITIES.map((p) => {
          const { label, color, bg } = PRIORITY_CONFIG[p]
          const isActive = priorityFilter.includes(p)
          return (
            <button
              key={p}
              onClick={() => togglePriority(p)}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border transition-all ${
                isActive
                  ? 'border-transparent ring-1'
                  : 'border-border bg-surface text-text-secondary hover:border-border/60'
              }`}
              style={isActive ? { color, backgroundColor: bg } : undefined}
            >
              {label}
            </button>
          )
        })}
        {priorityFilter.length > 0 && (
          <button
            onClick={() => onPriorityFilterChange([])}
            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-text-secondary hover:text-text-primary border border-border/50 hover:bg-border/20 transition-colors ml-1"
          >
            Clear
          </button>
        )}
      </div>
    </header>
  )
}
