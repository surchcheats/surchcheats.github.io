(() => {
    const trigger = document.querySelector('.sd-menu-button');
    const navigation = document.getElementById('mobile-navigation');
    const menuIcon = trigger.innerHTML;
    const closeIcon = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

    function showMenu(open) {
        navigation.hidden = !open;
        trigger.innerHTML = open ? closeIcon : menuIcon;
        trigger.setAttribute('aria-expanded', String(open));
        trigger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    }
    trigger.addEventListener('click', () => showMenu(navigation.hidden));
    navigation.addEventListener('click', () => showMenu(false));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !navigation.hidden) {
            showMenu(false);
            trigger.focus();
        }
    });
    document.addEventListener('click', event => {
        if (!navigation.hidden && !event.composedPath().includes(trigger.closest('.sd-site-header'))) showMenu(false);
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', () => showMenu(false));

})();
