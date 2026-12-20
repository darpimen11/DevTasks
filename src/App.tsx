import { useState, useMemo, useEffect, useSyncExternalStore } from 'react'
import { X } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { useTheme } from './hooks/useTheme'
import { PageWrapper } from './components/layout/PageWrapper'
import { Sidebar } from './components/layout/Sidebar'
import { Header } from './components/layout/Header'
import { TaskList } from './features/tasks/components/TaskList'
import { Modal } from './components/ui/Modal'
import { TaskForm } from './features/tasks/components/TaskForm'
import { GithubImportModal } from './features/tasks/components/GithubImportModal'
import { DataPortabilityModal } from './components/ui/DataPortabilityModal'
import { useTasksStore } from './store/tasksStore'
import { useCategoriesStore } from './store/categoriesStore'
import { MAX_TASKS } from './utils/backup'
import type { Priority, Subtask } from './features/tasks/types'

import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { KanbanBoard } from './features/tasks/components/KanbanBoard'
import { CommandPalette } from './components/ui/CommandPalette'
import { Plus, LayoutList, LayoutDashboard, Moon, Sun, FolderPlus, GitPullRequest, Database } from 'lucide-react'

type SortOrder = 'createdAt' | 'priority' | 'dueDate' | 'alphabetical' | 'manual'
type QuickFilter = 'all' | 'active' | 'today' | 'overdue' | 'completed'


const PRIORITY_ORDER: Record<Priority, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

