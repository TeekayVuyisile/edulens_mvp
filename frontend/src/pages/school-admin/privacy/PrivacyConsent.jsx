import { useOutletContext } from 'react-router-dom';
import { CONSENT_PURPOSES } from '../../../lib/privacy';
import BandBars from '../../../components/charts/BandBars';

const CONSENT_BANDS = [
  { key: 'given', label: 'Agreed' },
  { key: 'declined', label: 'Declined' },
  { key: 'not_answered', label: 'Not answered' },
];

/** Privacy › Consent: what parents agreed to, per purpose. */
const PrivacyConsent = () => {
  const { data } = useOutletContext();
  return (
    <section className="el-panel" aria-labelledby="consent-heading">
      <header className="el-panel__header">
        <div>
          <h2 id="consent-heading" className="el-panel__title">
            Parents’ consent
          </h2>
          <p className="el-panel__subtitle">
            For learners at the school now. Parents answer in the app; record paper forms on a learner’s Details &amp; family tab.
          </p>
        </div>
      </header>
      <div className="el-panel__body">
        <BandBars
          label="Parents’ consent per purpose"
          bands={CONSENT_BANDS}
          unit="learner"
          figure={(counts, sum) => (
            <>
              <strong className="tabular-nums">{counts.given}</strong>
              <span className="el-cell-secondary"> of {sum} agreed</span>
            </>
          )}
          rows={CONSENT_PURPOSES.map(({ key, label }) => ({
            id: key,
            name: label,
            meta: key === 'messaging' ? 'Declined if any parent turned messages off' : undefined,
            counts: data.consents[key],
          }))}
        />
      </div>
    </section>
  );
};

export default PrivacyConsent;
