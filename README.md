# V5 Legis AI

Plataforma de IA para Câmaras Municipais de Minas Gerais. O foco é um **assistente legislativo personalizado por Câmara**: ao criar uma proposição, a pessoa usa botões como *Redigir*, *Corrigir*, *Analisar*, *Gerar ementa* e *Criar pauta*, e a IA trabalha com o Regimento Interno, a Lei Orgânica e os modelos oficiais daquela Câmara.

Módulos:

| Módulo | O que faz |
|---|---|
| **Proposições + IA** (núcleo) | Editor de indicação, requerimento, moção, projetos de lei, resolução e decreto legislativo. Começa no modelo oficial da Câmara. Botões de IA, protocolo com numeração automática ou manual (configurável por Câmara, com "último número usado" para quem começa no meio do ano). |
| **Pergunte à IA** | Chat de dúvidas que responde **só sobre administração pública** (processo legislativo, licitações, orçamento, emendas, servidores, LRF, transparência...). Usa o Regimento e a Lei Orgânica da Câmara e cita a base legal. Qualquer outro assunto é recusado com uma mensagem padrão. |
| **Pauta** | A secretaria escolhe as proposições protocoladas e a IA monta a pauta na ordem do Regimento. |
| **Base da Câmara** | Documentos de referência (Regimento, Lei Orgânica, leis), modelos por tipo de documento, cotas de uso e painel de consumo/custo. |
| **Emendas impositivas** (opcional) | Cadastro com os 17 itens do art. 7º da IN TCE-MG 05/2025, verificador "X de 17", plano de trabalho e relatório de gestão por link ou PDF, execução lançada à mão ou importada da planilha da Prefeitura (Excel/CSV), histórico. |
| **Painel público de emendas** | `/transparencia/<câmara>`: gráficos por vereador, área e região, tabela completa e CSV. Colunas de execução (empenhado/liquidado/pago) opcionais por Câmara. Pode ser incorporado (iframe) no portal da Câmara. |

Tramitação completa (comissões, pareceres, votação) fica para uma fase seguinte, para Câmaras que não usam nenhum sistema.

## Como a IA funciona

- Usa a **API do Claude** (Anthropic), cobrada por uso. Nada é usado para treinar modelos.
- Modelos por tarefa, como no estudo de custo: **Claude Haiku 5.5** para corrigir, gerar ementa e montar pauta; **Claude Sonnet 5.5** para redigir e analisar. Dá para trocar no `.env` (`IA_MODELO_SIMPLES`, `IA_MODELO_AVANCADO`).
- Instruções fixas de escopo legislativo + a base da Câmara vão em toda chamada, com **cache de prompt** (a parte repetida custa ~5% do preço normal).
- No Sonnet, se um pedido for recusado pelos filtros de segurança, a API tenta de novo num modelo alternativo automaticamente.
- **Controle de custo:** cota mensal por perfil (vereador 150, assessor 300, secretaria 1000...), teto da Câmara com alerta em 70% e 90%, limite de tamanho do texto enviado. Cada uso fica registrado (quem, quando, ação, tokens, custo estimado) para auditoria.
- **Pergunte à IA** tem duas barreiras de tema: um filtro rápido (Haiku) classifica a pergunta antes de responder; fora do tema, devolve a mensagem padrão e o modelo principal nem é chamado. Se passar, o Sonnet responde com instruções que também mandam recusar fora do tema (pega conversas que desviam aos poucos). Cada pergunta conta 1 ação da cota; as recusadas ficam registradas como `PERGUNTA_FORA_TEMA`.
- A IA nunca deve inventar dados: onde falta informação, deixa `[PREENCHER: ...]`, e o protocolo é bloqueado enquanto houver esses marcadores.

## Assinatura com Gov.br

Cada proposição tem o bloco **Assinatura**, com duas opções:

