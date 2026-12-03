/* =====================================================================
   MyDoc France — site vitrine · direction « COCKPIT » · script commun
   Un seul fichier pour toutes les pages : chaque bloc vérifie que ses
   éléments existent. Aucune bibliothèque, aucun service tiers.

   Sommaire
   01. Outils, mode posé, cadence     08. Démonstration (téléphone)
   02. Menu mobile, année             09. Comment ça marche (scène épinglée)
   03. En-tête, barre de lecture      10. Pointeur : halo, inclinaison, aimant
   04. Veille des blocs à l'écran     11. Filets de sécurité
   05. Apparitions, titres cinétiques 12. Contenus de l'administration
   06. Compteurs                      13. Mesure d'audience
   07. Toile du haut de page

   Règles : rien n'est caché sans ce script (classe html.js) ; en mouvement
   réduit ou dans l'éditeur de l'administration (html.pose), tout est visible,
   sans découpage de texte ni scène épinglée ; les boucles s'arrêtent hors de
   l'écran et quand l'onglet est caché.
   ===================================================================== */
(() => {
  'use strict';

  /* ---------- 01. Outils, mode posé, cadence ---------- */
  const racine = document.documentElement;
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const mq = (q) => (window.matchMedia ? window.matchMedia(q) : { matches: false });
  const editeur = () => !!window.MYDOC_EDITOR || racine.classList.contains('cms-editor');
  const mouvementReduit = mq('(prefers-reduced-motion: reduce)');
  const pointeurFin = mq('(hover: hover) and (pointer: fine)');
  const petitEcran = mq('(max-width: 900px), (pointer: coarse)');

  // Mode posé : mouvement réduit ou éditeur visuel. Tout est visible et stable, aucune boucle.
  let pose = mouvementReduit.matches || editeur();
  racine.classList.add('js');
  if (pose) racine.classList.add('pose');

  // Passage en mode posé en cours de route (réglage changé, éditeur détecté tard, erreur) :
  // chaque bloc inscrit ici de quoi défaire ses états cachés.
  const figeurs = [];
  const figer = () => {
    if (pose) return;
    pose = true;
    racine.classList.add('pose');
    figeurs.forEach((f) => { try { f(); } catch (e) { /* on continue */ } });
  };

  // Cadence : les suivis sont rejoués au plus une fois par image après un défilement ou un
  // redimensionnement. Ils lisent des positions réelles (pas d'observateur qui pourrait se taire).
  const suivis = [];
  let enAttente = false;
  const passer = () => {
    enAttente = false;
    suivis.forEach((f) => { try { f(); } catch (e) { figer(); } });
  };
  const planifier = () => {
    if (enAttente) return;
    enAttente = true;
    requestAnimationFrame(passer);
    // Filet : si le navigateur ne dessine pas d'image (page en arrière-plan, aperçu), la passe
    // a lieu quand même : rien ne reste caché.
    setTimeout(() => { if (enAttente) passer(); }, 250);
  };

  /* ---------- 02. Menu mobile, année du pied de page ---------- */
  (() => {
    const burger = $('.burger');
    const menu = $('.menu');
    if (!burger || !menu) return;
    if (!menu.id) menu.id = 'menu-principal';
    burger.setAttribute('aria-controls', menu.id);
    const regler = (ouvert, rendreFocus) => {
      menu.classList.toggle('open', ouvert);
      burger.setAttribute('aria-expanded', ouvert ? 'true' : 'false');
      burger.setAttribute('aria-label', ouvert ? 'Fermer le menu' : 'Ouvrir le menu');
      if (!ouvert && rendreFocus) burger.focus();
    };
    const ouvert = () => menu.classList.contains('open');
    burger.addEventListener('click', () => regler(!ouvert(), false));
    menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => regler(false, false)));
    // Clavier : Échap ferme et rend le focus au bouton ; un clic ailleurs ferme aussi.
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && ouvert()) regler(false, true);
    });
    document.addEventListener('click', (e) => {
      if (ouvert() && !menu.contains(e.target) && !burger.contains(e.target)) regler(false, false);
    });
    window.addEventListener('resize', () => {
      if (ouvert() && window.innerWidth > 900) regler(false, false);
    });
  })();

  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  /* ---------- 03. En-tête : état « défilé », barre de lecture, lien de la section en cours ---------- */
  (() => {
    const nav = $('.nav');
    const ici = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const ancres = [];
    $$('.menu a[href]').forEach((a) => {
      if (a.classList.contains('btn')) return;
      const href = a.getAttribute('href') || '';
      const i = href.indexOf('#');
      const page = (i < 0 ? href : href.slice(0, i)).split('/').pop().toLowerCase();
      if (i >= 0) {
        const cible = (!page || page === ici) && document.getElementById(href.slice(i + 1));
        if (cible) ancres.push({ a, cible });
      } else if (page && page === ici) {
        a.classList.add('is-current');
        a.setAttribute('aria-current', 'page');
      }
    });
    suivis.push(() => {
      const y = window.scrollY || racine.scrollTop || 0;
      racine.classList.toggle('scrolled', y > 40);
      const max = racine.scrollHeight - window.innerHeight;
      if (nav) nav.style.setProperty('--lecture', max > 4 ? borne(y / max).toFixed(4) : '0');
      const repere = window.innerHeight * 0.4;
      ancres.forEach(({ a, cible }) => {
        const r = cible.getBoundingClientRect();
        a.classList.toggle('is-current', r.height > 0 && r.top <= repere && r.bottom > repere);
      });
    });
  })();

  /* ---------- 04. Veille : savoir si un bloc est à l'écran ---------- */
  // Hors de l'écran, le bloc reçoit .hors-champ (ses boucles CSS se mettent en pause) et sa
  // fonction est prévenue (les boucles du script s'arrêtent).
  const veilles = [];
  const veiller = (el, fn) => { if (el) veilles.push({ el, fn, vu: null }); };
  suivis.push(() => {
    const H = window.innerHeight;
    veilles.forEach((v) => {
      const r = v.el.getBoundingClientRect();
      const vu = (r.width > 0 || r.height > 0) && r.bottom > -60 && r.top < H + 60;
      if (vu === v.vu) return;
      v.vu = vu;
      v.el.classList.toggle('hors-champ', !vu);
      if (v.fn) v.fn(vu);
    });
  });
  veiller($('.cta'));

  /* ---------- 05. Apparitions au défilement et titres cinétiques ---------- */
  // File d'attente : fn(rang) est appelée quand l'élément arrive dans l'écran (ou s'il est déjà
  // au-dessus). Le rang sert à décaler en cascade les éléments arrivés ensemble.
  const arrivees = [];
  const guetter = (el, fn) => arrivees.push({ el, fn });
  suivis.push(() => {
    if (!arrivees.length) return;
    const seuil = window.innerHeight * 0.9;
    const pretes = [];
    for (let i = 0; i < arrivees.length; i++) {
      const r = arrivees[i].el.getBoundingClientRect();
      if ((r.width > 0 || r.height > 0) && r.top < seuil) {
        pretes.push({ item: arrivees[i], dessus: r.bottom < 0 });
        arrivees.splice(i--, 1);
      }
    }
    let rang = 0;
    pretes.forEach((p) => p.item.fn(p.dessus ? 0 : Math.min(rang++, 6)));
  });

  // a) Blocs : .reveal (caché) puis .is-in (visible). Une fois l'apparition finie, les classes
  //    sont retirées : le bloc retrouve son état normal (survol, inclinaison).
  const apparaitre = (el) => {
    if (pose || el.classList.contains('reveal')) return;
    el.classList.add('reveal');
    guetter(el, (rang) => {
      const retard = rang * 85;
      el.style.setProperty('--d', retard + 'ms');
      el.classList.add('is-in');
      setTimeout(() => {
        el.classList.remove('reveal', 'is-in');
        el.style.removeProperty('--d');
      }, retard + 2800);
    });
  };
  figeurs.push(() => {
    arrivees.length = 0;
    $$('.reveal').forEach((el) => el.classList.remove('reveal', 'is-in'));
  });

  // b) Titres : chaque mot monte derrière un masque. Le découpage ne dure que le temps de
  //    l'animation, puis le titre retrouve son texte d'origine. Si l'administration remplace
  //    le texte entre-temps, le nouveau texte est découpé à son tour.
  const titres = new Set();
  const decouper = (t) => {
    let i = 0;
    const frag = document.createDocumentFragment();
    const mot = (contenu) => {
      const w = document.createElement('span');
      const wi = document.createElement('span');
      w.className = 'w';
      wi.className = 'wi';
      wi.style.setProperty('--i', i++);
      wi.appendChild(contenu);
      w.appendChild(wi);
      return w;
    };
    t.origine = Array.from(t.el.childNodes).map((n) => n.cloneNode(true));
    const lu = t.origine.map((n) => (n.nodeType === 1 && n.tagName === 'BR' ? ' ' : n.textContent)).join('');
    Array.from(t.el.childNodes).forEach((n) => {
      if (n.nodeType === 3) {
        // Les espaces insécables restent dans le mot (« MyDoc ? » ne se coupe pas).
        n.nodeValue.split(/([ \t\r\n]+)/).forEach((bout) => {
          if (!bout) return;
          frag.appendChild(/^[ \t\r\n]+$/.test(bout) ? document.createTextNode(' ') : mot(document.createTextNode(bout)));
        });
      } else if (n.nodeType === 1 && n.tagName !== 'BR') frag.appendChild(mot(n));
      else frag.appendChild(n);
    });
    t.el.setAttribute('aria-label', lu.replace(/[ \t\r\n]+/g, ' ').trim()); // lu d'un trait par les lecteurs d'écran
    t.el.textContent = '';
    t.el.appendChild(frag);
    t.mots = i;
  };
  const restaurer = (t) => {
    if (!titres.has(t)) return;
    titres.delete(t);
    if (t.veilleur) t.veilleur.disconnect();
    if (t.el.querySelector('.w') && t.origine) {
      t.el.textContent = '';
      t.origine.forEach((n) => t.el.appendChild(n));
    }
    t.el.classList.remove('kin', 'kin-intro', 'is-in');
    t.el.removeAttribute('aria-label');
    t.el.style.removeProperty('--d');
  };
  const cinetique = (el, intro) => {
    if (pose || el.classList.contains('kin') || !el.textContent.trim()) return;
    const t = { el, origine: null, mots: 0, veilleur: null };
    titres.add(t);
    decouper(t);
    el.classList.add('kin');
    if ('MutationObserver' in window) {
      t.veilleur = new MutationObserver(() => {
        if (el.querySelector('.w') || !titres.has(t)) return; // notre propre découpage
        if (intro) restaurer(t);                              // texte remplacé pendant l'arrivée : il reste entier
        else decouper(t);
      });
      t.veilleur.observe(el, { childList: true });
    }
    if (intro) {
      // Arrivée de page : l'animation est en CSS (.kin-intro), elle ne retient rien.
      el.classList.add('kin-intro');
      setTimeout(() => restaurer(t), 1500 + t.mots * 75);
    } else {
      guetter(el, (rang) => {
        const retard = rang * 85;
        el.style.setProperty('--d', retard + 'ms');
        el.classList.add('is-in');
        setTimeout(() => restaurer(t), retard + 1300 + t.mots * 55);
      });
    }
  };
  figeurs.push(() => Array.from(titres).forEach(restaurer));

  // c) Cueillette : dans chaque section, les titres deviennent cinétiques, les autres blocs
  //    apparaissent ; les grilles et les colonnes sans classe laissent la place à leurs enfants.
  if (!pose) {
    const cueillir = (el) => {
      if (el.matches('h1, h2, script, style')) return;
      if (el.matches('.grid, div:not([class])') && el.children.length) {
        Array.from(el.children).forEach(cueillir);
        return;
      }
      apparaitre(el);
    };
    $$('.section .wrap').forEach((wrap) => {
      if (!wrap.closest('.story')) Array.from(wrap.children).forEach(cueillir);
    });
    $$('.stat, .story-head .eyebrow').forEach(apparaitre);
    $$('.hero h1').forEach((el) => cinetique(el, true));
    $$('.section h2').forEach((el) => cinetique(el, false));
  }

  /* ---------- 06. Compteurs ---------- */
  // Un compteur dont data-count a été retiré (texte modifié depuis l'administration) ne s'anime
  // pas, et une animation en cours s'arrête sans rien écraser.
  const milliers = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  $$('[data-count]').forEach((el) => {
    if (pose) return; // le chiffre écrit dans la page est déjà le bon
    guetter(el, (rang) => {
      const cible = Number(el.dataset.count);
      if (!el.dataset.count || !isFinite(cible)) return;
      const suffixe = el.dataset.suffix || '';
      const ecrire = (n) => { el.textContent = milliers(n) + suffixe; };
      let debut = 0;
      const pas = (t) => {
        if (!el.dataset.count) return;
        if (pose) { ecrire(cible); return; }
        if (!debut) debut = t;
        const p = Math.min((t - debut) / 1700, 1);
        ecrire(Math.round(cible * (1 - Math.pow(1 - p, 4))));
        if (p < 1) requestAnimationFrame(pas);
      };
      ecrire(0);
      setTimeout(() => requestAnimationFrame(pas), 200 + rang * 85);
      // Filet : quoi qu'il arrive aux images d'animation, le bon chiffre finit par s'afficher.
      setTimeout(() => { if (el.dataset.count) ecrire(cible); }, 2600 + rang * 85);
    });
  });

  /* ---------- 07. Toile du haut de page ---------- */
  // Un sol quadrillé en perspective qui avance, des données qui filent vers l'horizon, un pouls
  // qui court sur la ligne d'horizon, quelques poussières lumineuses. Sur ordinateur, le point
  // de fuite, une lueur et l'inclinaison du téléphone suivent le pointeur. Toile 2D, sans WebGL.
  (() => {
    const toile = $('.hero-canvas');
    const ctx = toile && toile.getContext && toile.getContext('2d');
    if (!ctx) return;
    const hero = toile.closest('.hero') || toile.parentElement;
    const lueur = $('.hero-glow', hero);
    const copie = $('.hero-copy', hero);
    const demo = $('.demo', hero);
    const PAS = 0.3; // écart entre deux lignes transversales, en profondeur
    let w = 0, h = 0, hy = 0, F = 1, dBas = 0, pasX = 80, voies = 8, masque = null, degSol = null, degHorizon = null;
    let t = 0, avant = 0, phase = 0, image = 0, visible = true;
    let cx = 0, cy = 0, px = 0, py = 0, ecritX = 0, ecritY = 0; // pointeur : cible et valeur lissée (-1 à 1)
    let sx = 0, sy = 0, gx = 0, gy = 0, halo = 0, dedans = false; // lueur sous le pointeur
    let poussieres = [], flux = [];

    // Forme d'un battement (ondes P, QRS, T) ; valeur négative = vers le haut.
    const battement = (p) => {
      if (p < 0.10) return 0;
      if (p < 0.16) return -Math.sin(((p - 0.10) / 0.06) * Math.PI) * 0.10;
      if (p < 0.22) return 0;
      if (p < 0.24) return ((p - 0.22) / 0.02) * 0.15;
      if (p < 0.27) return 0.15 - ((p - 0.24) / 0.03) * 1.15;
      if (p < 0.30) return -1.0 + ((p - 0.27) / 0.03) * 1.35;
      if (p < 0.32) return 0.35 - ((p - 0.30) / 0.02) * 0.35;
      if (p < 0.44) return 0;
      if (p < 0.56) return -Math.sin(((p - 0.44) / 0.12) * Math.PI) * 0.22;
      return 0;
    };
    // Voile horizontal : l'horizon et le pouls s'effacent aux bords et derrière le texte.
    const voile = (x) => {
      let a = Math.min(1, Math.sin(Math.PI * borne(x / w)) * 1.7);
      if (masque) {
        const dans = Math.min(x - masque.a, masque.b - x);
        a *= dans > 0 ? 0.14 : borne(0.14 + (-dans / 110) * 0.86, 0.14, 1);
      }
      return a;
    };
    const nouveauFlux = (depart) => ({
      voie: Math.round((Math.random() * 2 - 1) * voies),
      d: depart ? dBas + Math.random() * 7 : dBas, // dBas : profondeur du bas de la toile
      v: 0.5 + Math.random() * 0.9,
    });

    const mesurer = () => {
      const r = hero.getBoundingClientRect();
      w = Math.round(r.width);
      h = Math.round(r.height);
      if (!w || !h) return;
      // Densité de pixels plafonnée : 2 sur ordinateur, 1,5 sur téléphone.
      const dpr = Math.min(window.devicePixelRatio || 1, petitEcran.matches ? 1.5 : 2);
      toile.width = Math.round(w * dpr);
      toile.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // Horizon : sur une colonne, il passe dans l'espace sous le texte ; sur deux colonnes,
      // il passe derrière le texte, où il est presque éteint (masque).
      hy = h * 0.64;
      masque = null;
      if (copie) {
        const c = copie.getBoundingClientRect();
        const d = demo ? demo.getBoundingClientRect() : null;
        const y = (d ? d.top - 30 : c.bottom + 36) - r.top;
        if ((!d || d.top >= c.bottom - 4) && h - y >= 40) hy = y;
        else masque = { a: c.left - r.left - 24, b: c.right - r.left + 24 };
      }
      F = Math.max(40, Math.min(h - hy, 460));
      dBas = F / Math.max(F, h - hy) - 1;
      pasX = borne(w / 12, 56, 110);
      voies = Math.ceil(w / 2 / pasX) + 1;
      if (lueur) lueur.style.setProperty('--hy', ((hy / h) * 100).toFixed(1) + '%');
      degSol = ctx.createLinearGradient(0, hy, 0, hy + F);
      degSol.addColorStop(0, 'rgba(120,196,255,0)');
      degSol.addColorStop(0.3, 'rgba(120,196,255,.11)');
      degSol.addColorStop(1, 'rgba(120,196,255,.19)');
      degHorizon = ctx.createLinearGradient(0, 0, w, 0);
      for (let i = 0; i <= 24; i++) degHorizon.addColorStop(i / 24, `rgba(103,232,249,${(voile((i / 24) * w) * 0.42).toFixed(3)})`);
      if (!poussieres.length) {
        poussieres = Array.from({ length: petitEcran.matches ? 16 : 30 }, () => ({
          x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, f: 0.4 + Math.random() * 1.2, ph: Math.random() * 6.28,
        }));
        flux = Array.from({ length: petitEcran.matches ? 7 : 12 }, () => nouveauFlux(true));
      }
    };

    const dessiner = (dt, fixe) => {
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      const vx = w * 0.5 + px * 34;       // point de fuite, déplacé par le pointeur
      const derive = -px * 46;            // le sol glisse en sens inverse
      const Y = (d) => hy + F / (1 + d);  // profondeur → hauteur à l'écran
      const X = (voie, y) => vx + (voie * pasX + derive) * ((y - hy) / F);

      // Poussières lumineuses au-dessus de l'horizon
      poussieres.forEach((m) => {
        if (!fixe) { m.y -= dt * 0.006 * m.z; if (m.y < 0) m.y += 1; }
        const a = 0.12 + 0.34 * (0.5 + 0.5 * Math.sin(t * m.f + m.ph));
        const s = 1 + m.z;
        ctx.fillStyle = `rgba(160,215,255,${a.toFixed(3)})`;
        ctx.fillRect(m.x * w + px * m.z * 14, m.y * hy, s, s);
      });

      // Sol : lignes fuyantes, puis lignes transversales qui avancent vers nous
      ctx.lineWidth = 1;
      ctx.strokeStyle = degSol;
      ctx.beginPath();
      for (let j = -voies * 3; j <= voies * 3; j++) { ctx.moveTo(vx, hy); ctx.lineTo(X(j, h), h); }
      ctx.stroke();
      if (!fixe) phase = (phase + dt * 0.3) % 1;
      for (let k = Math.floor(dBas / PAS); k <= 28; k++) {
        const d = (k - phase) * PAS;
        if (d <= dBas) continue;
        const y = Y(d);
        ctx.strokeStyle = `rgba(120,200,255,${(borne((y - hy) / (F * 0.6)) * 0.15).toFixed(3)})`;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      // Données : des traits lumineux remontent les voies vers l'horizon
      ctx.lineWidth = 1.4;
      flux.forEach((f, i) => {
        if (!fixe) { f.d += f.v * dt; if (f.d > 8) flux[i] = f = nouveauFlux(false); }
        if (f.d < dBas) f.d = dBas; // toile redimensionnée
        const y1 = Y(f.d), y0 = Y(Math.max(f.d - 0.32, dBas));
        const a = borne((y1 - hy) / (F * 0.22)) * 0.8;
        if (a < 0.02) return;
        ctx.strokeStyle = `rgba(103,232,249,${(a * 0.55).toFixed(3)})`;
        ctx.beginPath(); ctx.moveTo(X(f.voie, y0), y0); ctx.lineTo(X(f.voie, y1), y1); ctx.stroke();
        ctx.fillStyle = `rgba(210,250,255,${a.toFixed(3)})`;
        ctx.fillRect(X(f.voie, y1) - 1.5, y1 - 1.5, 3, 3);
      });

      // Ligne d'horizon et pouls
      ctx.lineWidth = 1;
      ctx.strokeStyle = degHorizon;
      ctx.beginPath(); ctx.moveTo(0, hy); ctx.lineTo(w, hy); ctx.stroke();
      const amp = Math.min(34, F * 0.2, hy * 0.2);
      const P = petitEcran.matches ? 230 : 320;         // largeur d'un battement
      const yP = (x) => hy + battement((x % P) / P) * amp;
      const L = w * 0.75;                               // longueur de la traîne
      const tete = (t * 190) % (w * 1.35);
      ctx.lineWidth = 1.5;
      ctx.lineJoin = 'round';
      for (let x = 0; x < w; x += 6) {
        const age = tete - x;
        if (!fixe && (age < 0 || age > L)) continue;
        const a = (fixe ? 0.5 : (1 - age / L) * 0.9) * voile(x);
        if (a < 0.02) continue;
        ctx.strokeStyle = `rgba(94,234,212,${a.toFixed(3)})`;
        ctx.beginPath(); ctx.moveTo(x, yP(x));
        for (let xx = x + 2; xx <= x + 6; xx += 2) ctx.lineTo(xx, yP(xx));
        ctx.stroke();
      }
      if (!fixe && tete < w) {
        const y = yP(tete), a = voile(tete);
        const g = ctx.createRadialGradient(tete, y, 0, tete, y, 18);
        g.addColorStop(0, `rgba(204,251,241,${(a * 0.9).toFixed(3)})`);
        g.addColorStop(1, 'rgba(45,212,191,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(tete, y, 18, 0, Math.PI * 2); ctx.fill();
      }

      // Lueur sous le pointeur (ordinateur)
      if (halo > 0.01) {
        const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, 260);
        g.addColorStop(0, `rgba(56,189,248,${(0.11 * halo).toFixed(3)})`);
        g.addColorStop(1, 'rgba(56,189,248,0)');
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = g;
        ctx.fillRect(gx - 260, gy - 260, 520, 520);
        ctx.globalCompositeOperation = 'source-over';
      }
    };

    const boucle = (maintenant) => {
      image = 0;
      if (pose || !visible || document.hidden) return;
      const dt = Math.min(0.05, Math.max(0, (maintenant - avant) / 1000));
      avant = maintenant;
      t += dt;
      const k = Math.min(1, dt * 4.5);
      px += (cx - px) * k;
      py += (cy - py) * k;
      gx += (sx - gx) * k;
      gy += (sy - gy) * k;
      halo += ((dedans ? 1 : 0) - halo) * Math.min(1, dt * 3);
      if (demo && (Math.abs(px - ecritX) > 0.004 || Math.abs(py - ecritY) > 0.004)) {
        ecritX = px; ecritY = py;
        demo.style.setProperty('--px', px.toFixed(3));
        demo.style.setProperty('--py', py.toFixed(3));
      }
      dessiner(dt, false);
      image = requestAnimationFrame(boucle);
    };
    // La boucle ne tourne que si le haut de page est à l'écran et l'onglet visible.
    const regler = () => {
      const doit = !pose && visible && !document.hidden;
      if (doit && !image) { avant = performance.now(); image = requestAnimationFrame(boucle); }
      else if (!doit && image) { cancelAnimationFrame(image); image = 0; }
    };
    const redimensionner = () => { mesurer(); if (pose || !image) dessiner(0, true); };

    mesurer();
    dessiner(0, true); // première image tout de suite (et image fixe en mode posé)
    if ('ResizeObserver' in window) new ResizeObserver(redimensionner).observe(hero);
    else window.addEventListener('resize', redimensionner);
    veiller(hero, (vu) => { visible = vu; regler(); });
    document.addEventListener('visibilitychange', regler);
    figeurs.push(() => {
      regler();
      px = py = cx = cy = halo = 0;
      if (demo) { demo.style.removeProperty('--px'); demo.style.removeProperty('--py'); }
      dessiner(0, true);
    });
    if (pointeurFin.matches) {
      hero.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' || pose) return;
        const r = hero.getBoundingClientRect();
        sx = e.clientX - r.left;
        sy = e.clientY - r.top;
        if (!dedans) { gx = sx; gy = sy; dedans = true; }
        cx = borne((sx / r.width) * 2 - 1, -1, 1);
        cy = borne((sy / r.height) * 2 - 1, -1, 1);
      }, { passive: true });
      hero.addEventListener('pointerleave', () => { dedans = false; cx = 0; cy = 0; });
    }
  })();

  /* ---------- 08. Démonstration : la conversation s'écrit seule, le compte-rendu se remplit ---------- */
  (() => {
    const demo = $('.demo');
    const chat = $('#demo-chat');
    if (!demo || !chat || pose) return; // mode posé : tout est déjà affiché par la page
    const bulles = $$('.bubble', chat);
    if (!bulles.length) return;
    const saisie = $('#demo-saisie');
    const composer = $('.composer', demo);
    const pied = $('#demo-foot');
    const faisceau = $('.beam', demo);
    const lignes = $$('.dossier-line', demo);
    let vivant = true, visible = true;
    const reprises = [];
    const actif = () => vivant && visible && !document.hidden;
    // Une pause ne se termine que si la démonstration est à l'écran : hors champ, tout attend.
    const pause = (ms) => new Promise((suite) => {
      setTimeout(() => { if (actif()) suite(); else if (vivant) reprises.push(suite); }, ms);
    });
    const reprendre = () => { if (actif()) reprises.splice(0).forEach((suite) => suite()); };
    const transmettre = (n) => {
      lignes.forEach((l) => { if (l.dataset.line === String(n)) l.classList.add('show'); });
      if (faisceau) { faisceau.classList.remove('envoi'); void faisceau.offsetWidth; faisceau.classList.add('envoi'); }
    };
    const remettre = () => {
      bulles.forEach((b) => b.classList.remove('show', 'typing'));
      lignes.forEach((l) => l.classList.remove('show'));
      if (pied) pied.classList.remove('show');
      if (composer) composer.classList.remove('off');
      if (saisie) saisie.textContent = '';
    };
    const arreter = () => {
      vivant = false;
      reprises.length = 0;
      demo.classList.remove('demo-live', 'demo-fondu');
      remettre();
    };
    const jouer = async () => {
      await pause(1500); // le temps que le téléphone s'allume
      while (vivant) {
        for (const b of bulles) {
          if (!vivant) return;
          if (b.classList.contains('ai')) {
            // L'assistant « écrit » : trois points, puis la bulle se déploie.
            b.classList.add('typing');
            await pause(950);
            b.classList.remove('typing');
            b.classList.add('show');
            await pause(650);
          } else {
            // Le patient tape sa réponse dans la zone de saisie, puis l'envoie.
            const texte = b.textContent;
            if (saisie) {
              for (let i = 1; i <= texte.length && vivant; i++) {
                saisie.textContent = texte.slice(0, i);
                await pause(/\s/.test(texte[i - 1]) ? 60 : 34);
              }
              await pause(300);
              saisie.textContent = '';
            }
            b.classList.add('show');
            if (b.dataset.line) { await pause(380); transmettre(b.dataset.line); }
            await pause(750);
          }
        }
        if (!vivant) return;
        if (composer) composer.classList.add('off');
        transmettre(4);
        await pause(550);
        if (pied) pied.classList.add('show');
        await pause(5200);
        if (!vivant) return;
        demo.classList.add('demo-fondu'); // fondu, remise à zéro, puis la conversation reprend
        await pause(450);
        if (!vivant) return;
        remettre();
        void demo.offsetWidth;
        demo.classList.remove('demo-fondu');
        await pause(800);
      }
    };
    demo.classList.add('demo-live');
    veiller(demo, (vu) => { visible = vu; reprendre(); });
    document.addEventListener('visibilitychange', reprendre);
    figeurs.push(arreter);
    jouer().catch(arreter);
  })();

  /* ---------- 09. Comment ça marche : scène épinglée pilotée par le défilement ---------- */
  // La piste est haute, la scène reste collée. L'avancée p (0 à 1) règle la jauge, le chapitre en
  // cours, le relais des trois scènes (--e, --o), l'avancée du chapitre (--q : trait de l'étape,
  // tracé du bas), les éléments à seuil (data-at) et la réponse du médecin qui s'écrit.
  // Sans épinglage (mode posé, écran trop bas, contenu trop long) : trois chapitres empilés.
  (() => {
    const story = $('.story');
    if (!story) return;
    const piste = $('.story-track', story);
    const pin = $('.story-pin', story);
    const jauge = $('.gauge', story);
    const reperes = $$('.gauge-marks li', story);
    const chapitres = $$('.chapter', story).map((el) => {
      const scene = $('.scene', el);
      return {
        el, scene, etape: $('.step', el),
        seuils: scene ? $$('[data-at]', scene).map((n) => ({ n, at: parseFloat(n.dataset.at) || 0 })) : [],
        frappes: scene ? $$('[data-frappe]', scene).map((n) => ({ n, texte: n.textContent, at: parseFloat(n.dataset.at) || 0, oui: null })) : [],
      };
    });
    const complet = piste && pin && chapitres.length && chapitres.every((c) => c.scene && c.etape);
    const collant = !!(window.CSS && CSS.supports && (CSS.supports('position', 'sticky') || CSS.supports('position', '-webkit-sticky')));
    let epingle = false, dernier = -1, lw = 0, lh = 0;

    // Réponse qui s'écrit : partie visible, curseur, partie encore invisible (la mise en page ne bouge pas).
    const poserFrappe = (f) => {
      if (f.oui) return;
      f.oui = document.createElement('span');
      f.curseur = document.createElement('i');
      f.non = document.createElement('span');
      f.curseur.className = 'f-curseur';
      f.non.className = 'f-non';
      f.non.textContent = f.texte;
      f.k = 0;
      f.curseur.hidden = true;
      f.n.textContent = '';
      f.n.appendChild(f.oui); f.n.appendChild(f.curseur); f.n.appendChild(f.non);
    };
    const oterFrappe = (f) => { if (f.oui) { f.n.textContent = f.texte; f.oui = null; } };

    const maj = (force) => {
      if (!epingle) return;
      const course = piste.offsetHeight - pin.offsetHeight;
      if (course <= 0) return;
      const p = borne(-piste.getBoundingClientRect().top / course);
      if (!force && Math.abs(p - dernier) < 0.0004) return;
      dernier = p;
      const n = chapitres.length;
      const seg = p * n;
      const enCours = Math.min(n - 1, Math.floor(seg));
      story.style.setProperty('--p', p.toFixed(4));
      chapitres.forEach((c, i) => {
        const q = borne((seg - i) / 0.8);                              // le chapitre est complet aux 4/5 de sa course
        const e = i === 0 ? 1 : borne((seg - (i - 0.06)) / 0.16);      // entrée de la scène
        const o = i === n - 1 ? 0 : borne((seg - (i + 0.84)) / 0.12);  // sortie de la scène
        c.el.style.setProperty('--q', q.toFixed(3));
        c.scene.style.setProperty('--e', e.toFixed(3));
        c.scene.style.setProperty('--o', o.toFixed(3));
        c.scene.classList.toggle('is-off', e <= 0 || o >= 1);
        c.etape.classList.toggle('is-active', i === enCours);
        if (reperes[i]) reperes[i].classList.toggle('is-on', i <= enCours);
        c.seuils.forEach((s) => s.n.classList.toggle('on', q >= s.at));
        c.frappes.forEach((f) => {
          if (!f.oui) return;
          const k = Math.round(borne((q - f.at - 0.04) / 0.5) * f.texte.length);
          if (k === f.k) return;
          f.k = k;
          f.oui.textContent = f.texte.slice(0, k);
          f.non.textContent = f.texte.slice(k);
          f.curseur.hidden = k === 0 || k === f.texte.length;
        });
      });
    };

    const desactiver = () => {
      if (!epingle) return;
      epingle = false;
      story.classList.remove('pin-on');
      story.style.removeProperty('--p');
      chapitres.forEach((c) => {
        c.el.style.removeProperty('--q');
        c.scene.style.removeProperty('--e');
        c.scene.style.removeProperty('--o');
        c.scene.classList.remove('is-off');
        c.etape.classList.remove('is-active');
        c.seuils.forEach((s) => s.n.classList.remove('on'));
        c.frappes.forEach(oterFrappe);
      });
      reperes.forEach((li) => li.classList.remove('is-on'));
    };
    const activer = () => {
      epingle = true;
      dernier = -1;
      story.classList.add('pin-on');
      chapitres.forEach((c) => {
        [c.etape, c.scene].forEach((el) => { el.classList.remove('reveal', 'is-in', 'tilt'); el.style.removeProperty('--d'); });
        c.scene.classList.remove('is-off');
        c.scene.style.removeProperty('--e');
        c.scene.style.removeProperty('--o');
        c.frappes.forEach(poserFrappe);
      });
    };
    // Tout tient-il dans l'écran ? (scènes à leur taille réelle, sans décalage : --e et --o absents)
    const tient = () => {
      const cadre = pin.getBoundingClientRect();
      const haut = jauge ? jauge.getBoundingClientRect().bottom : cadre.top;
      return chapitres.every((c) => {
        const s = c.scene.getBoundingClientRect();
        const e = c.etape.getBoundingClientRect();
        const fin = c.scene.lastElementChild ? c.scene.lastElementChild.getBoundingClientRect().bottom : s.bottom;
        return s.height > 0 && s.bottom <= cadre.bottom - 6 && fin <= s.bottom - 4 && e.top >= haut - 18 && e.bottom <= cadre.bottom;
      });
    };
    const regler = (force) => {
      const w = window.innerWidth, h = window.innerHeight;
      // Sur téléphone, la barre d'adresse fait varier la hauteur : on ne remesure pas pour si peu.
      if (!force && w === lw && Math.abs(h - lh) < 120) return;
      lw = w; lh = h;
      if (pose || !complet || !collant || h < 520) { desactiver(); return; }
      if (!story.offsetHeight) return; // section masquée : rien à mesurer
      activer();
      if (tient()) maj(true); else desactiver();
    };

    regler(true);
    if (!epingle && !pose && complet) chapitres.forEach((c) => { apparaitre(c.etape); apparaitre(c.scene); });
    suivis.push(() => { regler(false); maj(false); });
    figeurs.push(desactiver);
    // Texte d'une étape remplacé depuis l'administration : on revérifie que tout tient.
    if (complet && 'MutationObserver' in window) {
      let minuterie = 0;
      const veilleur = new MutationObserver(() => {
        clearTimeout(minuterie);
        minuterie = setTimeout(() => regler(true), 60);
      });
      chapitres.forEach((c) => veilleur.observe(c.etape, { childList: true, subtree: true, characterData: true }));
    }
  })();

  /* ---------- 10. Pointeur (ordinateur) : halo, inclinaison 3D, boutons aimantés ---------- */
  // Un seul écouteur pour toute la page : il vaut aussi pour les cartes ajoutées par l'administration.
  // Rien d'indispensable ne dépend du survol : sur écran tactile, ce bloc ne s'active pas.
  if (pointeurFin.matches) {
    const PANNEAUX = '.card, .audience, .cta, .stat, .scene';
    let panneau = null, bouton = null, x = 0, y = 0, cible = null, prevu = false;
    const lacherPanneau = () => {
      if (!panneau) return;
      panneau.style.setProperty('--halo', '0');
      panneau.classList.remove('is-tilting');
      panneau.style.setProperty('--rx', '0deg');
      panneau.style.setProperty('--ry', '0deg');
      panneau = null;
    };
    const lacherBouton = () => {
      if (!bouton) return;
      bouton.style.setProperty('--bx', '0px');
      bouton.style.setProperty('--by', '0px');
      bouton = null;
    };
    const appliquer = () => {
      prevu = false;
      if (pose || !cible || !cible.closest) { lacherPanneau(); lacherBouton(); return; }
      const p = cible.closest(PANNEAUX);
      if (p !== panneau) { lacherPanneau(); panneau = p; }
      if (p) {
        const r = p.getBoundingClientRect();
        p.style.setProperty('--mx', Math.round(x - r.left) + 'px');
        p.style.setProperty('--my', Math.round(y - r.top) + 'px');
        p.style.setProperty('--halo', p.matches('.stat') ? '.08' : '.11');
        // Inclinaison : seulement une fois l'apparition terminée.
        if (p.matches('.card, .audience') && !p.classList.contains('reveal') && r.width > 0) {
          const amp = p.matches('.audience') ? 4 : 7;
          p.classList.add('tilt', 'is-tilting');
          p.style.setProperty('--ry', (((x - r.left) / r.width - 0.5) * amp).toFixed(2) + 'deg');
          p.style.setProperty('--rx', ((0.5 - (y - r.top) / r.height) * amp).toFixed(2) + 'deg');
        }
      }
      const b = cible.closest('.btn');
      if (b !== bouton) { lacherBouton(); bouton = b; }
      if (b) {
        const r = b.getBoundingClientRect();
        b.style.setProperty('--bx', borne((x - r.left - r.width / 2) * 0.2, -9, 9).toFixed(1) + 'px');
        b.style.setProperty('--by', borne((y - r.top - r.height / 2) * 0.3, -6, 6).toFixed(1) + 'px');
      }
    };
    const demander = () => { if (!prevu) { prevu = true; requestAnimationFrame(appliquer); } };
    document.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      x = e.clientX; y = e.clientY; cible = e.target;
      demander();
    }, { passive: true });
    racine.addEventListener('pointerleave', () => { cible = null; demander(); });
    window.addEventListener('blur', () => { cible = null; demander(); });
  }

  /* ---------- 11. Filets de sécurité ---------- */
  window.addEventListener('scroll', planifier, { passive: true });
  window.addEventListener('resize', planifier);
  window.addEventListener('load', passer);
  window.addEventListener('pageshow', passer);
  window.addEventListener('hashchange', planifier);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) passer(); });
  // Premier passage tout de suite, puis quelques passages différés : si un défilement n'a pas été
  // signalé (ancre, retour arrière, contenu arrivé de l'administration), l'affichage se rattrape.
  passer();
  [300, 900, 1800, 3000, 4500].forEach((ms) => setTimeout(passer, ms));
  // Réglage « réduire les animations » activé en cours de visite, éditeur détecté après coup,
  // ou erreur dans ce script : la page passe en mode posé, tout visible.
  const surReglage = () => { if (mouvementReduit.matches) figer(); };
  if (mouvementReduit.addEventListener) mouvementReduit.addEventListener('change', surReglage);
  else if (mouvementReduit.addListener) mouvementReduit.addListener(surReglage);
  if ('MutationObserver' in window) {
    new MutationObserver(() => { if (editeur()) figer(); }).observe(racine, { attributes: true, attributeFilter: ['class'] });
  }
  window.addEventListener('error', (e) => { if (e && /script\.js/.test(e.filename || '')) figer(); });
})();

