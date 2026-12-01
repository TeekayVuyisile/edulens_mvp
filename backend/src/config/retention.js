import pool from './database.js';
import { retentionYears } from '../services/privacy.js';
import { runRetention } from '../services/retention.js';

// The data retention job (services/retention.js), for every school.
//
//   npm run retention              reports how many learner records are due
//   npm run retention -- --apply   anonymises them, anonymises long-gone parent
//                                  accounts and deletes old activity log entries
//
// Run it on a schedule (e.g. a monthly cron job). School admins can also
// anonymise their own school's due records from the Privacy page.

const apply = process.argv.includes('--apply');

try {
  const result = await runRetention({ apply });
  const years = retentionYears();
  if (!result.applied) {
    console.log(`${result.learners} learner record(s) have been gone for more than ${years} years. Run with --apply to anonymise them.`);
  } else {
    console.log(
      `Anonymised ${result.learners} learner record(s) and ${result.parents} parent account(s); ` +
        `deleted ${result.activityLogs} activity log entries older than ${years} years.`
    );
  }
} catch (error) {
  console.error('Retention job failed:', error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
