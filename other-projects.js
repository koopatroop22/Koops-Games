/*
 * Add your websites to this list. Each entry needs a name and URL.
 * Example: { name: 'My Portfolio', url: 'https://example.com', description: 'Design and development work' }
 */
window.KoopsOtherProjects = [
  { name: 'Koops Food', url: 'https://koopsfood.squaremouse.co.uk', description: 'A mockup food website to experiment with accounts and graphs' },
];

(() => {
  const button = document.getElementById('btn-other-projects');
  const modal = document.getElementById('other-projects-modal');
  const list = document.getElementById('other-projects-list');
  const closeButton = document.getElementById('btn-close-other-projects');
  if (!button || !modal || !list || !closeButton) return;

  const projects = Array.isArray(window.KoopsOtherProjects) ? window.KoopsOtherProjects : [];
  const validProjects = projects.flatMap((project) => {
    if (!project || typeof project.name !== 'string' || typeof project.url !== 'string') return [];
    try { 
      const url = new URL(project.url, window.location.href);
      if (!['http:', 'https:'].includes(url.protocol)) return [];
      return [{ ...project, url: url.href }];
    } catch {
      return [];
    }
  });

  function openModal() {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    modal.setAttribute('aria-hidden', 'false');
    closeButton.focus();
  }
  function closeModal() {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    modal.setAttribute('aria-hidden', 'true');
    button.focus();
  }

  if (!validProjects.length) {
    const message = document.createElement('p');
    message.className = 'rounded-xl border border-white/10 bg-white/5 px-4 py-5 text-sm text-stone-400';
    message.textContent = 'No projects have been added yet. Add your project names and website links in other-projects.js.';
    list.append(message);
  } else {
    validProjects.forEach((project) => {
      const link = document.createElement('a');
      link.href = project.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'block rounded-xl border border-amber-400/20 bg-white/5 p-4 transition hover:border-amber-400/60 hover:bg-amber-400/10';
      const title = document.createElement('span');
      title.className = 'block font-semibold text-stone-900 dark:text-white';
      title.textContent = project.name.trim();
      link.append(title);
      if (typeof project.description === 'string' && project.description.trim()) {
        const description = document.createElement('span');
        description.className = 'mt-1 block text-sm text-stone-600 dark:text-stone-300';
        description.textContent = project.description.trim();
        link.append(description);
      }
      const address = document.createElement('span');
      address.className = 'mt-2 block break-all font-mono text-xs text-amber-700 dark:text-amber-300';
      address.textContent = project.url;
      link.append(address);
      list.append(link);
    });
  }

  button.addEventListener('click', openModal);
  closeButton.addEventListener('click', closeModal);
  modal.addEventListener('click', (event) => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
  });
})();