export const App: React.FC = () => {
  const { theme, toggleTheme } = useTheme()
  const { tasks, addTask, reorderTasks } = useTasksStore()
  const { categories } = useCategoriesStore()

  const [isNewTaskModalOpen, setIsNewTaskModalOpen] = useState(false)
  const [isGithubModalOpen, setIsGithubModalOpen] = useState(false)
  const [isDataModalOpen, setIsDataModalOpen] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list')
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false)

  // Restrict Kanban to lg+ (1024px). Below that, always show list regardless of viewMode state.
  const isDesktop = useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia('(min-width: 1024px)')
      mql.addEventListener('change', cb)
      return () => mql.removeEventListener('change', cb)
    },
    () => window.matchMedia('(min-width: 1024px)').matches,
    () => true, // server snapshot (SSR safety)
  )
  const effectiveViewMode = isDesktop ? viewMode : 'list'

  // Simulate loading state
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false)
    }, 300)
    return () => clearTimeout(timer)
  }, [])

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsCommandPaletteOpen(true)
      }
      
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }

      if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        setIsNewTaskModalOpen(true)
      }

      if (e.key === '/') {
        e.preventDefault()
        document.getElementById('search-input')?.focus()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Filter & sort state (ephemeral — not persisted)
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null)
  const activeCategory = categories.find((category) => category.id === activeCategoryId)
  const [priorityFilter, setPriorityFilter] = useState<Priority[]>([])
  const [sortOrder, setSortOrder] = useState<SortOrder>('createdAt')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all')

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const todayStartMs = todayStart.getTime()
  const tomorrowStart = new Date(todayStart)
  tomorrowStart.setDate(tomorrowStart.getDate() + 1)
  const tomorrowStartMs = tomorrowStart.getTime()

  const filteredTasks = useMemo(() => {
    let result = [...tasks]

    // Category filter
    if (activeCategoryId) {
      result = result.filter((t) => t.categoryId === activeCategoryId)
    }

    // Priority filter (multi-select OR logic)
    if (priorityFilter.length > 0) {
      result = result.filter((t) => priorityFilter.includes(t.priority))
    }

    // Tag filter
    if (activeTag) {
      result = result.filter((t) =>
        (t.tags ?? []).some((tag) => tag.toLowerCase() === activeTag.toLowerCase()),
      )
    }

    // Text search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      result = result.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          (t.description && t.description.toLowerCase().includes(q)),
      )
    }

    return result
  }, [tasks, activeCategoryId, priorityFilter, activeTag, searchQuery])

  const taskStats = useMemo(() => {
    const active = filteredTasks.filter((task) => !task.completed)
    return {
      total: filteredTasks.length,
      active: active.length,
      today: active.filter((task) => task.dueDate !== undefined && task.dueDate >= todayStartMs && task.dueDate < tomorrowStartMs).length,
      overdue: active.filter((task) => task.dueDate !== undefined && task.dueDate < todayStartMs).length,
      completed: filteredTasks.filter((task) => task.completed).length,
    }
  }, [filteredTasks, todayStartMs, tomorrowStartMs])

  const filteredAndSortedTasks = useMemo(() => {
    let result = [...filteredTasks]

    // Focus filter
    if (quickFilter === 'active') {
      result = result.filter((task) => !task.completed)
    } else if (quickFilter === 'today') {
      result = result.filter((task) => !task.completed && task.dueDate !== undefined && task.dueDate >= todayStartMs && task.dueDate < tomorrowStartMs)
    } else if (quickFilter === 'overdue') {
      result = result.filter((task) => !task.completed && task.dueDate !== undefined && task.dueDate < todayStartMs)
    } else if (quickFilter === 'completed') {
      result = result.filter((task) => task.completed)
    }

    // Sort
    result.sort((a, b) => {
      if (sortOrder === 'manual') return (b.order ?? 0) - (a.order ?? 0)
      if (sortOrder === 'createdAt') return b.createdAt - a.createdAt
      if (sortOrder === 'priority') return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
      if (sortOrder === 'dueDate') return (a.dueDate ?? Number.MAX_SAFE_INTEGER) - (b.dueDate ?? Number.MAX_SAFE_INTEGER)
      if (sortOrder === 'alphabetical') return a.title.localeCompare(b.title, 'pt-BR')
      return 0
    })

    return result
  }, [filteredTasks, quickFilter, sortOrder, todayStartMs, tomorrowStartMs])

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (over && active.id !== over.id) {
      reorderTasks(active.id as string, over.id as string)
      setSortOrder('manual')
    }
  }

  const hasActiveFilters =
    !!activeCategoryId || priorityFilter.length > 0 || !!searchQuery.trim() || !!activeTag || quickFilter !== 'all'

  const handleTagFilter = (tag: string) => {
    setActiveTag((currentTag) =>
      currentTag?.toLowerCase() === tag.toLowerCase() ? null : tag,
    )
  }

  const handleCreateTask = (
    title: string,
    description: string,
    priority: Priority,
    categoryId?: string,
    tags?: string[],
    subtasks?: Omit<Subtask, 'id'>[],
    dueDate?: number,
  ) => {
    if (tasks.length >= MAX_TASKS) {
      toast.error('Task limit reached. Delete tasks before adding more.')
      return
    }
    addTask(title, description, priority, categoryId, tags, subtasks, undefined, dueDate)

    setIsNewTaskModalOpen(false)
    toast.success('Task created successfully')
  }

  const commands = [
    {
      id: 'new-task',
      title: 'New task',
      icon: <Plus className="h-4 w-4" />,
      action: () => setIsNewTaskModalOpen(true)
    },
    {
      id: 'import-github',
      title: 'Import from GitHub',
      icon: <GitPullRequest className="h-4 w-4" />,
      action: () => setIsGithubModalOpen(true)
    },
    {
      id: 'data',
      title: 'Export or import data',
      icon: <Database className="h-4 w-4" />,
      action: () => setIsDataModalOpen(true)
    },
    {
      id: 'new-category',
      title: 'New category',
      icon: <FolderPlus className="h-4 w-4" />,
      action: () => window.dispatchEvent(new CustomEvent('open-new-category'))
    },
    {
      id: 'view-list',
      title: 'Go to List',
      icon: <LayoutList className="h-4 w-4" />,
      action: () => setViewMode('list')
    },
    {
      id: 'view-kanban',
      title: 'Go to Kanban',
      icon: <LayoutDashboard className="h-4 w-4" />,
      action: () => setViewMode('kanban')
    },
    {
      id: 'toggle-theme',
      title: 'Toggle theme',
      icon: theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
      action: toggleTheme
    }
  ]

  return (
    <>
      <Toaster theme={theme} richColors position="bottom-right" />
      <PageWrapper
        sidebar={
          <Sidebar
            isOpen={isMobileSidebarOpen}
            onClose={() => setIsMobileSidebarOpen(false)}
            activeCategoryId={activeCategoryId}
            onCategorySelect={setActiveCategoryId}
            onDataClick={() => {
              setIsDataModalOpen(true)
              setIsMobileSidebarOpen(false)
            }}
          />
        }
        header={
          <Header
            onMenuClick={() => setIsMobileSidebarOpen(true)}
            onNewTaskClick={() => setIsNewTaskModalOpen(true)}
            priorityFilter={priorityFilter}
            onPriorityFilterChange={setPriorityFilter}
            sortOrder={sortOrder}
            onSortOrderChange={setSortOrder}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            viewMode={effectiveViewMode}
            onViewModeChange={setViewMode}
            onGithubImportClick={() => setIsGithubModalOpen(true)}
          />
        }
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-accent">
                  DEV TASKS / WORKSPACE
                </p>
                <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-text-primary">
                  {activeCategoryId ? (activeCategory?.name || 'Category') : 'My Tasks'}
                </h1>
                <p className="mt-1 text-sm text-text-secondary">
                  {filteredAndSortedTasks.length} visible · {taskStats.active} active · {taskStats.total} total
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs text-text-secondary">
                <span className="inline-flex h-2 w-2 rounded-full bg-accent" />
                {effectiveViewMode === 'kanban' ? 'Board view' : 'List view'}
                <span className="text-text-secondary/40">/</span>
                <span>{hasActiveFilters ? 'Filtered workspace' : 'All work'}</span>
              </div>
            </div>

            <section aria-label="Task focus filters" className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2.5">
              {([
                { id: 'all', label: 'All tasks', value: taskStats.total, hint: activeCategoryId ? 'This category' : 'Full workspace', tone: 'neutral' },
                { id: 'active', label: 'Active', value: taskStats.active, hint: 'Still in progress', tone: 'accent' },
                { id: 'today', label: 'Due today', value: taskStats.today, hint: 'Needs attention', tone: 'warning' },
                { id: 'overdue', label: 'Overdue', value: taskStats.overdue, hint: 'Past due date', tone: 'danger' },
                { id: 'completed', label: 'Completed', value: taskStats.completed, hint: 'Finished work', tone: 'success' },
              ] as const).map((metric, index) => {
                const selected = quickFilter === metric.id
                const toneClass = metric.tone === 'danger'
                  ? 'text-priority-urgent'
                  : metric.tone === 'warning'
                    ? 'text-priority-medium'
                    : metric.tone === 'success'
                      ? 'text-priority-low'
                      : metric.tone === 'accent'
                        ? 'text-accent'
                        : 'text-text-primary'
                return (
                  <button
                    key={metric.id}
                    type="button"
                    onClick={() => setQuickFilter(metric.id)}
                    aria-pressed={selected}
                    className={'group min-w-0 rounded-xl border p-3.5 sm:p-4 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
                      (selected
                        ? 'border-accent/45 bg-accent/[0.07] shadow-[0_8px_28px_-20px_rgba(99,102,241,.55)]'
                        : 'border-border bg-surface/75 hover:border-accent/25 hover:bg-surface')}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-[11px] sm:text-xs font-medium text-text-secondary">{metric.label}</span>
                      <span className={'font-mono text-[9px] tabular-nums ' + (selected ? 'text-accent' : 'text-text-secondary/40')}>
                        0{index + 1}
                      </span>
                    </span>
                    <span className="mt-3 flex items-end justify-between gap-2">
                      <span className={'text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums ' + toneClass}>
                        {metric.value}
                      </span>
                      <span className="text-[10px] text-text-secondary/60 group-hover:text-text-secondary transition-colors">
                        {selected ? 'Selected' : 'View'}
                      </span>
                    </span>
                    <span className="mt-1 block text-[10px] text-text-secondary/65">{metric.hint}</span>
                  </button>
                )
              })}
            </section>

            {(activeTag || quickFilter !== 'all') && (
              <div className="flex flex-wrap items-center gap-2">
                {quickFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setQuickFilter('all')}
                    className="inline-flex items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/15 transition-colors"
                  >
                    {quickFilter === 'today' ? 'Due today' : quickFilter === 'overdue' ? 'Overdue' : quickFilter === 'completed' ? 'Completed' : 'Active'}
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
                {activeTag && (
                  <button
                    type="button"
                    onClick={() => setActiveTag(null)}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/35 bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent hover:bg-accent/15 transition-colors"
                    title="Remove tag filter"
                  >
                    <span className="truncate">#{activeTag}</span>
                    <X className="h-3.5 w-3.5 shrink-0" />
                  </button>
                )}
              </div>
            )}

            {effectiveViewMode === 'list' ? (
              <TaskList
                tasks={filteredAndSortedTasks}
                onNewTaskClick={() => setIsNewTaskModalOpen(true)}
                activeTag={activeTag}
                onTagClick={handleTagFilter}
                isLoading={isLoading}
              />
            ) : (
              <KanbanBoard
                tasks={filteredAndSortedTasks}
                activeTag={activeTag}
                onTagClick={handleTagFilter}
              />
            )}
          </div>
        </DndContext>
      </PageWrapper>

      <Modal
        isOpen={isNewTaskModalOpen}
        onClose={() => setIsNewTaskModalOpen(false)}
        title="Create New Task"
      >
        <TaskForm
          onSubmit={handleCreateTask}
          onCancel={() => setIsNewTaskModalOpen(false)}
          submitLabel="Create"
        />
      </Modal>

      <GithubImportModal 
        isOpen={isGithubModalOpen}
        onClose={() => setIsGithubModalOpen(false)}
      />

      <DataPortabilityModal
        isOpen={isDataModalOpen}
        onClose={() => setIsDataModalOpen(false)}
      />

      <CommandPalette 
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        commands={commands}
      />
    </>
  )
}

export default App
