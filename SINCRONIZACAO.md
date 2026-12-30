# Conta e sincronização das estatísticas — passo a passo

O State of HIStory pode sincronizar **só as estatísticas de audição**
(reproduções, segundos ouvidos e últimos ouvidos) entre celular,
computador e perfis diferentes, usando um projeto **gratuito do
Supabase criado por você**. Login é por **link no e-mail**, sem senha.
Áudios, fotos e clipes **não** sobem: continuam guardados só no
navegador de cada aparelho. Sem configurar nada, o site segue
funcionando só local, como sempre.

Você faz a parte da conta (ninguém pode criar por você); o site já
está pronto para usar. Leva uns 5 minutos, uma vez só.

## 1. Criar o projeto gratuito

1. Entre em <https://supabase.com> e crie sua conta (pode ser com o
   GitHub ou e-mail).
2. **New project**: dê um nome (ex.: `state-of-history`), escolha uma
   senha de banco qualquer (guarde; ela não vai no site) e a região
   mais perto de você (ex.: South America / São Paulo, se aparecer).
3. Espere o projeto terminar de criar (1–2 minutos). O plano gratuito
   basta de sobra para as estatísticas.

## 2. Criar a tabela (colar e rodar)

1. No projeto, abra **SQL Editor** → **New query**.
2. Cole o conteúdo inteiro do arquivo
   [`supabase-setup.sql`](supabase-setup.sql) deste repositório.
3. Clique em **Run**. Deve aparecer “Success”. Isso cria a tabela
   `soh_stats` com a proteção ligada: cada conta só enxerga as
   próprias estatísticas.

## 3. Liberar o endereço do site para o login

1. Abra **Authentication** → **URL Configuration**.
2. Em **Site URL**, coloque:
   `https://luigymonsores.github.io/state-of-history/`
3. Em **Redirect URLs**, adicione o mesmo endereço:
   `https://luigymonsores.github.io/state-of-history/`
4. Salve.

Sem isso, o link do e-mail não volta para o site.

## 4. Pegar a URL e a chave pública do projeto

1. Abra **Project Settings** → **API** (ou **API Keys**).
2. Copie a **Project URL** — algo como
   `https://abcdefgh.supabase.co`.
3. Copie a chave **publishable** (começa com `sb_publishable_`) — em
   projetos antigos ela se chama **anon public** (começa com `eyJ`).
   Essa chave é pública por desenho: quem protege os dados é o login
   + a proteção da tabela.
4. **Nunca** use a chave **secret** / **service_role** no site. Ela
   ignora a proteção e não deve sair do painel.

## 5. Configurar no site (em cada aparelho/perfil)

1. Abra o State of HIStory → engrenagem → aba **Configurações** →
   **Conta e sincronização das estatísticas**.
2. Cole a **URL do projeto** e a **chave publishable/anon** e clique
   em **Guardar configuração neste aparelho**.
3. Digite **o mesmo e-mail** em todos os aparelhos e clique em
   **Enviar link de login**.
4. Abra o e-mail **naquele aparelho** e clique no link: você volta
   para o site já logado e as estatísticas sincronizam.
5. Repita nos outros aparelhos/perfis com o mesmo e-mail. Pronto:
   ouvir num aparelho aparece nas estatísticas dos outros.

A sincronização depois é automática: ao abrir o site, ao voltar para
a aba e cerca de 30 segundos depois de ouvir algo. O botão
**Sincronizar agora** força na hora.

## Como a mistura funciona (sem contar duas vezes)

Cada aparelho guarda o que já sincronizou. Ao sincronizar, só o que
foi ouvido **desde o último sync** daquele aparelho soma sobre o que
está na nuvem — ouvir no celular e no computador no mesmo dia soma
os dois, sem dobrar o histórico. Num aparelho novo, vale o maior
contador de cada faixa/dia, para o histórico antigo não duplicar.

## Se algo der errado

- **Link do e-mail abre página errada / não volta:** confira o passo
  3 (Site URL e Redirect URLs exatamente como acima).
- **“Não deu para enviar o link”:** confira URL/chave coladas e se o
  e-mail está certo. O Supabase gratuito limita quantos e-mails de
  login saem por hora; se pedir demais seguidos, espere um pouco.
- **Sincronizou num aparelho e não no outro:** os dois precisam estar
  logados com o **mesmo e-mail** e com a mesma URL/chave configuradas.
- **Quero desligar:** botão **Sair da conta** em cada aparelho. As
  estatísticas locais continuam; apagar a linha/projeto no Supabase
  apaga a cópia da nuvem.

## Privacidade

Na nuvem fica só um JSON com contadores por faixa/dia e o horário da
última audição de cada faixa, ligado ao seu e-mail de login. Nada de
áudio, foto, clipe, nome de arquivo ou localização.
