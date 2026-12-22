# State of HIStory

Reprodutor da discografia de Michael Jackson: álbuns, singles, singles
promocionais, coletâneas, participações, produtores e compositores —
incluindo demos, snippets, remixes e demais versões no catálogo.

## Aviso importante

- **Projeto de fã, sem afiliação** com o espólio de Michael Jackson, com
  gravadoras ou com qualquer detentor de direitos.
- Este repositório contém **apenas código e informações factuais**
  (nomes de faixas, álbuns, anos e créditos). Nenhuma música, capa,
  foto ou vídeo vem embutido.
- **Cada pessoa é responsável pelo conteúdo que colocar** na sua cópia:
  use apenas arquivos e links que você tem o direito de usar.
- Este projeto não ensina nem facilita pirataria.

## Como usar

1. Abra o `index.html` (ou o link do GitHub Pages, abaixo).
2. Clique na engrenagem **⚙** para montar a sua coleção: em cada faixa,
   cole o link do arquivo no **seu** Google Drive (compartilhado como
   “qualquer pessoa com o link”) ou de um áudio direto, ou upe o arquivo
   de áudio. Use os filtros (Todas / Sem arquivo / Com arquivo) e a busca
   para achar as faixas.
3. Nas páginas de álbum/coletânea/pessoa, o botão **Adicionar capa**
   guarda a sua capa. Sem capa, aparece um placeholder com o nome.
4. Tudo (links, uploads, capas, notas em estrelas e últimos ouvidos)
   fica guardado **só no seu navegador** — nada é enviado para servidor
   nenhum. Limpar os dados do navegador apaga a sua coleção local.

Faixas sem arquivo aparecem esmaecidas como “ainda não está na sua
coleção” e não tocam até você adicionar a sua fonte.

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
- `assets/covers/` e `assets/people/` — pastas vazias, reservadas para
  quem quiser versionar as próprias imagens no repositório.
