/* Mount the portal before enabling legacy-page interactions. The head stylesheet
   supplies the pre-paint loading view; this script handles completion and failure. */
(()=>{'use strict';
const root=document.documentElement;
function enhanceLegacy(){
 if(root.dataset.webgamesLegacyReady)return;
 root.dataset.webgamesLegacyReady='1';
const viewer = document.getElementById('viewer');
    const media = document.getElementById('viewer-media');
    const caption = document.getElementById('viewer-caption');

    if (viewer && media && caption) {
    document.querySelectorAll('a.zoom').forEach(link => {
      link.addEventListener('click', event => {
        if (
          event.button !== 0 ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.altKey
        ) {
          return;
        }

        if (typeof viewer.showModal !== 'function') {
          return;
        }

        event.preventDefault();

        const picture = link.firstElementChild.cloneNode(true);

        const img = picture.matches('img')
          ? picture
          : picture.querySelector('img');

        img.loading = 'eager';
        media.replaceChildren(picture);

        const figcaption = link
          .closest('figure')
          .querySelector('figcaption');

        caption.textContent = Array
          .from(
            figcaption.childNodes,
            node => node.textContent.trim()
          )
          .filter(Boolean)
          .join(' ');

        viewer.showModal();
      });
    });

    document
      .getElementById('viewer-close')
      .addEventListener('click', () => {
        viewer.close();
      });

    viewer.addEventListener('click', event => {
      if (event.target !== viewer) {
        return;
      }

      const rect = viewer.getBoundingClientRect();

      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      ) {
        viewer.close();
      }
    });

    }

// Progressive enhancement: the complete page also works without JavaScript.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
if ('IntersectionObserver' in window && !reduceMotion.matches) {
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      entry.target.classList.replace('reveal-pending', 'reveal-visible');
      revealObserver.unobserve(entry.target);
    }
  }, {threshold: .06, rootMargin: '0px 0px 40px 0px'});
  for (const el of document.querySelectorAll('.game-card, .panel, .shot-card, .roadmap-grid article')) {
    if (el.getBoundingClientRect().top > window.innerHeight) {
      el.classList.add('reveal-pending'); revealObserver.observe(el);
    }
  }
  reduceMotion.addEventListener('change', event => {
    if (event.matches) document.querySelectorAll('.reveal-pending').forEach(el => el.classList.remove('reveal-pending'));
  });
}
if ('IntersectionObserver' in window) {
  const navLinks = Array.from(document.querySelectorAll('.game-nav a[href^="#"]'));
  const navObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      navLinks.forEach(link => {
        if (link.hash === '#' + entry.target.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
  }, {rootMargin: '-15% 0px -65% 0px'});
  navLinks.forEach(link => { const section = document.querySelector(link.hash); if (section) navObserver.observe(section); });
}

const film = document.getElementById('game-film');
const filmStart = document.getElementById('video-start');
if (film && filmStart) {
  film.controls = false;
  filmStart.hidden = false;
  filmStart.addEventListener('click', async () => {
    filmStart.hidden = true;
    film.controls = true;
    try { await film.play(); }
    catch { filmStart.hidden = false; }
  });
}
}
const homepage=/^(www\.)?damiancraft\.com$/.test(location.hostname)&&/^\/(index\.html)?$/.test(location.pathname);
if(document.querySelector('[data-portal]'))return;
if(!homepage){root.dataset.portalFallback='1';enhanceLegacy();return;}
if(root.dataset.portalLoading==='1')return;
root.dataset.portalLoading='1';document.body.setAttribute('aria-busy','true');
let settled=false,watchdog;
const clean=()=>{clearTimeout(watchdog);document.removeEventListener('webgames:portal-mounted',mounted);document.removeEventListener('webgames:portal-failed',failed);root.removeAttribute('data-portal-loading');document.body.removeAttribute('aria-busy')};
function mounted(){if(settled)return;settled=true;clean();root.removeAttribute('data-portal-fallback')}
function failed(){
 if(settled)return;
 if(document.querySelector('body[data-portal]')){mounted();return}
 settled=true;clean();root.dataset.portalFallback='1';enhanceLegacy();
}
document.addEventListener('webgames:portal-mounted',mounted);
document.addEventListener('webgames:portal-failed',failed);
watchdog=setTimeout(failed,10000);
const script=document.createElement('script');
script.src='https://jpk-hash.github.io/damiancraft-downloads/site-assets/portal-v3.js?v=toni3';
script.onerror=failed;
document.head.append(script);
})();
