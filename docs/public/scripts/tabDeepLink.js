// Starlight renders each tab as a link to `#tab-panel-<group>-<index>`, but
// it never reads that hash on load, so a copied tab link always opens on the
// first tab. Open the tab named by the hash, and keep the hash updated when
// a tab is selected so the address bar can be copied as a link to that tab.
document.addEventListener('DOMContentLoaded', () => {
    const tabSelector = 'starlight-tabs [role="tab"]';

    const setHash = (tab) => {
        const hash = tab?.getAttribute('href');
        if (hash && window.location.hash !== hash) {
            history.replaceState(null, '', hash);
        }
    };

    const openTabFromHash = () => {
        if (!/^#tab-panel-\d+-\d+$/.test(window.location.hash)) return;
        const tab = document.querySelector(`${tabSelector}[href="${window.location.hash}"]`);
        if (tab && tab.getAttribute('aria-selected') !== 'true') {
            tab.click();
        }
    };

    openTabFromHash();
    window.addEventListener('hashchange', openTabFromHash);

    document.body.addEventListener('click', (e) => {
        setHash(e.target.closest?.(tabSelector));
    });

    // Arrow/Home/End keys switch tabs without a click.
    document.body.addEventListener('keydown', (e) => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        const tab = e.target.closest?.(tabSelector);
        if (!tab) return;
        setTimeout(() => {
            setHash(tab.closest('starlight-tabs')?.querySelector('[role="tab"][aria-selected="true"]'));
        });
    });
});