// ---------- Contenus modifiables depuis l'administration MyDoc ----------
// Les textes publiés sont lus en lecture seule ; le contenu de la page sert de secours.
// Sécurité : le texte est toujours inséré comme texte (jamais comme HTML) et seuls les liens
// https, mailto, tel et internes sont acceptés.
(() => {
  const BASE = 'https://firestore.googleapis.com/v1/projects/my-doc-4cf84/databases/(default)/documents/';
  const load = async (path) => {
    try {
      const r = await fetch(BASE + path, { cache: 'no-cache' });
      if (!r.ok) return null;
      const d = await r.json();
      return JSON.parse((d.fields && d.fields.json && d.fields.json.stringValue) || 'null');
    } catch (e) { return null; }
  };
  const safeHref = (h) => (typeof h === 'string' &&
    /^(https:\/\/|mailto:|tel:|#|\/(?!\/)|[a-z0-9_-]+\.html)/i.test(h.trim()) ? h.trim() : null);
  // **gras** et retours à la ligne ; adresses e-mail et liens https rendus cliquables.
  const rich = (el, text, links) => {
    el.textContent = '';
    String(text).split('\n').forEach((line, i) => {
      if (i) el.appendChild(document.createElement('br'));
      line.split(/\*\*(.+?)\*\*/).forEach((part, j) => {
        if (!part) return;
        const target = j % 2 ? el.appendChild(document.createElement('strong')) : el;
        if (!links) { target.appendChild(document.createTextNode(part)); return; }
        part.split(/(https:\/\/[^\s]+|[\w.+-]+@[\w-]+\.[\w.-]+)/).forEach((bit, k) => {
          if (!bit) return;
          if (k % 2) {
            const a = document.createElement('a');
            a.textContent = bit;
            a.href = bit.startsWith('https://') ? bit : 'mailto:' + bit;
            if (bit.startsWith('https://')) { a.target = '_blank'; a.rel = 'noopener'; }
            target.appendChild(a);
          } else target.appendChild(document.createTextNode(bit));
        });
      });
    });
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) rich(e, text, true);
    return e;
  };
  const button = (text, href, cls) => {
    const url = safeHref(href);
    if (!text || !url) return null;
    const a = el('a', cls);
    a.textContent = text;
    a.href = url;
    if (url.startsWith('https://')) a.rel = 'noopener';
    return a;
  };

  // Page d'accueil. applyHome peut être rejouée (éditeur visuel de l'administration) :
  // chaque appel repart de zéro pour les sections masquées, le bandeau, les actualités et les ajouts.
  const editor = () => document.documentElement.classList.contains('cms-editor');
  const setField = (node, v) => {
    if (v === undefined || v === null) return;
    if (node.tagName === 'UL') {
      if (!Array.isArray(v)) return;
      node.textContent = '';
      v.filter(Boolean).forEach((item) => node.appendChild(el('li', '', item)));
    } else if (node.tagName === 'A') {
      if (typeof v.text === 'string') node.textContent = v.text;
      const url = safeHref(v.href);
      if (url) node.setAttribute('href', url);
    } else {
      node.removeAttribute('data-count');
      rich(node, v, false);
    }
  };
  window.mydocSetField = (key, v) => {
    const node = document.querySelector(`[data-cms="${key}"]`);
    if (node) setField(node, v);
  };
  const applyHome = (c, opts = {}) => {
    if (!c) return;
    const fields = c.fields || {};
    if (opts.fields !== false) {
      document.querySelectorAll('[data-cms]').forEach((node) => setField(node, fields[node.dataset.cms]));
    }
    // Sections masquées (dans l'éditeur : affichées en transparence).
    const hidden = new Set(c.hidden || []);
    document.querySelectorAll('[data-cms-section]').forEach((s) => {
      const off = hidden.has(s.dataset.cmsSection);
      if (editor()) s.classList.toggle('cms-hidden', off);
      else s.hidden = off;
    });
    // Bandeau d'annonce
    const a = c.announcement || {};
    const bar = document.querySelector('[data-cms-announce]');
    if (bar) {
      const link = bar.querySelector('.announce-link');
      link.hidden = true;
      bar.hidden = !(a.active && a.text);
      if (!bar.hidden) {
        rich(bar.querySelector('.announce-text'), a.text, false);
        const url = safeHref(a.href);
        if (url && a.linkText) { link.textContent = a.linkText; link.href = url; link.hidden = false; }
      }
    }
    // Actualités
    const news = (c.news || []).filter((n) => n && n.title);
    const box = document.querySelector('[data-cms-news]');
    if (box) {
      const grid = box.querySelector('.news');
      grid.textContent = '';
      box.querySelector('.news-title').textContent = c.newsTitle || 'Les nouvelles de MyDoc';
      news.forEach((n) => {
        const card = el('article', 'card news-item');
        if (n.date) {
          const d = new Date(n.date);
          card.appendChild(el('span', 'news-date')).textContent =
            isNaN(d) ? n.date : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
        }
        card.appendChild(el('h3')).textContent = n.title;
        if (n.text) card.appendChild(el('p', 'muted', n.text));
        const b = button(n.linkText, n.href, 'news-link');
        if (b) card.appendChild(b);
        grid.appendChild(card);
      });
      box.hidden = !news.length;
    }
    // Sections ajoutées
    const custom = document.querySelector('[data-cms-custom]');
    if (custom) {
      custom.textContent = '';
      (c.custom || []).filter((x) => x && x.title).forEach((x, i) => {
        const section = el('section', `section${i % 2 ? '' : ' alt'} custom-section`);
        const wrap = section.appendChild(el('div', 'wrap'));
        if (x.eyebrow) wrap.appendChild(el('span', 'eyebrow')).textContent = x.eyebrow;
        wrap.appendChild(el('h2')).textContent = x.title;
        if (x.text) x.text.split(/\n\s*\n/).forEach((para) => wrap.appendChild(el('p', 'intro', para)));
        const b = button(x.buttonText, x.href, 'btn btn-primary');
        if (b) wrap.appendChild(b);
        custom.appendChild(section);
      });
    }
  };
  window.mydocApplyHome = applyHome;
  if (document.querySelector('[data-cms]') && !window.MYDOC_EDITOR) {
    load('site/home').then((c) => applyHome(c));
  }

  // Pages juridiques
  const legal = document.querySelector('[data-legal]');
  if (legal) {
    const id = legal.dataset.legal;
    load('legal/' + id).then((doc) => {
      if (!doc || !Array.isArray(doc.blocks)) return;
      legal.textContent = '';
      let list = null;
      doc.blocks.forEach((b) => {
        if (b.t !== 'li') list = null;
        if (b.t === 'titre') {
          const h1 = document.querySelector(`[data-legal-title="${id}"]`);
          if (h1) h1.textContent = b.x;
        } else if (b.t === 'h') {
          legal.appendChild(el('h2')).textContent = b.x;
        } else if (b.t === 'li') {
          list = list || legal.appendChild(el('ul'));
          list.appendChild(el('li', '', b.x));
        } else {
          legal.appendChild(el('p', b.t === 'note' ? 'todo' : '', b.x));
        }
      });
      if (doc.updatedAt) {
        const d = new Date(doc.updatedAt);
        legal.appendChild(el('p', 'muted legal-version')).textContent =
          `Version ${doc.version || 1} du ${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`;
      }
    });
  }
})();

// ---------- Mesure d'audience sans cookie (compteur MyDoc, aucune donnée personnelle) ----------
(() => {
  if (window.MYDOC_EDITOR) return; // aperçu de l'éditeur : pas une visite
  // Seul le site en ligne compte ses visites : rien ne part en local ni depuis une copie de travail.
  if (location.hostname !== 'mydocfrance.com' && location.hostname !== 'www.mydocfrance.com') return;
  try {
    const today = new Date().toISOString().slice(0, 10);
    const first = localStorage.getItem('mydoc_visite') !== today; // seule la date est mémorisée
    localStorage.setItem('mydoc_visite', today);
    const body = JSON.stringify({ page: location.pathname, ref: document.referrer, first });
    navigator.sendBeacon('https://europe-west9-my-doc-4cf84.cloudfunctions.net/track',
      new Blob([body], { type: 'text/plain' }));
  } catch (e) { /* mesure facultative */ }
})();
