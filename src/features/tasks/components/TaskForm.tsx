import React, { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { PRIORITY_CONFIG } from './PriorityBadge'
import { useCategoriesStore } from '../../../store/categoriesStore'
import { MAX_SUBTASK_TITLE_LENGTH, MAX_SUBTASKS, MAX_TAGS, MAX_TAG_LENGTH, MAX_TASK_DESCRIPTION_LENGTH, MAX_TASK_TITLE_LENGTH } from '../../../utils/backup'
import type { Priority, Subtask } from '../types'
import { TASK_TEMPLATES } from '../constants/templates'

interface TaskFormProps {
  onSubmit: (
    title: string,
    description: string,
    priority: Priority,
    categoryId?: string,
    tags?: string[],
    subtasks?: Omit<Subtask, 'id'>[],
    dueDate?: number,
  ) => void
  initialTitle?: string
  initialDescription?: string
  initialPriority?: Priority
  initialCategoryId?: string
  initialTags?: string[]
  initialSubtasks?: Omit<Subtask, 'id'>[]
  initialDueDate?: number
  onCancel: () => void
  submitLabel?: string
}

export const TaskForm: React.FC<TaskFormProps> = ({
  onSubmit,
  initialTitle = '',
  initialDescription = '',
  initialPriority = 'medium',
  initialCategoryId = '',
  initialTags = [],
  initialSubtasks = [],
  initialDueDate,
  onCancel,
  submitLabel = 'Save',
}) => {
  const [title, setTitle] = useState(initialTitle)
  const [description, setDescription] = useState(initialDescription)
  const [priority, setPriority] = useState<Priority>(initialPriority)
  const [categoryId, setCategoryId] = useState(initialCategoryId)
  const [tags, setTags] = useState<string[]>(initialTags)
  const [tagInput, setTagInput] = useState('')
  const [subtasks, setSubtasks] = useState<Omit<Subtask, 'id'>[]>(initialSubtasks)
  const [subtaskInput, setSubtaskInput] = useState('')
  const [dueDate, setDueDate] = useState(() =>
    initialDueDate ? new Date(initialDueDate).toISOString().slice(0, 10) : '',
  )
  const [error, setError] = useState('')

  const { categories } = useCategoriesStore()

  const normalizeTag = (value: string) => value.trim().replace(/\s+/g, ' ')

  const hasTag = (value: string, currentTags = tags) =>
    currentTags.some((tag) => tag.toLowerCase() === value.toLowerCase())

  const handleAddTag = () => {
    const nextTag = normalizeTag(tagInput)
    if (!nextTag || hasTag(nextTag) || tags.length >= MAX_TAGS || nextTag.length > MAX_TAG_LENGTH) {
      setTagInput('')
      return
    }

    setTags((currentTags) => [...currentTags, nextTag])
    setTagInput('')
  }

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((currentTags) => currentTags.filter((tag) => tag !== tagToRemove))
  }

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      handleAddTag()
    }

    if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags((currentTags) => currentTags.slice(0, -1))
    }
  }

  const handleAddSubtask = () => {
    const title = subtaskInput.trim().slice(0, MAX_SUBTASK_TITLE_LENGTH)
    if (!title || subtasks.length >= MAX_SUBTASKS) return
    setSubtasks((curr) => [...curr, { title, completed: false }])
    setSubtaskInput('')
  }

  const handleSubtaskKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      handleAddSubtask()
    }
  }

  const handleRemoveSubtask = (index: number) => {
    setSubtasks((curr) => curr.filter((_, i) => i !== index))
  }

  const handleToggleSubtask = (index: number) => {
    setSubtasks((curr) =>
      curr.map((st, i) => (i === index ? { ...st, completed: !st.completed } : st))
    )
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim()) {
      setError('Title is required.')
      return
    }
    if (title.trim().length > MAX_TASK_TITLE_LENGTH) {
      setError('Title must be ' + MAX_TASK_TITLE_LENGTH + ' characters or fewer.')
      return
    }
    if (description.length > MAX_TASK_DESCRIPTION_LENGTH) {
      setError('Description must be ' + MAX_TASK_DESCRIPTION_LENGTH + ' characters or fewer.')
      return
    }

    const pendingTag = normalizeTag(tagInput)
    const submitTags =
      pendingTag && !hasTag(pendingTag) && tags.length < MAX_TAGS && pendingTag.length <= MAX_TAG_LENGTH
        ? [...tags, pendingTag]
        : tags

    const pendingSubtask = subtaskInput.trim()
    const submitSubtasks =
      pendingSubtask && subtasks.length < MAX_SUBTASKS
        ? [...subtasks, { title: pendingSubtask.slice(0, MAX_SUBTASK_TITLE_LENGTH), completed: false }]
        : subtasks

    const submitDueDate = dueDate ? new Date(`${dueDate}T23:59:59`).getTime() : undefined

    onSubmit(
      title.trim(),
      description.trim(),
      priority,
      categoryId || undefined,
      submitTags,
      submitSubtasks,
      submitDueDate,
    )
  }

  const handleTemplateChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const templateId = e.target.value
    if (!templateId) return
    const template = TASK_TEMPLATES.find(t => t.id === templateId)
    if (template) {
      setDescription(template.content)
    }
  }

  const priorities: Priority[] = ['low', 'medium', 'high', 'urgent']

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Templates Selector */}
      <div className="flex flex-col gap-1.5">
        <label className="text-sm font-medium text-text-primary">Template (Optional)</label>
        <select
          onChange={handleTemplateChange}
          defaultValue=""
          className="w-full px-3 py-2 bg-surface border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-accent transition-colors"
        >
          <option value="" disabled>Select a template to prefill the description</option>
          {TASK_TEMPLATES.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      {/* Title */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
          Title *
        </label>
        <input
          type="text"
          value={title}
          maxLength={MAX_TASK_TITLE_LENGTH}
          onChange={(e) => {
            setTitle(e.target.value)
            if (error) setError('')
          }}
          placeholder="e.g. Set up database"
          className={`w-full px-3 py-2 text-sm rounded-lg border bg-surface text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent ${
            error ? 'border-priority-urgent' : 'border-border'
          }`}
          autoFocus
        />
        {error && <p className="mt-1 text-xs text-priority-urgent">{error}</p>}
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
          Description
        </label>
        <textarea
          value={description}
          maxLength={MAX_TASK_DESCRIPTION_LENGTH}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Install PostgreSQL and configure Prisma..."
          rows={3}
          className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-surface text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent resize-none font-sans"
        />
      </div>

      {/* Priority */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-2">
          Priority
        </label>
        <div className="flex flex-wrap gap-2">
          {priorities.map((p) => {
            const { label, color, bg } = PRIORITY_CONFIG[p]
            const isSelected = priority === p
            return (
              <button
                key={p}
                type="button"
                onClick={() => setPriority(p)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  isSelected
                    ? 'ring-2 ring-offset-1 ring-offset-surface scale-105 border-transparent'
                    : 'border-border bg-surface text-text-secondary hover:border-border/80'
                }`}
                style={isSelected ? { color, backgroundColor: bg } : undefined}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Due date */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
          Due date
        </label>
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
        />
      </div>

      {/* Category */}
      {categories.length > 0 && (
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
            Category
          </label>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="">No category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Tags */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
          Tags
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={tagInput}
            maxLength={MAX_TAG_LENGTH}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={handleTagKeyDown}
            placeholder="e.g. frontend"
            className="min-w-0 flex-1 px-3 py-2 text-sm rounded-lg border border-border bg-surface text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            type="button"
            onClick={handleAddTag}
            disabled={tags.length >= MAX_TAGS}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-secondary hover:text-text-primary hover:bg-border/20 focus:outline-none focus:ring-2 focus:ring-accent transition-colors disabled:opacity-50"
            title="Add tag"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full border border-border bg-background/60 px-2 py-0.5 text-[11px] font-medium text-text-secondary"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  className="-mr-0.5 rounded-full p-0.5 hover:bg-border/50 hover:text-text-primary transition-colors"
                  title={`Remove tag ${tag}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Subtasks */}
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-text-secondary mb-1.5">
          Subtasks
        </label>
        <div className="flex gap-2 mb-2">
          <input
            type="text"
            value={subtaskInput}
            maxLength={MAX_SUBTASK_TITLE_LENGTH}
            onChange={(e) => setSubtaskInput(e.target.value)}
            onKeyDown={handleSubtaskKeyDown}
            placeholder="Add subtask..."
            className="min-w-0 flex-1 px-3 py-2 text-sm rounded-lg border border-border bg-surface text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:ring-2 focus:ring-accent"
          />
          <button
            type="button"
            onClick={handleAddSubtask}
            disabled={subtasks.length >= MAX_SUBTASKS}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-text-secondary hover:text-text-primary hover:bg-border/20 focus:outline-none focus:ring-2 focus:ring-accent transition-colors disabled:opacity-50"
            title="Add subtask"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        {subtasks.length > 0 && (
          <div className="space-y-1">
            {subtasks.map((st, index) => (
              <div key={index} className="flex items-center gap-2 group px-1 rounded hover:bg-border/10 transition-colors">
                <input
                  type="checkbox"
                  checked={st.completed}
                  onChange={() => handleToggleSubtask(index)}
                  className="w-3.5 h-3.5 rounded-sm border-border text-accent focus:ring-accent cursor-pointer"
                />
                <span className={`text-sm flex-1 truncate ${st.completed ? 'line-through text-text-secondary' : 'text-text-primary'}`}>
                  {st.title}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemoveSubtask(index)}
                  className="p-1 text-text-secondary hover:text-priority-urgent opacity-0 group-hover:opacity-100 transition-opacity"
                  title="Remove subtask"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" variant="primary">
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
