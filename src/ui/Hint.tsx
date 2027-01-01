import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { useWalk } from '../store/walk';

/** One line on what to do next with the current tool. */
export function Hint() {
  const { tool, draft, line } = useEditor();
  const empty = useDesign((s) => Object.keys(s.design.walls).length === 0);
  const walking = useWalk((s) => s.walker !== null);
  let text: string | null = null;
  // Left out on touch screens, where there is usually no keyboard.
  let keys = '';
  if (walking) {
    text = 'Drag to look around.';
    keys = 'Walk with W A S D or the arrow keys, Shift to hurry, Esc to leave.';
  } else if (tool.type === 'wall') {
    text = draft ? 'Click to place the next corner.' : 'Click where the wall starts.';
    if (draft) keys = 'Or type a length and press Enter. Esc to finish.';
  } else if (tool.type === 'room') {
    text = draft ? 'Click the opposite corner.' : 'Drag out a rectangle for the room.';
  } else if (tool.type === 'measure') {
    text = draft ? 'Click where to measure to.' : 'Click where to measure from.';
  } else if (tool.type === 'label') {
    text = 'Click where the text goes.';
  } else if (tool.type === 'opening') {
    text = 'Click a wall to place it.';
    keys = 'Esc to stop.';
  } else if (tool.type === 'item') {
    text = 'Click to place it.';
    keys = 'Q and E rotate, Shift-click places several, Esc to stop.';
  } else if (tool.type === 'trace') {
    text =
      tool.mode === 'move'
        ? 'Drag the picture into place.'
        : line
          ? 'Type the real length of the line in the panel.'
          : 'Click both ends of something whose length you know.';
  } else if (empty) {
    text = 'Start with the Room tool, or draw wall by wall.';
  }
  return (
    text && (
      <p className="canvas-hint" role="status">
        {text} {keys && <span>{keys}</span>}
      </p>
    )
  );
}
