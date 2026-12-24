# State of HIStory

Reprodutor da discografia de Michael Jackson: álbuns, singles, singles
promocionais, coletâneas, participações, produtores e compositores —
incluindo demos, snippets, remixes e demais versões no catálogo.

## Aviso importante

- **Projeto de fã, sem afiliação** com o espólio de Michael Jackson, com
  gravadoras ou com qualquer detentor de direitos.
- Este repositório contém código, informações factuais (nomes de
  faixas, álbuns, anos e créditos) e as artes do projeto (capas, fotos
  e clipe de fundo). **Nenhuma música, link ou acesso pessoal** vem
  embutido: as faixas são colocadas por cada pessoa.
- **Cada pessoa é responsável pelo conteúdo que colocar** na sua cópia:
  use apenas arquivos e links que você tem o direito de usar.
- Este projeto não ensina nem facilita pirataria.

## Como usar

1. Abra o `index.html` (ou o link do GitHub Pages, abaixo).
2. Clique na engrenagem **⚙** para montar a sua coleção: em cada faixa,
   upe o arquivo de áudio (o jeito garantido), cole um link direto de
   áudio, ou cole o link do **arquivo** no seu Google Drive — não da
   pasta — compartilhado como “qualquer pessoa com o link”. Atenção: o
   Google pode bloquear link do Drive tocando em outro site, então essa
   opção nem sempre funciona; se não tocar, upe o arquivo. Use os
   filtros (Todas / Sem arquivo / Com arquivo) e a busca para achar as
   faixas.
3. As capas e fotos já vêm com o projeto. Nas páginas de
   álbum/coletânea/pessoa, o botão **Adicionar capa** troca pela sua.
4. Tudo (links, uploads, capas, notas em estrelas e últimos ouvidos)
   fica guardado **só no seu navegador** — nada é enviado para servidor
   nenhum. Limpar os dados do navegador apaga a sua coleção local.

Faixas sem arquivo aparecem esmaecidas como “ainda não está na sua
coleção” e não tocam até você adicionar a sua fonte.

Na aba **Videoclipes** das configurações ficam todos os videoclipes,
um por faixa, para upar cada um (ou vários de uma vez pelo nome com
traços, como `billie-jean.mp4`). Com **“Música em sincronia em tempo
real com o fundo”** ligado, quando a faixa daquele clipe toca, o fundo
vira o clipe dela na mesma posição da música — pausa e avanço
acompanham; sem clipe para a faixa, o fundo segue na rotação normal.

## Como publicar no GitHub Pages

1. Crie um repositório novo no GitHub (por exemplo, `state-of-history`).
2. Suba todos os arquivos desta pasta para o repositório (arrastar e
   soltar na página do repositório funciona).
3. No repositório, vá em **Settings → Pages** e, em “Build and
   deployment”, escolha **Deploy from a branch**, branch `main`, pasta
   `/ (root)`. Salve.
4. Aguarde cerca de um minuto e abra o link que o GitHub mostrar
   (`https://SEU-USUARIO.github.io/state-of-history/`). Depois de cada
   atualização, recarregue com **Ctrl+Shift+R** para furar o cache.

## Estrutura

- `index.html`, `style.css`, `app.js` — o site estático (sem build).
- `data/catalog.js` — o catálogo factual (faixas, álbuns, coletâneas,
  créditos). Editar aqui muda o catálogo de todo mundo que usar a cópia.
- `data/covers.js` — mapa nome → capa/foto em `assets/`.
- `assets/` — capas de álbuns, edições, singles e coletâneas, fotos de
  produtores/compositores, participações e o clipe de fundo.
