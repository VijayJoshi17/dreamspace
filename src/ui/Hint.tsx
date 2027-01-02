import { areaKind } from '../catalog/garden';
import { useDesign } from '../store/design';
import { useEditor } from '../store/editor';
import { useWalk } from '../store/walk';

/** One line on what to do next with the current tool. */
export function Hint() {
  const { tool, draft, corners, line } = useEditor();
  const empty = useDesign((s) => Object.keys(s.design.walls).length === 0);
  // Nobody needs to be told twice, and it would cover the view.
  const walking = useWalk((s) => s.walker !== null && !s.moved);
  let text: string | null = null;
  // Left out on touch screens, where there is usually no keyboard.
  let keys = '';
  if (walking) {
    text = 'Drag to look around. Tap the floor to go there, or anything to see it up close';
    keys = 'W A S D or the arrow keys walk, Shift hurries, the wheel zooms';
  } else if (tool.type === 'wall') {
    text = draft ? 'Click to place the next corner' : 'Click where the wall starts';
    if (draft) keys = 'Or type a length and press Enter, Esc to finish';
  } else if (tool.type === 'room') {
    text = draft ? 'Click the opposite corner' : 'Drag out a rectangle for the room';
  } else if (tool.type === 'area') {
    const path = areaKind(tool.kind).width !== undefined;
    if (corners.length === 0) {
      text = path ? 'Click where it starts' : 'Drag out a rectangle, or click the first corner';
    } else if (corners.length < (path ? 2 : 3)) text = 'Click the next corner';
    else {
      text = path
        ? 'Click the next corner, or the last one again to finish'
        : 'Click the next corner, or the first one to finish';
      keys = 'Enter also finishes, Esc starts over';
    }
  } else if (tool.type === 'measure') {
    text = draft ? 'Click where to measure to' : 'Click where to measure from';
  } else if (tool.type === 'label') {
    text = 'Click where the text goes';
  } else if (tool.type === 'opening') {
    text = 'Click a wall to place it';
    keys = 'Esc to stop';
  } else if (tool.type === 'item') {
    text = 'Click to place it';
    keys = 'Q and E rotate, Shift-click places several, Esc to stop';
  } else if (tool.type === 'trace') {
    text =
      tool.mode === 'move'
        ? 'Drag the picture into place'
        : line
          ? 'Type the real length of the line in the panel'
          : 'Click both ends of something whose length you know';
  } else if (empty) {
    text = 'Start with the Room tool, or draw wall by wall';
  }
  return (
    text && (
      <p className={walking ? 'canvas-hint walking' : 'canvas-hint'} role="status">
        {text}
        {keys && <span>{keys}</span>}
      </p>
    )
  );
}
