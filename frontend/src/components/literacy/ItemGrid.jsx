import { SUBTASKS } from '../../lib/literacy';

/**
 * The letters, words or story the learner reads, in the same rows as their printed sheet.
 *
 * mode:
 *   idle       shown, not tappable (before the timer starts)
 *   mark       tap an item to mark it wrong (or right again)
 *   pick-last  tap the last item the learner read
 *   review     read-only result; wrong items crossed out, unread ones faded
 *   correct    like review, but wrong marks up to the last item can still be changed
 */
const ItemGrid = ({ subtask, items, incorrect = [], last = null, mode = 'idle', onItem }) => {
  const def = SUBTASKS[subtask];
  const wrong = new Set(incorrect);
  const noun = def.itemNoun?.[0] ?? 'item';
  const tappable = mode === 'mark' || mode === 'pick-last' || mode === 'correct';
  const isPassage = def.kind === 'passage';

  return (
    <ol
      className={`el-items ${isPassage ? 'el-items--passage' : 'el-items--grid'} is-${mode}`}
      style={isPassage ? undefined : { '--el-items-columns': def.columns ?? 10 }}
      aria-label={
        mode === 'pick-last'
          ? `Choose the last ${noun} the learner read`
          : `${def.label}: ${items.length} ${def.itemNoun?.[1] ?? 'items'}`
      }
    >
      {items.map((item, index) => {
        const isWrong = wrong.has(index);
        const unread = last !== null && index > last;
        const state = [isWrong ? 'is-wrong' : '', unread ? 'is-unread' : '', index === last ? 'is-last' : ''].join(' ');
        const description = `${noun} ${index + 1}, ${item}${isWrong ? ', wrong' : ''}${unread ? ', not read' : ''}${index === last ? ', last read' : ''}`;
        const canTap = tappable && !(mode === 'correct' && unread);
        return (
          <li key={index} className="el-items__cell">
            {canTap ? (
              <button
                type="button"
                className={`el-items__item ${state}`}
                aria-label={description}
                aria-pressed={mode === 'pick-last' ? index === last : isWrong}
                onClick={() => onItem(index)}
              >
                {item}
              </button>
            ) : (
              <span className={`el-items__item ${state}`}>
                <span aria-hidden="true">{item}</span>
                <span className="visually-hidden">{description}</span>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
};

export default ItemGrid;
