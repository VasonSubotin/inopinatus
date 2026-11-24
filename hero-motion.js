'use strict';

(() => {
  const root = document.documentElement;
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const scene = document.querySelector('.hero-sequence');
  const hero = scene?.querySelector('.hero');
  const video = scene?.querySelector('.hero-video');
  const toggle = scene?.querySelector('.film-toggle');
  const heroActions = scene ? [...scene.querySelectorAll('.hero-content a, .hero-bottom a')] : [];
  const saveData = navigator.connection?.saveData === true;
  const clamp = value => Math.min(1, Math.max(0, value));

  let userReduced = false;
  try {
    userReduced = sessionStorage.getItem('seaqr-reduce-motion') === 'true';
  } catch {}

  let enabled = false;
  let scheduled = false;
  let heroOnScreen = !!scene && scene.getBoundingClientRect().top < innerHeight;
  let userPaused = false;
  let manualPlay = false;
  let playPending = false;

  function updateFilmButton() {
    if (!toggle || !video) return;
    const playing = !video.paused;
    toggle.setAttribute('aria-label', playing ? 'Pause background video' : 'Play background video');
    toggle.querySelector('.film-toggle-label').textContent = playing ? 'Pause film' : 'Play film';
    toggle.querySelector('.film-toggle-icon').textContent = playing ? 'Ⅱ' : '▶';
  }

  async function syncFilm() {
    if (!video) return;
    const automaticPlayback = enabled && !saveData;
    const shouldPlay = (automaticPlayback || manualPlay) && !userPaused && heroOnScreen && !document.hidden;
    if (!shouldPlay) {
      video.pause();
      updateFilmButton();
      return;
    }
    if (video.paused && !playPending) {
      playPending = true;
      video.muted = true;
      if (!video.getAttribute('src')) video.src = video.dataset.src;
      try {
        await video.play();
        if (document.hidden || !heroOnScreen || userPaused || (!enabled && !manualPlay)) video.pause();
      } catch {
        // Autoplay may be blocked; the play control still works over the poster.
      } finally {
        playPending = false;
        updateFilmButton();
      }
    }
  }

  function updateScroll() {
    scheduled = false;
    if (!enabled || !scene || !hero) return;
    const sceneRect = scene.getBoundingClientRect();
    const stageHeight = hero.offsetHeight || 0;
    const p = clamp(-sceneRect.top / Math.max(1, sceneRect.height - stageHeight));
    const small = innerWidth <= 800;
    hero.style.setProperty('--film-inset', `${p * (small ? 14 : 40)}px`);
    hero.style.setProperty('--film-footer', `${p * (small ? 73 : 88)}px`);
    hero.style.setProperty('--film-scale', String(1.055 - p * 0.055));
    hero.style.setProperty('--copy-opacity', String(clamp(1 - p * 1.7)));
    hero.style.setProperty('--copy-shift', `${-p * 72}px`);
    hero.style.setProperty('--bottom-opacity', String(clamp(1 - p * 2)));
    hero.style.setProperty('--outro-opacity', String(clamp((p - 0.45) / 0.4)));
    const hidden = p > 0.58;
    if (hero.classList.contains('hero-copy-hidden') !== hidden) {
      hero.classList.toggle('hero-copy-hidden', hidden);
      heroActions.forEach(action => { action.inert = hidden; });
    }
  }

  function requestUpdate() {
    if (!scheduled && enabled) {
      scheduled = true;
      requestAnimationFrame(updateScroll);
    }
  }

  function configureMotion() {
    enabled = !preference.matches && !userReduced && 'IntersectionObserver' in window;
    root.classList.toggle('motion-enabled', enabled);
    if (!enabled && hero) {
      hero.classList.remove('hero-copy-hidden');
      heroActions.forEach(action => { action.inert = false; });
      hero.style.setProperty('--copy-opacity', '1');
      hero.style.setProperty('--copy-shift', '0px');
      hero.style.setProperty('--bottom-opacity', '1');
      hero.style.setProperty('--film-inset', '0px');
      hero.style.setProperty('--film-footer', '0px');
      hero.style.setProperty('--outro-opacity', '0');
      if (!manualPlay) video?.classList.remove('is-ready');
    }
    syncFilm();
    requestUpdate();
  }

  if (video) {
    if (toggle) toggle.hidden = false;
    video.addEventListener('playing', () => {
      video.classList.add('is-ready');
      updateFilmButton();
    });
    video.addEventListener('pause', updateFilmButton);
    video.addEventListener('error', () => {
      video.classList.remove('is-ready');
      if (toggle) toggle.hidden = true;
    });
    toggle?.addEventListener('click', () => {
      if (!video.paused) {
        userPaused = true;
        manualPlay = false;
      } else {
        userPaused = false;
        manualPlay = true;
      }
      syncFilm();
    });
    if ('IntersectionObserver' in window && hero) {
      const observer = new IntersectionObserver(entries => {
        heroOnScreen = entries[0].isIntersecting;
        syncFilm();
      }, { threshold: 0 });
      observer.observe(hero);
    }
    document.addEventListener('visibilitychange', syncFilm);
  }

  preference.addEventListener('change', () => {
    if (preference.matches) {
      manualPlay = false;
      userPaused = false;
    }
    configureMotion();
  });
  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate, { passive: true });
  window.addEventListener('pageshow', requestUpdate);
  configureMotion();
  if (enabled && scene && scrollY < 80) root.classList.add('hero-intro');
})();
