# Edital verticalizado PGE-BA — Procurador 2026

Página editável do cronograma de estudos. As marcações e os textos são gravados
direto na planilha do Google Sheets, então todo mundo que abre o site vê o mesmo progresso
(a página atualiza sozinha a cada 30 segundos).

## Arquivos

- `index.html`: a página.
- `config.js`: onde vai a URL do script da planilha (uma linha).
- `apps-script/Code.gs`: o script que liga a planilha ao site.

## Passo a passo

### 1. Planilha no Google Sheets
Use a planilha original no Google Sheets. Se só tiver o `.xlsx`, envie ao Google Drive e
abra com **Google Planilhas** (Arquivo → Salvar como Planilhas Google).
Os nomes das abas precisam continuar iguais aos do arquivo original.

### 2. Script da planilha
1. Na planilha: **Extensões → Apps Script**.
2. Apague o conteúdo de `Código.gs` e cole todo o conteúdo de `apps-script/Code.gs`. Salve.
3. **Implantar → Nova implantação** → engrenagem → **App da Web**.
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
4. Clique em **Implantar**, autorize o acesso com sua conta Google e copie a
   **URL do app da Web** (termina em `/exec`).

### 3. Ligar o site à planilha
Em `config.js`, cole a URL:

```js
window.PGEBA_API = 'https://script.google.com/macros/s/XXXXXXXX/exec';
```

### 4. Vercel
Importe o repositório no Vercel (Framework Preset: **Other**, sem comando de build).
Cada alteração em `config.js` ou `index.html` enviada ao GitHub publica de novo.

## Questões feitas
Em cada bloco da aba Disciplinas dá para anotar quantas questões foram certas e erradas (o total feito é a soma).
Os números vão para as colunas J a M da aba da disciplina (a média é calculada na coluna M).
Isso exige a versão atual de `apps-script/Code.gs`: cole o script novo e publique uma **Nova versão**.
Até lá, os números ficam salvos só no navegador e são enviados depois da atualização.

## Anotações
Cada bloco tem um campo de anotações, gravado na coluna N da aba da disciplina
(também exige a versão atual do script).

## Bom saber

- Se mudar o script depois, use **Implantar → Gerenciar implantações → Editar → Nova versão**
  para manter a mesma URL.
- Quem tiver o link do site pode marcar e editar. A URL do script fica visível no código
  da página, então compartilhe o link só com quem deve ter acesso.
- O script só grava nas colunas de texto e de checkbox; as fórmulas de progresso da
  planilha continuam calculando normalmente.
- Sem a URL configurada, a página funciona, mas salva só no navegador de cada pessoa.
