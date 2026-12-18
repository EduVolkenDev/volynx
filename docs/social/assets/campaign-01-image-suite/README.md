# VOLYNX Image Suite — Campaign 01 assets

Pacote bilíngue para a primeira campanha pública da Image Suite. As peças usam a mesma linguagem visual da plataforma: fundo quase preto, azul-ciano de interface, dourado de destaque, vidro, profundidade e bastante respiro para o produto continuar sendo o protagonista.

## Exports prontos

| Arquivo | Formato | Uso |
| --- | --- | --- |
| `image-suite-campaign-01-vertical-pt-BR.png` | 1080 × 1920 | Reel/Story/Status em português |
| `image-suite-campaign-01-vertical-en-GB.png` | 1080 × 1920 | Reel/Story em inglês |
| `image-suite-campaign-01-square-pt-BR.png` | 1200 × 1200 | Feed/carrossel em português |
| `image-suite-campaign-01-square-en-GB.png` | 1200 × 1200 | Feed/carrossel em inglês |
| `image-suite-campaign-01-landscape-pt-BR.png` | 1600 × 900 | LinkedIn/site em português |
| `image-suite-campaign-01-landscape-en-GB.png` | 1600 × 900 | LinkedIn/site em inglês |

As três matrizes sem texto ficam preservadas para futuras campanhas:

- `image-suite-campaign-01-vertical-base.png`
- `image-suite-campaign-01-square-base.png`
- `image-suite-campaign-01-landscape-base.png`

## Uso recomendado

- Publicar cada idioma no canal correspondente; não misturar PT e EN na mesma arte.
- Usar o texto de legenda e os links rastreáveis em `../../campaign-01-image-suite.md`.
- Para vídeo, aplicar zoom lento de 3–5% e uma entrada suave do brilho; não adicionar filtros que reduzam o contraste do fundo.
- O texto “processamento local no navegador” descreve o posicionamento da campanha; manter a implementação do produto alinhada ao comportamento real antes de transformar a frase em promessa técnica ampla.

## Regenerar

Com `ImageMagick` instalado, executar `./build-assets.sh` a partir desta pasta. O script mantém as dimensões, a tipografia, as cores e os textos localizados de forma reproduzível.
