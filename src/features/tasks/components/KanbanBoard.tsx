import React from 'react'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, useDroppable } from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import type { Task } from '../types'
import { SortableTaskItem } from './SortableTaskItem'
import { useTasksStore } from '../../../store/tasksStore'

interface KanbanBoardProps {
  tasks: Task[]
  activeTag?: string | null
  onTagClick?: (tag: string) => void
}

const COLUMNS = [
  { id: 'todo', title: 'To Do', hint: 'Ready to start', dot: 'bg-slate-400' },
  { id: 'doing', title: 'In progress', hint: 'Currently moving', dot: 'bg-accent' },
  { id: 'done', title: 'Completed', hint: 'Finished work', dot: 'bg-priority-low' },
] as const

// This component is only rendered on lg+ screens (controlled by App.tsx + effectiveViewMode).
// No mobile layout is needed here — App.tsx forces 'list' view below 1024px.
export const KanbanBoard: React.FC<KanbanBoardProps> = ({ tasks, activeTag, onTagClick }) => {
  const { editTask, reorderTasks } = useTasksStore()

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event
    if (!over) return

    if (active.id !== over.id) {
      const activeTask = tasks.find(t => t.id === active.id)
      const overTask = tasks.find(t => t.id === over.id)

      if (activeTask && overTask && activeTask.status === overTask.status) {
        reorderTasks(active.id as string, over.id as string)
      } else if (activeTask) {
        const newStatus = overTask ? overTask.status : over.id as 'todo' | 'doing' | 'done'
        if (activeTask.status !== newStatus) {
          editTask(active.id as string, { status: newStatus })
        }
      }
    }
  }

  const DroppableColumn = ({ colId, children }: { colId: string, children: React.ReactNode }) => {
    const { setNodeRef, isOver } = useDroppable({ id: colId })
    return (
      <div
        ref={setNodeRef}
        className={'p-3 flex-1 min-h-[420px] min-w-0 flex flex-col gap-3 rounded-b-xl transition-colors duration-150 ' +
          (isOver ? 'bg-accent/[0.06]' : 'bg-background/20')}
      >
        {children}
      </div>
    )
  }

  const columnData = COLUMNS.map(col => ({
    ...col,
    tasks: tasks.filter(t => (t.status || 'todo') === col.id)
  }))

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div className="grid min-w-0 grid-cols-3 gap-3 xl:gap-4" aria-label="Task kanban board">
        {columnData.map((col) => (
          <div key={col.id} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface/70 shadow-sm">
            <div className="px-3.5 xl:px-4 py-3.5 border-b border-border/80 bg-surface flex items-center gap-2.5 shrink-0">
              <span className={'h-2 w-2 rounded-full shrink-0 ' + col.dot} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-text-primary">{col.title}</h3>
                <p className="mt-0.5 text-[10px] text-text-secondary/70">{col.hint}</p>
              </div>
              <span className="font-mono text-[11px] font-medium tabular-nums bg-background border border-border text-text-secondary px-2 py-1 rounded-md">
                {String(col.tasks.length).padStart(2, '0')}
              </span>
            </div>
            <DroppableColumn colId={col.id}>
              <SortableContext items={col.tasks.map(t => t.id)} strategy={verticalListSortingStrategy}>
                {col.tasks.map((task) => (
                  <SortableTaskItem
                    key={task.id}
                    task={task}
                    activeTag={activeTag}
                    onTagClick={onTagClick}
                    variant="compact"
                  />
                ))}
              </SortableContext>
              {col.tasks.length === 0 && (
                <div className="flex-1 flex flex-col items-center justify-center border border-dashed border-border/80 rounded-xl min-h-[220px] text-center px-4 py-6">
                  <span className="h-8 w-8 rounded-full border border-border bg-surface flex items-center justify-center text-text-secondary/55 text-sm" aria-hidden="true">+</span>
                  <p className="mt-3 text-xs font-medium text-text-secondary">Drop a task here</p>
                  <p className="mt-1 max-w-[150px] text-[10px] leading-relaxed text-text-secondary/60">Move work between stages to update its status.</p>
                </div>
              )}
            </DroppableColumn>
          </div>
        ))}
      </div>
    </DndContext>
  )
}