- **Integrada** (botão *Assinar com Gov.br*): o sistema gera o PDF, leva o usuário ao login do Gov.br (OAuth, `scope=sign`), recebe a autorização, pede à API do ITI a assinatura do hash SHA-256 (`assinarPKCS7`) e embute o pacote PKCS#7 no PDF (assinatura PAdES, visível em qualquer leitor de PDF e no validar.iti.gov.br). O PDF assinado fica guardado na proposição.
- **Manual** (plano B, sempre disponível): *Baixar PDF*, assinar em [assinador.iti.br](https://assinador.iti.br) e enviar o PDF assinado. O sistema confere se o arquivo tem assinatura digital e mostra quem assinou.

A integrada é configurada **por Câmara** em *Base da Câmara > Assinatura com Gov.br*: desativada, **simulação** (tela de teste no lugar do Gov.br, código `12345`, assinatura sem valor jurídico), homologação do ITI ou produção. Cada Câmara precisa se credenciar na API de assinatura do Gov.br (pedido do gestor do órgão, já integrado ao Login Único; o endereço de retorno tem que ser do domínio do órgão) e informar o `client_id` e o segredo recebidos. O segredo fica cifrado no banco.

Ao protocolar, a assinatura da versão salva do texto vira o **documento oficial** da proposição. O selo "✓ Assinado", com link para esse PDF, aparece na lista de proposições e na pauta. Em *Base da Câmara* dá para ligar **Exigir documento assinado para protocolar** (desligado por padrão).

Manual do ITI: https://manual-integracao-assinatura-eletronica.servicos.gov.br/

## Reuniões e atas

Em **Reuniões e atas**, a secretaria grava a reunião e a IA escreve a ata no modelo da Câmara, junto com presenças, votações, encaminhamentos, pauta da próxima reunião e pendências (com caixa para marcar como feita).

Formas de gravar:

- **Celular, presencial** (sempre ligada): *Gravar agora*. O áudio vai para o próprio aparelho (IndexedDB) a cada 10 segundos e é enviado em partes de 10 minutos. Sem internet, fica guardado e é enviado sozinho quando a conexão volta (ou ao abrir a tela de novo). A tela pede para ficar ligada (Wake Lock). A página precisa ser aberta com internet.
- **Arquivo** (sempre ligada): áudio ou vídeo gravado de outra forma. Arquivos acima de 25 MB têm o áudio extraído e cortado em partes no próprio navegador.
- **Reunião online**, cada uma ligável em *Base da Câmara > Gravação de reuniões e atas*:
  - **Aba do navegador** (Chrome/Edge no computador, custo zero): grava o som da aba do Meet/Zoom/Teams misturado com o microfone de quem grava.
  - **Google Meet**: depois da reunião, busca a transcrição feita pelo próprio Meet (Meet REST API, `meetings.space.readonly`). Exige Google Workspace pago com transcrição ligada e uma credencial OAuth no Google Cloud. Tem modo simulação.
  - **Robô participante** (Recall.ai): entra pelo link, grava e transcreve. Tem modo simulação.

A IA do Claude não ouve áudio: a **transcrição** usa um serviço compatível com a API da OpenAI (`/audio/transcriptions`, padrão `whisper-1`, US$ 0,006/min), com chave por Câmara ou `OPENAI_API_KEY`. Em **simulação** (padrão), usa uma transcrição de exemplo com os vereadores da Câmara. Sem `ANTHROPIC_API_KEY`, a ata sai como **demonstração**. Os custos (transcrição, robô e ata) entram no painel de uso de *Base da Câmara*.

## Testando sem instalar nada (GitHub Codespaces)

1. No GitHub, abra o repositório e escolha o branch do PR (ou `main`, depois do merge).
2. Clique no botão verde **Code** > aba **Codespaces** > **Create codespace on ...**.
3. Espere uns 3 a 5 minutos: o ambiente instala tudo, cria o banco e os dados de exemplo sozinho.
4. O sistema abre numa nova aba do navegador. Se não abrir, vá na aba **Ports** e clique no endereço da porta 3000.
5. Entre com `secretaria@valeverde.mg.leg.br` e senha `camara123`.
   Para cadastrar usuários, entre como administrador (`admin@valeverde.mg.leg.br`, mesma senha) e abra **Usuários**. Cada usuário novo recebe uma senha provisória e cria a própria senha no primeiro acesso.

Para ligar a IA no Codespaces: em github.com > Settings > Codespaces > **Secrets**, crie `ANTHROPIC_API_KEY` com a sua chave e libere para este repositório. Depois recrie o codespace.

Para atualizar um codespace que já existe com a versão nova, rode no terminal:

```bash
git pull && bash .devcontainer/preparar.sh && npm run dev
```

Se a página der erro 504 (demorou muito para responder), é a primeira compilação no modo de desenvolvimento, que é lenta na máquina do Codespaces. Espere o terminal mostrar "Ready" e recarregue. Para um teste mais rápido, use o modo de produção: aperte Ctrl+C e rode `npm run testar` (compila uma vez, depois todas as páginas abrem na hora).

O Codespaces tem uma cota gratuita mensal. Pare o codespace quando terminar (github.com/codespaces > ... > Stop).

## Rodando localmente

Pré-requisitos: Node 22+ e Docker (ou um PostgreSQL 16).

```bash
cp .env.example .env          # ajuste SESSION_SECRET e ANTHROPIC_API_KEY
docker compose up -d          # sobe o PostgreSQL
npm install
npx prisma migrate dev        # cria as tabelas
npx prisma db seed            # Câmara fictícia de exemplo
npm run dev
```

Acesse http://localhost:3000. Usuários de exemplo (senha `camara123`):

| E-mail | Perfil |
|---|---|
| secretaria@valeverde.mg.leg.br | Secretaria legislativa |
| admin@valeverde.mg.leg.br | Administrador |
| juridico@valeverde.mg.leg.br | Jurídico |
| ana.paula@valeverde.mg.leg.br | Vereadora |
| assessor.carlos@valeverde.mg.leg.br | Assessor (gabinete 2) |

Painel público de exemplo: http://localhost:3000/transparencia/vale-verde

Sem `ANTHROPIC_API_KEY`, o sistema funciona normalmente e os botões de IA mostram um aviso. A chave é criada em https://platform.claude.com.

## Comandos

```bash
npm test          # testes (vitest)
npm run lint
npm run build
```

## Perfis e permissões

- **Vereador e assessor**: veem e editam só as proposições e emendas do próprio gabinete, enquanto estão em rascunho.
- **Secretaria e administrador**: tudo da Câmara, protocolo, pauta, base da Câmara, cotas, situação e execução das emendas.
- **Jurídico**: consulta tudo e usa *Analisar*. Vê as atas das reuniões, mas não grava.

Cada Câmara só enxerga os próprios dados (todas as consultas filtram pela Câmara da sessão).

## Estrutura

```
prisma/schema.prisma        modelo de dados
prisma/seed.ts              dados de exemplo (fictícios)
src/lib/ia/                 prompts, execução da IA, cotas, preços, modelos padrão
src/lib/conformidade.ts     verificador da IN TCE-MG 05/2025
src/app/(interno)/          telas internas (proposições, pauta, emendas, configurações)
src/app/transparencia/      painel público e CSV
tests/                      testes unitários
```

## Pendências conhecidas

- Conferir a numeração dos 17 incisos do art. 7º com o texto oficial da IN TCE-MG 05/2025.
- O Regimento do seed é um trecho fictício: carregar o Regimento real de uma Câmara para os testes.
- Documentos de referência entram como texto colado ou `.txt`; upload de PDF/Word e busca por trechos (RAG) para bases grandes vêm depois.
- Extração de emendas de PDF pela IA.
- Assinatura: hoje cada assinatura gera um PDF assinado próprio. Várias assinaturas no mesmo PDF (coautores) e certificado ICP-Brasil (token/A3) vêm depois. Os endereços de produção do ITI são confirmados quando a Câmara recebe as credenciais.
- Tramitação completa.
