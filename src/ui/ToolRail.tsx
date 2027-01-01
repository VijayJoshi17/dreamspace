import { MousePointer2, PenLine, Square } from 'lucide-react';
import { useEditor, type Tool } from '../store/editor';

const TOOLS = [
  { type: 'select', label: 'Select', key: 'V', icon: MousePointer2 },
  { type: 'room', label: 'Room', key: 'R', icon: Square },
  { type: 'wall', label: 'Wall', key: 'W', icon: PenLine },
] as const;

export function ToolRail() {
  const tool = useEditor((s) => s.tool);
  const setTool = useEditor((s) => s.setTool);
  return (
    <nav className="rail" aria-label="Tools">
      {TOOLS.map(({ type, label, key, icon: Icon }) => (
        <button
          key={type}
          type="button"
          aria-pressed={tool.type === type}
          title={`${label} (${key})`}
          onClick={() => setTool({ type } as Tool)}
        >
          <Icon size={20} />
          {label}
        </button>
      ))}
    </nav>
  );
}
