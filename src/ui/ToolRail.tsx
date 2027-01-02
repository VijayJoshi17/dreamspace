import {
  Armchair,
  ClipboardCheck,
  DoorOpen,
  Grid2x2,
  Image as ImageIcon,
  MousePointer2,
  PenLine,
  Plug,
  Ruler,
  Square,
  Sun,
  Trees,
  Type,
} from 'lucide-react';
import { useEditor, type Tool } from '../store/editor';

const TOOLS = [
  { type: 'select', label: 'Select', key: 'V', icon: MousePointer2 },
  { type: 'room', label: 'Room', key: 'R', icon: Square },
  { type: 'wall', label: 'Wall', key: 'W', icon: PenLine },
  { type: 'measure', label: 'Measure', key: 'M', icon: Ruler },
  { type: 'label', label: 'Text', key: 'T', icon: Type },
] as const;

const PANELS = [
  { name: 'furniture', label: 'Furnish', icon: Armchair },
  { name: 'doors', label: 'Doors', icon: DoorOpen },
  { name: 'windows', label: 'Windows', icon: Grid2x2 },
  { name: 'garden', label: 'Garden', icon: Trees },
  { name: 'power', label: 'Electrical', icon: Plug },
  { name: 'sun', label: 'Sun', icon: Sun },
  { name: 'trace', label: 'Trace', icon: ImageIcon },
  { name: 'check', label: 'Check', icon: ClipboardCheck },
] as const;

export function ToolRail() {
  const tool = useEditor((s) => s.tool);
  const setTool = useEditor((s) => s.setTool);
  const panel = useEditor((s) => s.panel);
  const setPanel = useEditor((s) => s.setPanel);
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
      <hr />
      {PANELS.map(({ name, label, icon: Icon }) => (
        <button
          key={name}
          type="button"
          aria-expanded={panel === name}
          onClick={() => setPanel(panel === name ? null : name)}
        >
          <Icon size={20} />
          {label}
        </button>
      ))}
    </nav>
  );
}
