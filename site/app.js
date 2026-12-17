/*
  PF70 Driver Lab · comportamento da página
  Movimento: GSAP 3 (ScrollTrigger + SplitText) e Lenis como único motor de rolagem suave.
  Sem JavaScript ou com movimento reduzido, todo o conteúdo fica visível no estado final.
*/
(() => {
  const S = window.SITE || {};
  const html = document.documentElement;
  const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const celular = matchMedia("(max-width: 760px)").matches;
  const temGsap = !!(window.gsap && window.ScrollTrigger);
  const movimento = temGsap && !reduzir;
  const limpar = []; // tudo o que precisa ser desfeito ao sair da página

  // A abertura só se esconde enquanto a sequência de entrada não começa (ver .pre no estilo)
  const liberarAbertura = () => html.classList.remove("pre");
  if (!movimento) liberarAbertura();

  if (temGsap) gsap.registerPlugin(ScrollTrigger, ...(window.SplitText ? [SplitText] : []));

  /* ── Rolagem suave: Lenis, ligado ao relógio do GSAP ─────────────────── */
  let lenis = null;
  if (movimento && window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, stopInertiaOnNavigate: true }); // âncoras: tratadas abaixo, por causa do empilhamento
    const tique = (t) => lenis.raf(t * 1000);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(tique);
    gsap.ticker.lagSmoothing(0);
    limpar.push(() => { gsap.ticker.remove(tique); lenis.destroy(); });
  }

  /* ── Empilhamento: cada seção para quando o fim dela chega ao pé da tela e a próxima sobe por cima ── */
  // Só com movimento. Sem JavaScript ou com movimento reduzido, a página rola em fluxo normal.
  const camadas = movimento ? [...document.querySelectorAll("main > section, main > figure")] : [];
  // Mede a posição real (sem o "sticky") de qualquer elemento; síncrono, nada é pintado no meio
  const topoNatural = (el) => {
    html.classList.add("medindo");
    const y = el.getBoundingClientRect().top + scrollY;
    html.classList.remove("medindo");
    return y;
  };
  if (camadas.length) {
    html.classList.add("empilhar");
    camadas.forEach((c) => c.classList.add("camada"));
    // Seção mais alta que a tela para com o pé dela no pé da tela; seção curta para no topo
    const fixarTopos = () => camadas.forEach((c) => { c.style.top = `min(0px, calc(100svh - ${c.offsetHeight}px))`; });
    fixarTopos();
    // O ScrollTrigger mede tudo sem o "sticky", para os gatilhos ficarem nas posições reais
    const antes = () => { html.classList.add("medindo"); fixarTopos(); };
    const depois = () => html.classList.remove("medindo");
    ScrollTrigger.addEventListener("refreshInit", antes);
    ScrollTrigger.addEventListener("refresh", depois);
    limpar.push(() => { ScrollTrigger.removeEventListener("refreshInit", antes); ScrollTrigger.removeEventListener("refresh", depois); });

    // A seção de baixo escurece e recua um pouco enquanto a próxima a cobre
    camadas.forEach((c) => {
      const prox = c.nextElementSibling;
      if (!prox) return;
      gsap.fromTo(c, { "--cobre": 0 }, { "--cobre": 1, ease: "none", scrollTrigger: { trigger: prox, start: "top bottom", end: "top top", scrub: true } });
    });

    // Âncoras do menu: vão para a posição real da seção, mesmo que ela esteja parada por baixo de outra
    const irParaAncora = (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey) return;
      const id = decodeURIComponent(a.getAttribute("href").slice(1));
      const alvo = id && document.getElementById(id);
      if (!alvo) return;
      e.preventDefault();
      const y = id === "inicio" ? 0 : Math.max(0, topoNatural(alvo) - 80);
      if (lenis) lenis.scrollTo(y); else scrollTo({ top: y });
      history.pushState(null, "", "#" + id);
      if (!alvo.hasAttribute("tabindex")) alvo.setAttribute("tabindex", "-1");
      alvo.focus({ preventScroll: true });
    };
    document.addEventListener("click", irParaAncora);
    limpar.push(() => document.removeEventListener("click", irParaAncora));

    // Teclado: se o foco cair num item que está coberto por outra seção, rola até ele aparecer
    const mostrarFoco = (e) => {
      const el = e.target, c = el.closest && el.closest(".camada");
      if (!c || el === c) return;
      const r = el.getBoundingClientRect();
      const x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), yc = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2));
      const visto = document.elementFromPoint(x, yc);
      if (visto && c.contains(visto) && r.top >= 0 && r.bottom <= innerHeight) return;
      const y = Math.max(0, topoNatural(el) - innerHeight / 3);
      if (lenis) lenis.scrollTo(y, { immediate: true }); else scrollTo({ top: y });
    };
    document.addEventListener("focusin", mostrarFoco);
    limpar.push(() => document.removeEventListener("focusin", mostrarFoco));
  }

  /* ── Filme da abertura: a rolagem escolhe o quadro ───────────────────── */
  const cine = document.querySelector(".cine");
  const canvas = cine && cine.querySelector(".cine-canvas");
  const momentos = cine ? [...cine.querySelectorAll(".momento")] : [];
  let ladoAtual = "";
  const atualizarMomentos = (p) => {
    let lado = "esquerda";
    for (const m of momentos) {
      const de = parseFloat(m.dataset.de || 0), ate = parseFloat(m.dataset.ate || 1);
      const ativo = p >= de && (p < ate || (ate >= 1 && p >= 1));
      m.classList.toggle("ativo", ativo);
      m.classList.toggle("passou", !ativo && p >= ate); // já ficou para trás: sai para cima
      if (ativo) lado = m.dataset.lado || lado;
    }
    if (lado !== ladoAtual && cine) { cine.dataset.lado = lado; ladoAtual = lado; }
  };

  if (cine && canvas && S.frames && S.frames.total) {
    const ctx = canvas.getContext("2d");
    const total = S.frames.total;
    const padrao = celular ? S.frames.mobile : S.frames.desktop;
    const src = (i) => padrao.replace("{n}", String(i + 1).padStart(4, "0"));
    const quadros = new Array(total);
    let atual = 0, desenhado = -1;

    const pronto = (i) => quadros[i] && quadros[i].complete && quadros[i].naturalWidth;
    const maisProximo = (i) => {
      for (let d = 0; d < total; d++) {
        if (pronto(i - d)) return i - d;
        if (pronto(i + d)) return i + d;
      }
      return -1;
    };
    function desenhar(i, forcar) {
      const j = maisProximo(i);
      if (j < 0 || (j === desenhado && !forcar)) return;
      const img = quadros[j];
      const cw = canvas.width, ch = canvas.height;
      const escala = Math.max(cw / img.naturalWidth, ch / img.naturalHeight); // "cover"
      const w = img.naturalWidth * escala, h = img.naturalHeight * escala;
      const fx = celular ? 0.5 : (S.frames.focoX ?? 0.5); // ponto de foco horizontal do quadro
      ctx.drawImage(img, (cw - w) * fx, (ch - h) / 2, w, h);
      desenhado = j;
      canvas.classList.add("pronto");
    }
    const carregar = (i) => {
      if (quadros[i]) return quadros[i];
      const img = new Image();
      img.decoding = "async";
      img.src = src(i);
      img.onload = () => { if (atual === i || desenhado === -1) desenhar(i, true); };
      return (quadros[i] = img);
    };
    // Carrega em passadas (1 a cada 8, depois 1 a cada 4…) para cobrir o filme inteiro cedo
    carregar(0);
    if (!reduzir) {
      const fila = [], vistos = new Set([0]);
      for (const passo of [8, 4, 2, 1]) for (let i = 0; i < total; i += passo) if (!vistos.has(i)) { vistos.add(i); fila.push(i); }
      let k = 0, espera;
      const lote = () => { for (let n = 0; n < 6 && k < fila.length; n++) carregar(fila[k++]); if (k < fila.length) espera = setTimeout(lote, 40); };
      lote();
      limpar.push(() => clearTimeout(espera));
    }

    const ajustar = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      desenhar(atual, true);
    };
    const irPara = (p) => {
      const f = Math.round(p * (total - 1));
      if (f !== atual) { atual = f; desenhar(f); }
      atualizarMomentos(p);
    };

    addEventListener("resize", ajustar);
    limpar.push(() => removeEventListener("resize", ajustar));
    ajustar();

    if (movimento) {
      // O Lenis já suaviza a rolagem; o ScrollTrigger só traduz posição em quadro
      ScrollTrigger.create({ trigger: cine, start: "top top", end: "bottom bottom", onUpdate: (st) => irPara(st.progress), onRefresh: (st) => irPara(st.progress) });
    } else if (!reduzir) {
      // Sem GSAP: a rolagem nativa conduz o filme
      const progresso = () => {
        const r = cine.getBoundingClientRect();
        return Math.min(1, Math.max(0, -r.top / ((cine.offsetHeight - innerHeight) || 1)));
      };
      const aoRolar = () => irPara(progresso());
      addEventListener("scroll", aoRolar, { passive: true });
      limpar.push(() => removeEventListener("scroll", aoRolar));
      aoRolar();
    } else {
      atualizarMomentos(0);
    }
  } else if (cine) {
    atualizarMomentos(0);
  }

  /* ── Entrada da abertura: imagem assenta, título sobe palavra por palavra ── */
  const intro = () => {
    const m1 = document.querySelector(".momento--primeiro");
    if (!m1) return liberarAbertura();
    const h1 = m1.querySelector("h1");
    const midia = [cine.querySelector(".cine-poster"), canvas].filter(Boolean);
    html.classList.add("intro"); // o CSS solta o primeiro momento para o GSAP conduzir
    liberarAbertura();
    // Carros de corrida: cada palavra entra de fora da tela pela esquerda, inclinada e borrada pela
    // velocidade, freia forte e endireita com um leve balanço, uma atrás da outra como num pelotão
    const split = window.SplitText ? SplitText.create(h1, { type: "words", wordsClass: "palavra" }) : null;
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.from(midia, { scale: 1.08, duration: 2.2, ease: "power3.out", transformOrigin: "62% 50%" }, 0)
      .from(".topo", { y: -16, opacity: 0, duration: 0.8, clearProps: "transform,opacity" }, 0.1);
    if (split) {
      // Todas percorrem a mesma distância (da palavra mais à direita até fora da tela)
      const caixas = split.words.map((w) => w.getBoundingClientRect());
      const fora = -(Math.max(...caixas.map((c) => c.right)) + 48);
      // Ordem de largada como num pelotão: linha por linha, e em cada linha a palavra da frente
      // (a mais à direita) puxa a fila; quem vem atrás nunca alcança quem está na frente
      const ordem = split.words.map((w, i) => ({ w, linha: Math.round(caixas[i].top), x: caixas[i].right }))
        .sort((a, b) => a.linha - b.linha || b.x - a.x);
      const largada = new Map(ordem.map((o, k) => [o.w, k * 0.12]));
      const atraso = (i, el) => largada.get(el);
      tl.from(split.words, { x: fora, duration: 1.05, ease: "expo.out", stagger: atraso }, 0.2)
        .from(split.words, { opacity: 0, duration: 0.25, ease: "power1.out", stagger: atraso }, 0.2)
        .from(split.words, { filter: "blur(8px)", duration: 0.6, ease: "power2.out", stagger: atraso }, 0.2)
        .from(split.words, { skewX: -24, duration: 1.2, ease: "back.out(2.6)", stagger: atraso, transformOrigin: "0% 100%" }, 0.2);
    } else tl.from(h1, { x: -48, opacity: 0, duration: 0.9 }, 0.2);
    // O texto de apoio e os botões chegam atrás, no vácuo, com um deslize curto
    tl.from(m1.querySelector(".apoio"), { x: -32, skewX: -10, opacity: 0, duration: 0.8 }, 0.75)
      .from(m1.querySelectorAll(".acoes > *"), { x: -32, skewX: -10, opacity: 0, duration: 0.7, stagger: 0.1 }, 0.9);
    const encerrar = () => {
      if (split) split.revert();
      gsap.set([...midia, m1.querySelector(".apoio"), ...m1.querySelectorAll(".acoes > *")], { clearProps: "transform,opacity,filter" });
      html.classList.remove("intro");
    };
    tl.eventCallback("onComplete", encerrar);
    // Rolar durante a entrada termina a sequência na hora: nada fica pela metade
    const pular = () => { if (tl.isActive()) tl.progress(1); };
    if (lenis) lenis.on("scroll", pular); else addEventListener("scroll", pular, { passive: true, once: true });
    limpar.push(() => tl.kill());
  };

  /* ── Seções: títulos palavra por palavra, depois o texto e as fotos ───── */
  const revelarSecoes = () => {
    // Títulos: máscara por palavra; a frase inteira continua sendo o nome acessível
    if (window.SplitText) {
      document.querySelectorAll(".secao h2, .piloto-nome, .frase-grande, .rodape-lema").forEach((t) => {
        const split = SplitText.create(t, { type: "words", wordsClass: "palavra", mask: "words" });
        gsap.from(split.words, {
          yPercent: 115, duration: 1, ease: "expo.out", stagger: 0.06,
          scrollTrigger: { trigger: t, start: "top 88%", once: true },
          onComplete: () => split.revert(),
        });
      });
    }

    // Rótulo com traço: o traço cresce e o texto vem atrás
    gsap.utils.toArray(".rotulo").forEach((r) => {
      gsap.from(r, { opacity: 0, x: -16, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: r, start: "top 90%", once: true } });
    });

    // Texto de apoio, linhas e blocos: entram em sequência, 24px abaixo
    const apoio = [
      ".lista-cabeca > p:not(.rotulo)", ".lista-cabeca > .link", ".lista-grupo", ".item",
      ".pilotos-nomes", ".piloto-funcao", ".piloto-texto > p:not(.piloto-funcao)", ".piloto .fatos",
      ".sobre-texto", ".sobre-grade > div:last-child > p:not(.sobre-texto):not(.numero)", ".numero",
      ".passos li", ".pergunta", ".visita-dados > p:not(.rotulo)", ".visita-dados .acoes", ".fatos--visita",
      ".rodape-logo", ".rodape-grade > div",
    ].join(",");
    gsap.set(apoio, { opacity: 0, y: 24 });
    ScrollTrigger.batch(apoio, {
      start: "top 90%", once: true,
      onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08, overwrite: true, clearProps: "transform" }),
    });

    // Fotos dos pilotos: o recorte abre de cima para baixo e a foto assenta
    gsap.utils.toArray(".piloto-foto, .dupla-foto").forEach((f) => {
      const img = f.querySelector("img");
      const tl = gsap.timeline({ scrollTrigger: { trigger: f, start: "top 85%", once: true } });
      tl.fromTo(f, { clipPath: "inset(0% 0% 100% 0%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 1.2, ease: "expo.inOut", clearProps: "clipPath" })
        .from(img, { scale: 1.15, duration: 1.6, ease: "expo.out" }, 0.1);
    });

    // Foto cheia: parallax curto, preso à rolagem
    gsap.utils.toArray(".foto-cheia img").forEach((img) => {
      gsap.fromTo(img, { yPercent: -7 }, { yPercent: 7, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
    });

    // Zebra: desliza com a rolagem, como a borda da pista passando
    gsap.utils.toArray(".zebra").forEach((z) => {
      gsap.to(z, { backgroundPositionX: "+=320px", ease: "none", scrollTrigger: { trigger: z, start: "top bottom", end: "bottom top", scrub: 0.6 } });
    });

    // +12: conta até o número real ao entrar
    const valor = document.querySelector(".numero-valor");
    if (valor) {
      const final = parseInt(valor.textContent.replace(/\D/g, ""), 10) || 0;
      const n = { v: 0 };
      valor.setAttribute("aria-label", valor.textContent);
      gsap.to(n, {
        v: final, duration: 1.4, ease: "power2.out", snap: { v: 1 },
        scrollTrigger: { trigger: valor, start: "top 90%", once: true },
        onUpdate: () => { valor.textContent = "+" + n.v; },
      });
    }
  };

  if (movimento) {
    // Divisão de palavras depende das métricas da fonte: espera a fonte (no máximo 1,2 s)
    const fontes = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 1200))]);
    fontes.then(() => {
      intro();
      revelarSecoes();
      ScrollTrigger.refresh();
    });
    const refazer = () => ScrollTrigger.refresh();
    addEventListener("load", refazer);
    limpar.push(() => removeEventListener("load", refazer));
  }

  /* ── Topo, menu do celular, WhatsApp flutuante ────────────────────────── */
  const topo = document.querySelector(".topo");
  const whats = document.querySelector(".whats");
  const aoRolar = () => {
    const y = lenis ? lenis.scroll : scrollY;
    topo && topo.classList.toggle("rolou", y > 40);
    // some durante o filme (a abertura já tem o próprio botão e o texto não fica coberto)
    const fimDoFilme = cine ? cine.offsetHeight - innerHeight * 0.4 : innerHeight * 0.6;
    whats && whats.classList.toggle("visivel", y > fimDoFilme);
  };
  if (lenis) lenis.on("scroll", aoRolar);
  else addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  const menu = document.querySelector(".menu");
  const menuBotao = document.querySelector(".menu-botao");
  if (menu && menuBotao) {
    const fechar = () => { menu.classList.remove("aberto"); menuBotao.setAttribute("aria-expanded", "false"); menuBotao.textContent = "Menu"; };
    menuBotao.addEventListener("click", () => {
      const abrir = !menu.classList.contains("aberto");
      menu.classList.toggle("aberto", abrir);
      menuBotao.setAttribute("aria-expanded", String(abrir));
      menuBotao.textContent = abrir ? "Fechar" : "Menu";
      if (abrir) topo.classList.add("rolou");
    });
    menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", fechar));
    addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });
  }

  document.querySelectorAll("[data-ano]").forEach((el) => (el.textContent = new Date().getFullYear()));

  /* ── Links de WhatsApp (botão flutuante e qualquer [data-whats]) ──────── */
  if (S.whatsapp) {
    const num = String(S.whatsapp.numero || "").replace(/\D/g, "");
    const url = `https://wa.me/${num}?text=${encodeURIComponent(S.whatsapp.mensagem || "")}`;
    document.querySelectorAll("[data-whats]").forEach((a) => { a.href = url; a.target = "_blank"; a.rel = "noopener"; });
  }

  /* ── Limpeza ao sair (sem bfcache) ───────────────────────────────────── */
  addEventListener("pagehide", (e) => {
    if (e.persisted) return;
    limpar.forEach((f) => f());
    if (temGsap) ScrollTrigger.getAll().forEach((st) => st.kill());
  });
})();
