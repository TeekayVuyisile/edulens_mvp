// Confirmations for the actions on a literacy form, shared by the list and the form page.
// Each run(mutate, form) returns the useMutation result.

const url = (form) => `/api/super-admin/literacy/forms/${form.form_id}`;

export const formActions = {
  copy: {
    title: (form) => `Copy “${form.title}”?`,
    body: () => 'The copy is a draft with the same content, so you can change it and publish it as a new version.',
    confirmLabel: 'Make a copy',
    variant: 'primary',
    run: (mutate, form) => mutate.run('post', `${url(form)}/copy`),
  },
  publish: {
    title: (form) => `Publish “${form.title}”?`,
    body: () =>
      'Teachers will be able to use it straight away. A published form can’t be changed, because results point at its items; make a copy to change it later.',
    confirmLabel: 'Publish',
    variant: 'primary',
    run: (mutate, form) => mutate.run('patch', `${url(form)}/status`, { status: 'published' }),
  },
  archive: {
    title: (form) => `Archive “${form.title}”?`,
    body: () => 'Teachers won’t see it for new assessments. Results already recorded with it are kept, and you can publish it again later.',
    confirmLabel: 'Archive',
    variant: 'primary',
    run: (mutate, form) => mutate.run('patch', `${url(form)}/status`, { status: 'archived' }),
  },
  delete: {
    title: (form) => `Delete “${form.title}”?`,
    body: (form) =>
      form.result_count > 0
        ? 'Learners’ results use this form, so it can’t be deleted. Archive it instead.'
        : 'This can’t be undone.',
    confirmLabel: 'Delete',
    variant: 'danger',
    run: (mutate, form) => mutate.run('delete', url(form)),
  },
};
