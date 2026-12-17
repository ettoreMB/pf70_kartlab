# PF70 Driver Lab

Site da PF70 Driver Lab: equipe de kart, escola de pilotagem, treinos e aluguel de kart na V11 Arena Kart, em Arujá (SP).

Site estático (HTML, CSS e JavaScript, sem etapa de build). A abertura é um filme que avança com a rolagem, desenhado em canvas a partir de 120 quadros WebP.

## Rodar localmente

```bash
cd site
python3 -m http.server 4173
```

Abra http://localhost:4173.

## Estrutura

- `site/`: o site publicável (`index.html`, `estilo.css`, `app.js`, `config.js`, `assets/`)
- `brief.json`: briefing do projeto
- `prints/`: capturas de tela de conferência

## Movimento

GSAP 3 (ScrollTrigger e SplitText) e Lenis, guardados em `site/assets/vendor`. As seções se empilham: cada uma para quando o fim dela chega ao pé da tela e a próxima sobe por cima. Com "reduzir movimento" ativado, o site mostra tudo direto no estado final.

## Ainda a trocar

Os trechos marcados com `data-amostra` no `index.html` são provisórios: o texto e a foto do Luccas Luiz, a frase sobre capacete e macacão, a idade mínima e os preços.
