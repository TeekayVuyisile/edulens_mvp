import { LuActivity } from 'react-icons/lu';
import { formatDay, formatTime } from '../../lib/format';
import EmptyState from './EmptyState';

const ROLE_NAMES = { super_admin: 'Platform admin', school_admin: 'School admin', teacher: 'Teacher', parent: 'Parent' };

/** "recorded marks", "recorded marks twice", "recorded marks 5 times". */
const activitySentence = ({ description, count = 1 }) => {
  const text = description.charAt(0).toLowerCase() + description.slice(1);
  if (count === 2) return `${text} twice`;
  return count > 2 ? `${text} ${count} times` : text;
};

/** Entries (newest first) under "Today", "Yesterday" or a date. */
const byDay = (items) => {
  const days = [];
  for (const item of items) {
    const day = formatDay(item.created_at);
    if (days.at(-1)?.day !== day) days.push({ day, items: [] });
    days.at(-1).items.push(item);
  }
  return days;
};

/**
 * What people changed, grouped by day: "Thandi Nkosi recorded marks 3 times · 09:10–11:45".
 * items: [{ id, actor, role?, description, count?, first_at?, school_name?, created_at }];
 * null while loading. Runs of the same change are folded into one item by the server.
 */
const ActivityFeed = ({ items, showSchool = false, emptyText = 'Changes made by admins and teachers show up here.' }) => {
  if (items && items.length === 0) {
    return (
      <EmptyState compact icon={LuActivity} title="Nothing yet">
        {emptyText}
      </EmptyState>
    );
  }

  return (
    <div className="el-feed">
      {byDay(items ?? []).map(({ day, items: dayItems }) => (
        <section key={day} className="el-feed__day" aria-label={day}>
          <h3 className="el-feed__day-title">{day}</h3>
          <ol className="el-feed__list">
            {dayItems.map((item) => {
              const time =
                item.count > 1 && item.first_at && formatTime(item.first_at) !== formatTime(item.created_at)
                  ? `${formatTime(item.first_at)}–${formatTime(item.created_at)}`
                  : formatTime(item.created_at);
              return (
                <li key={item.id} className="el-feed__item">
                  <span className="el-feed__dot" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="mb-0">
                      <span className="fw-semibold">{item.actor ?? 'Someone'}</span> {activitySentence(item)}
                    </p>
                    <p className="el-cell-secondary mb-0">
                      {[showSchool && item.school_name, !showSchool && ROLE_NAMES[item.role], time].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
};

export default ActivityFeed;
