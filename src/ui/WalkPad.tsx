import { ArrowDown, ArrowUp, RotateCcw, RotateCw } from 'lucide-react';
import { useEffect } from 'react';
import { held, type Movement } from '../store/walk';

const BUTTONS: [Movement, string, typeof ArrowUp][] = [
  ['turnLeft', 'Turn left', RotateCcw],
  ['forward', 'Walk forward', ArrowUp],
  ['turnRight', 'Turn right', RotateCw],
  ['back', 'Walk back', ArrowDown],
];

/** Buttons for walking without a keyboard. */
export function WalkPad({ onPress }: { onPress: () => void }) {
  useEffect(() => () => held.clear(), []);
  return (
    <div className="walk-pad">
      {BUTTONS.map(([movement, label, Icon]) => {
        const release = () => held.delete(movement);
        return (
          <button
            key={movement}
            type="button"
            className={movement}
            aria-label={label}
            title={label}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              held.add(movement);
              onPress();
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onContextMenu={(e) => e.preventDefault()}
          >
            <Icon size={20} />
          </button>
        );
      })}
    </div>
  );
}
