import { useEditor } from '../store/editor';
import { Dialog } from './Dialog';

const GROUPS: [string, [string, string[]][]][] = [
  [
    'Tools',
    [
      ['Select', ['V']],
      ['Draw a room', ['R']],
      ['Draw walls', ['W']],
      ['Measure', ['M']],
      ['Write a text', ['T']],
      ['Furniture', ['F']],
      ['Stop, or close', ['Esc']],
    ],
  ],
  [
    'View',
    [
      ['Plan', ['1']],
      ['Plan and 3D', ['2']],
      ['3D', ['3']],
      ['Move the plan', ['Space + drag']],
    ],
  ],
  [
    'Selection',
    [
      ['Next or previous thing', ['N', 'Shift + N']],
      ['Add to the selection', ['Shift + click']],
      ['Move furniture', ['Arrow keys']],
      ['Turn a little', ['Q', 'E']],
      ['Turn a quarter', ['Shift + Q', 'Shift + E']],
      ['Duplicate', ['Ctrl + D']],
      ['Delete', ['Delete']],
    ],
  ],
  [
    'History',
    [
      ['Undo', ['Ctrl + Z']],
      ['Redo', ['Ctrl + Shift + Z']],
    ],
  ],
  [
    'On a walk',
    [
      ['Walk', ['W A S D', 'Arrow keys']],
      ['Look around', ['Drag']],
      ['Go there, or look closer', ['Click']],
      ['Zoom', ['Wheel', '+', '−']],
      ['Leave', ['Esc']],
    ],
  ],
];

const isMac = /Mac|iPhone|iPad/.test(navigator.userAgent);

export function ShortcutsDialog() {
  const open = useEditor((s) => s.dialog === 'keys');
  const setDialog = useEditor((s) => s.setDialog);
  return (
    <Dialog open={open} title="Keyboard shortcuts" onClose={() => setDialog(null)}>
      <div className="keys">
        {GROUPS.map(([title, keys]) => (
          <section key={title}>
            <h3>{title}</h3>
            <dl>
              {keys.map(([what, combinations]) => (
                <div key={what} style={{ display: 'contents' }}>
                  <dt>{what}</dt>
                  <dd>
                    {combinations.map((k, i) => (
                      <span key={k}>
                        {i > 0 && ' or '}
                        <kbd>{isMac ? k.replace('Ctrl', '⌘') : k}</kbd>
                      </span>
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
