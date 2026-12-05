import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PlatformReading from '../components/literacy/PlatformReading';
import { mockApi } from './utils';

const ok = (data) => ({ status: 'success', data });

describe('platform reading summary', () => {
  it('shows reading levels per grade as bars in grade order, with counts only', async () => {
    mockApi({
      'GET /api/super-admin/literacy/summary': ok({
        summary: {
          year: 2026,
          term: 3,
          assessments: 30,
          learners_assessed: 24,
          grades: [
            { grade: '2', on_track: 1, needs_support: 4, urgent: 1, no_level: 0 },
            { grade: 'R', on_track: 0, needs_support: 0, urgent: 0, no_level: 6 },
            { grade: '1', on_track: 3, needs_support: 2, urgent: 1, no_level: 0 },
          ],
          schools: [{ school_name: 'Sunflower Primary', assessments: 30, learners_assessed: 24 }],
        },
      }),
    });
    render(
      <MemoryRouter>
        <PlatformReading />
      </MemoryRouter>
    );

    const bars = await screen.findAllByRole('img', { name: /^Grade/ });
    expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Grade R: 6 no level yet',
      'Grade 1: 3 on track, 2 needs support, 1 needs urgent support',
      'Grade 2: 1 on track, 4 needs support, 1 needs urgent support',
    ]);
    const table = screen.getByRole('table', { name: 'Reading levels per grade across schools, term 3' });
    expect(within(table).getAllByRole('row')).toHaveLength(4);
    expect(screen.getByText('30 assessments · 24 learners')).toBeInTheDocument();
  });
});
