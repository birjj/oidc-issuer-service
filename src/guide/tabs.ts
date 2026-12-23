// The flows on /how-oidc-works, one at a time. The page itself has a row of
// links and all of the flows below it, so everything is there without this
// script. The script turns the links into tabs. The address keeps the chosen
// flow, so a link to one opens it.

/** Turns links to elements on the page into tabs that show one of them. */
export function initFlowTabs(list: HTMLElement) {
  const tabs = [...list.querySelectorAll('a')].map((link) => {
    const panel = document.getElementById(link.hash.slice(1))!;
    link.id = `${panel.id}-tab`;
    link.setAttribute('role', 'tab');
    link.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', link.id);
    return { link, panel };
  });
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-labelledby', 'flows');

  const select = (index: number) => {
    tabs.forEach(({ link, panel }, i) => {
      link.setAttribute('aria-selected', String(i === index));
      link.tabIndex = i === index ? 0 : -1;
      panel.hidden = i !== index;
    });
  };
  const choose = (index: number) => {
    select(index);
    history.replaceState(null, '', tabs[index]!.link.hash);
  };
  const fromAddress = () => tabs.findIndex(({ link }) => link.hash === location.hash);

  tabs.forEach(({ link }, index) => {
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      choose(index);
    });
    link.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const next = {
        ArrowRight: index === last ? 0 : index + 1,
        ArrowLeft: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
        ' ': index,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      choose(next);
      tabs[next]!.link.focus();
    });
  });

  const follow = () => {
    const index = fromAddress();
    if (index === -1) return;
    select(index);
    tabs[index]!.panel.scrollIntoView();
  };
  window.addEventListener('hashchange', follow);
  select(0);
  follow();
}
