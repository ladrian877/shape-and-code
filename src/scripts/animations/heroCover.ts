import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { HERO_COVER, OVERLAP } from './config';
import { enter, fadeInRight, wordsReveal, type Split } from './presets';

gsap.registerPlugin(ScrollTrigger);

/**
 * Cruce entre el Hero y Servicios: el hero se queda quieto y Servicios sube
 * por encima tapandolo, como una hoja que se desliza sobre otra.
 *
 * El hero se FIJA con `pin: true, pinSpacing: false`: no reserva espacio, asi
 * que la seccion siguiente ocupa su sitio y pasa por delante. Lo que en CSS
 * seria `position: sticky` aqui tiene que ser un pin de ScrollTrigger:
 * `scrollSmooth.ts` desplaza `#smooth-content` con un `transform`, y dentro de
 * un ancestro transformado el sticky no se pega a nada.
 *
 * Quien tapa a quien lo decide el markup (ver `index.astro`): el hero va en
 * `z-0` y Servicios en `relative z-10` con fondo opaco y sombra superior. Sin
 * esos z-index el hero pintaria encima, porque es el unico de los dos
 * posicionado.
 *
 * Mientras dura el cruce:
 *   - el contenido del hero se atenua y encoge un poco (se va al fondo);
 *   - la imagen decorativa se desplaza hacia arriba. Ese movimiento vive AQUI
 *     y no en un efecto de ScrollSmoother a proposito: los efectos del smoother
 *     se calculan por la posicion de scroll del elemento y dentro de un pin
 *     derivan hasta sacar la imagen de cuadro.
 *
 * Cuando la seccion cubre ya el 80% del viewport (`HERO_COVER.revealAt`) entra
 * su encabezado: el titulo palabra a palabra —el revelado de todos los
 * titulares del sitio— y la barra de progreso desde la derecha, encadenados con
 * `OVERLAP`. La tarjeta 01 la anima `servicesCarousel.ts` con ese mismo umbral,
 * asi que las tres cosas caen en la misma cascada.
 *
 * Con `prefers-reduced-motion: reduce` no se registra nada: no hay pin, no hay
 * fundido y la pagina se lee en columna, como antes de que existiera esto.
 */

/** Tabla de selectores. Cambiar el markup = cambiar solo esto. */
const SEL = {
  hero: '[data-hero]',
  // El contenido del hero, no la seccion: la seccion aporta el fondo y
  // atenuarla dejaria ver el del body por debajo.
  inner: '[data-hero-inner]',
  media: '[data-hero-parallax]',
  services: '[data-services]',
  title: '[data-services-title]',
  // Todo lo del encabezado que no es el titulo (hoy, la barra de progreso).
  reveal: '[data-services-reveal]',
} as const;

let mm: gsap.MatchMedia | null = null;

export function initHeroCover() {
  destroyHeroCover();

  const hero = document.querySelector<HTMLElement>(SEL.hero);
  const services = document.querySelector<HTMLElement>(SEL.services);
  if (!hero || !services) return;

  // El titulo arranca oculto desde CSS (`[data-reveal-words]`) y lo muestra
  // `wordsReveal` al partirlo. Con movimiento reducido esa timeline no se crea,
  // asi que hay que revelarlo a mano o se quedaria invisible para siempre.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const title = services.querySelector<HTMLElement>(SEL.title);
    if (title) gsap.set(title, { visibility: 'visible' });
    return;
  }

  mm = gsap.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const inner = hero.querySelector<HTMLElement>(SEL.inner);
    const media = hero.querySelector<HTMLElement>(SEL.media);

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: hero,
        start: 'top top',
        end: 'bottom top',
        pin: true,
        // La clave del efecto: sin espacio reservado, Servicios ocupa el hueco
        // del hero y lo cubre en vez de empujarlo.
        pinSpacing: false,
        scrub: true,
        // Compensa el salto de un fotograma al fijar en scroll rapido.
        anticipatePin: 1,
        // Este pin va antes que el de Servicios (`servicesCarousel.ts`): dos
        // pines consecutivos tienen que refrescarse en orden de documento o el
        // segundo mide contra un layout que aun no esta puesto.
        refreshPriority: 1,
        invalidateOnRefresh: true,
      },
    });

    if (inner) {
      tl.to(inner, { opacity: HERO_COVER.fadeTo, scale: HERO_COVER.scaleTo, ease: 'none' }, 0);
    }
    if (media) {
      // En alturas de viewport, no en px: el hero mide 100vh, asi que el
      // recorrido tiene que escalar con la pantalla.
      tl.to(media, { y: () => -window.innerHeight * HERO_COVER.mediaShift, ease: 'none' }, 0);
    }

    // Encabezado de Servicios. Timeline pausada + trigger de un solo uso: la seccion esta bajo el fold, asi que la
    // secuencia no arranca sola, la dispara el scroll.
    const title = services.querySelector<HTMLElement>(SEL.title);
    const rest = gsap.utils.toArray<HTMLElement>(SEL.reveal, services);

    let revealTl: gsap.core.Timeline | null = null;
    let revealTrigger: ScrollTrigger | null = null;
    let split: Split | null = null;
    let cancelled = false;

    // Sin fuentes cargadas los anchos de palabra se miden mal y el titulo salta
    // al cambiar de fuente (mismo motivo que en `textReveal.ts`).
    document.fonts.ready.then(() => {
      if (cancelled) return;

      const tl = gsap.timeline({ paused: true });
      revealTl = tl;

      if (title) {
        split = wordsReveal(title);
        enter(tl, split.targets, split.preset, 0);
      }
      if (rest.length) enter(tl, rest, fadeInRight(), OVERLAP);

      revealTrigger = ScrollTrigger.create({
        trigger: services,
        start: HERO_COVER.revealAt,
        once: true,
        onEnter: () => tl.play(),
      });
    });

    return () => {
      cancelled = true;
      revealTrigger?.kill();
      revealTl?.kill();
      split?.revert();
      const touched = [inner, media, ...rest].filter(Boolean) as HTMLElement[];
      if (touched.length) gsap.set(touched, { clearProps: 'all' });
    };
  });
}

export function destroyHeroCover() {
  mm?.revert();
  mm = null;
}
