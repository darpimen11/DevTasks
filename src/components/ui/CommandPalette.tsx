import React, { useState, useRef, useEffect } from 'react'
import { Search } from 'lucide-react'

interface Command {
  id: string
  title: string
  icon: React.ReactNode
  action: () => void
}

interface CommandPaletteProps {
  isOpen: boolean
  onClose: () => void
  commands: Command[]
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ isOpen, onClose, commands }) => {
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const filteredCommands = commands.filter((cmd) =>
    cmd.title.toLowerCase().includes(query.toLowerCase())
  )

  useEffect(() => {
    const selected = listRef.current?.querySelector('[data-selected="true"]')
    selected?.scrollIntoView({ block: 'nearest' })
  }, [selectedIndex, query])

  const handleQueryChange = (value: string) => {
    setQuery(value)
    setSelectedIndex(0)
  }

  const handleClose = () => {
    setQuery('')
    setSelectedIndex(0)
    onClose()
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (filteredCommands.length === 0) return
      setSelectedIndex((prev) => (prev + 1) % filteredCommands.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (filteredCommands.length === 0) return
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % filteredCommands.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filteredCommands[selectedIndex]) {
        filteredCommands[selectedIndex].action()
        handleClose()
      }
    } else if (e.key === 'Escape') {
      e.preventDefault()
      handleClose()
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]">
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-background/80 backdrop-blur-sm"
        onClick={handleClose}
      />
      
      {/* Palette */}
      <div
        className="relative w-full max-w-xl mx-3 bg-surface border border-border rounded-2xl shadow-[0_32px_100px_-32px_rgba(0,0,0,.65)] overflow-hidden animate-in fade-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-palette-title"
      >
        <div className="px-4 pt-4 pb-3 border-b border-border/80">
          <div className="mb-3 flex items-center justify-between">
            <p id="command-palette-title" className="text-[10px] font-semibold uppercase tracking-[0.2em] text-text-secondary">Quick actions</p>
            <kbd className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-1.5 py-0.5 text-[10px] font-mono text-text-secondary">ESC</kbd>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-border bg-background/75 px-3 py-3 focus-within:border-accent/50 focus-within:ring-2 focus-within:ring-accent/10 transition-all">
            <Search className="h-4 w-4 text-accent shrink-0" aria-hidden="true" />
            <input
              autoFocus
              type="search"
              role="combobox"
              aria-label="Search actions"
              aria-expanded="true"
              aria-controls="command-palette-results"
              aria-activedescendant={filteredCommands[selectedIndex] ? 'command-' + filteredCommands[selectedIndex].id : undefined}
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Search actions, views and tools…"
              className="min-w-0 flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none"
            />
            <span className="hidden sm:inline text-[10px] text-text-secondary/50">⌘ / CTRL + K</span>
          </div>
        </div>

        <div
          id="command-palette-results"
          ref={listRef}
          role="listbox"
          aria-label="Available actions"
          className="max-h-[min(48vh,360px)] overflow-y-auto p-2"
        >
          {filteredCommands.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-text-primary">No matching actions</p>
              <p className="mt-1 text-xs text-text-secondary">Try another term or press Escape to close.</p>
            </div>
          ) : (
            filteredCommands.map((cmd, index) => (
              <button
                key={cmd.id}
                id={'command-' + cmd.id}
                type="button"
                role="option"
                aria-selected={index === selectedIndex}
                data-selected={index === selectedIndex ? 'true' : 'false'}
                onClick={() => {
                  cmd.action()
                  handleClose()
                }}
                onMouseEnter={() => setSelectedIndex(index)}
                className={`w-full flex items-center px-3.5 py-3 rounded-xl text-sm transition-colors ${
                  index === selectedIndex
                    ? 'bg-accent/10 text-accent ring-1 ring-accent/15'
                    : 'text-text-primary hover:bg-border/20'
                }`}
              >
                <span className={`mr-3 h-8 w-8 rounded-lg flex items-center justify-center ${index === selectedIndex ? 'bg-accent/10 text-accent' : 'bg-background text-text-secondary'}`}>
                  {cmd.icon}
                </span>
                {cmd.title}
              </button>
            ))
          )}
        </div>
        <div className="flex items-center justify-between border-t border-border/80 bg-background/50 px-4 py-2.5 text-[10px] text-text-secondary/70">
          <span>Navigate with ↑ ↓ · Run with Enter</span>
          <span>Esc to dismiss</span>
        </div>
      </div>
    </div>
  )
}
