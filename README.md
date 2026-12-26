# Qook Tools

Ferramentas da Qook Consultoria para organizar praças de terminais, editar cadastros e conciliar lançamentos bancários.

## Instalação do zero no Google Chrome

Use o perfil do Chrome em que você acessa o sistema. Para instalar as ferramentas, basta o navegador com o Tampermonkey. Você pode fazer isso sem conta no GitHub, Git ou VS Code.

### 1. Instale e habilite o Tampermonkey

1. Abra o [Tampermonkey na Chrome Web Store](https://chromewebstore.google.com/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo).
2. Clique em **Usar no Chrome** e confirme em **Adicionar extensão**.
3. Digite `chrome://extensions` na barra de endereços e pressione Enter.
4. Localize **Tampermonkey**, abra **Detalhes** e ative **Permitir scripts de usuário** (*Allow User Scripts*). Se essa opção estiver ausente, volte à lista de extensões e ative o **Modo do desenvolvedor** no canto superior direito.
5. Para facilitar o acesso, clique no ícone de quebra-cabeça do Chrome e fixe o Tampermonkey na barra.

[Ajuda oficial sobre a permissão de scripts](https://www.tampermonkey.net/faq.php?locale=pt_PT&q=Q209)

### 2. Instale o gerenciador

1. Clique em **[Instalar Qook Tools Manager](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/manager/qook-tools.user.js)**.
2. Na tela do Tampermonkey, confira o nome **Qook Tools Manager** e clique em **Instalar**.
3. Entre no sistema de gestão. Se ele já estiver aberto, pressione **F5**.
4. Clique no **Q branco** perto de **Wiki** ou abra o menu do Tampermonkey e escolha **Abrir Qook Tools**.

### 3. Escolha e instale suas ferramentas

1. Clique no nome de uma ferramenta para ver as versões disponíveis.
2. Na coluna **Canal desejado**, abra **Selecione o canal**. Escolha **Produção** para uso cotidiano ou **Beta** para testar versões em validação. Mesmo que exista apenas uma opção, selecione-a para habilitar o botão **Instalar**.
3. Confira a versão na coluna **Disponível**, clique em **Instalar** e confirme a instalação no Tampermonkey.
4. Volte ao sistema, salve o trabalho em andamento e pressione **F5**. Abra o gerenciador e confira o canal e a versão na coluna **Em uso**.
5. Repita o processo para as demais ferramentas desejadas.

### Se algo não aparecer

- **O link abriu como texto.** Confira a permissão do passo 1, recarregue esta página e clique novamente no link de instalação.
- **O Q branco não apareceu.** No painel do Tampermonkey, confirme que o gerenciador está habilitado no mesmo perfil do Chrome. Recarregue o sistema e tente a opção **Abrir Qook Tools**.
- **A ferramenta aparece como Não detectada.** Confira se está habilitada no Tampermonkey. Se você já usava uma versão antiga, verifique as atualizações da extensão e pressione **F5**.

## Pacotes

Para uma instalação nova, comece pelo **Qook Interface Beta** e pelo **Qook Dashboard Beta**. Para a Pesquisa de Cupons, instale também o **Qook Auditoria Beta**. O Core acompanha os pacotes. Cada instalação é independente. A diferença entre Produção e Beta continua sendo por pacote.

| Pacote | Produção | Beta |
| --- | --- | --- |
| Qook Interface | Paginação original do pacote | Menu lateral, favoritos, recentes, paginação e expansão de grupos |
| Qook Dashboard | — | Painel Clean, calendário, filiais, indicadores, CMC e projeções |
| Qook Produtos | — | Cópia de produto, preços multiloja e Insumos vs. Produtos |
| Qook Clientes | — | Clientes em lote e Excel |
| Qook Estoque | — | Inventário e entrada de mercadorias |
| Qook Financeiro | — | Conciliador bancário com agrupadores e taxa esperada de PIX |
| Qook Fiscal | — | NFC-e e cupons pendentes |
| Qook Auditoria | Auditor de Praça estável | Auditor de Praça e Pesquisa de Cupons |

Na migração, desative os antigos avulsos e os dois scripts externos no Tampermonkey. Atualize o Interface e instale os pacotes desejados. Os arquivos antigos continuam disponíveis para compatibilidade. As versões publicadas ficam em [catalog.json](catalog.json).

### Qook Tools Manager

- Acesso direto ao catálogo por categoria, com descrição e data de publicação de cada ferramenta. Sem canal selecionado, a data indica a publicação mais recente entre os canais.
- O ícone avisa quando há atualizações para ferramentas ativas.
- [WhatsApp para suporte, sugestões e dúvidas · (91) 98443-5392](https://wa.me/5591984435392)

- Mostra as versões em uso e disponíveis por canal. Ao expandir uma ferramenta, você pode consultar o histórico ou reinstalá-la.
- Compartilha a consulta entre abas por 15 minutos. Em sessões contínuas, verifica novamente após 120 minutos. **Verificar atualizações** faz uma consulta imediata.

O menu lateral e o Dashboard acompanham a cor definida na engrenagem da Cloudfy. A barra superior mantém a cor nativa e os painéis usam a paleta clara.

### Qook Dashboard (Beta)

O painel inicial combina a apresentação do Painel Clean e os indicadores antes distribuídos no script de menu. O histórico usa a referência escolhida na Cloudfy, sem exceções fixas por loja ou data. As projeções são estimativas. O Dashboard consulta a rotina nativa de gráficos da Cloudfy, uma requisição por vez. Começa no mês de referência e nos três anteriores. Use **Carregar histórico completo** para os demais meses. O comparativo mostra a cobertura parcial e reserva as variações para períodos completos. A projeção mensal usa até quatro datas por dia da semana e informa quando a base é curta. Dias sem registro ficam fora das médias. Ao trocar a seleção ou sair do painel, o Dashboard descarta respostas pendentes. As metas são locais ao navegador.

### Pesquisa de Cupons (Qook Auditoria Beta)

Na **Pesquisa de cupons** (H02SF0108C), intervalos maiores que sete dias são consultados em blocos sequenciais de até sete dias. Os filtros são enviados em cada bloco. Se a consulta falhar ou for cancelada, a lista anterior é mantida. A coluna Filial identifica a sessão atual. A pesquisa continua restrita a essa filial.

A indicação de pagamento misto conta as formas distintas na descrição da lista. Para conferir o total menos os pagamentos, use **Conferir pagamentos** na página ou em todos os filtrados. É feita uma consulta por cupom fechado. O traço indica que ainda não houve conferência. Cupons excluídos ficam fora do cálculo e respostas ausentes ou ambíguas ficam sem confirmação. A diferença aritmética requer conferência de troco e outras particularidades da venda.

Na lupa, mesa/comanda, data e hora e promoção começam visíveis. Os horários originais são preservados. A hora isolada com segundos aparece apenas na grade principal.

### Qook Interface

#### Linhas por página

- Inicia em 50 registros por página e permite escolher 75, 100, 200, 500, 1.000 ou 10.000 nas grades compatíveis.
- O Beta amplia a cobertura para produtos, caixas, alteração de produtos em lote e grades do Auditor de Praça.

#### Grupos de produtos expandidos (Beta)

- Ao abrir a tela de grupos (H02SF0102A), expande grupos e subgrupos automaticamente. Depois você pode recolher os que quiser.

#### Menu lateral (Beta)

Em telas a partir de 960 px com suporte a popover, passe o mouse ou clique para abrir as opções. Use a estrela para fixar um atalho e **Recentes** para voltar às últimas telas. A ordem segue a Cloudfy. Nos menus com oito ou mais opções, a busca aceita palavras do grupo e da opção, mesmo sem acentos. Enter abre o primeiro resultado. Esc limpa a busca e, com o campo vazio, fecha o submenu. Os atalhos são locais ao navegador.

### Auditor de Praça

- **Em cascata** cria um grupo na raiz da praça a partir do cadastro de produtos, preservando os subgrupos e incluindo os produtos ativos de venda e uso misto. Confira a quantidade de itens e use **Salvar** na Cloudfy para gravar.

- Compara os produtos ativos de venda e de uso misto com os itens da praça. Mostra quais estão dentro e fora dela e sinaliza produtos sem vínculo com ilha de impressão.
- Exporta em PDF ou XLSX todas as páginas filtradas da categoria ativa (fora, dentro ou sem ilha). A grade nativa mostra as pastas da praça e o grupo do cadastro separadamente.
- Permite pesquisar por coluna, conferir grupos e subgrupos e adicionar itens selecionados ao grupo aberto.
- Aceita listas de referências coladas em texto. Exibe uma prévia e sinaliza códigos repetidos, ambíguos ou ausentes.
- Move grupos inteiros ou produtos selecionados entre grupos. Ordena por nome, preço ou palavras-chave na sequência escolhida.
- Aplica uma sequência de cores em lote. Use **Salvar** na tela da praça para gravar as alterações.

### Clientes em lote

- Na Manutenção de clientes, marque os clientes na tabela e clique em **Alterar em lote** à esquerda, na mesma barra de **Colunas**, **Exportar** e **Novo**. Sem seleção, o botão abre a lista do editor. Confira os códigos, filtre ou remova linhas e revise antes de salvar. Salvar inclui as edições ocultas pelos filtros.
- Altera situação, permissões de WhatsApp, SMS e e-mail e observações. Inativar o cadastro desativa a venda a prazo.
- A tabela mostra **Venda a prazo**, **Limite** e **Saldo atual**. Os dados são consultados por página. Use **Consultar todos** antes de filtrar em várias páginas. O traço indica dado indisponível. O saldo só aparece se a ficha retornar CC006_VL_SDOATU.
- Em **Criar por Excel**, baixe o modelo XLSX e preencha a primeira aba com nome, CPF, venda a prazo (Sim ou Não) e saldo limite em reais. Use valores sem fórmulas. Revise os CPFs e o vencimento (dia 10 por padrão). Cria pessoas físicas na categoria Cliente, com permissões de contato desativadas. Empresas que exigem telefone, endereço ou e-mail precisam do cadastro completo.
- Cada gravação é individual. Em caso de falha, confira os cadastros já gravados antes de reenviar as linhas restantes.
- Edita individualmente ou em lote o tipo de cliente ou fornecedor e a categoria da pessoa.
- Configura venda a prazo, dia de vencimento, limite de saldo, negativação e motivo.

### Insumos vs. Produtos

- No relatório H02SF0104S, clique em **Visualizar**. O script consulta a ficha de cada produto ativo e acrescenta quantidade na receita com a unidade do insumo, rendimento da receita, quantidade por unidade produzida, custo unitário e custo do insumo na receita.
- Uma barra mostra o progresso das fichas sem abrir uma janela para cada consulta. O script consulta um produto por vez e aguarda 30 ms a cada 50 fichas ou 1 segundo após uma falha. Uma nova pesquisa interrompe as buscas pendentes da anterior.
- O consumo por unidade divide a quantidade pelo rendimento primário do produto. O consumo por unidade usa quatro casas decimais. O custo unitário usa a última compra (CC040_VL_CULTCOM) ou, se ausente, o custo direto da ficha (CC041_VL_CUSTO). O XLSX exibe os custos em reais e calcula o custo na receita com duas casas por fórmula quando o custo unitário está visível e disponível. São considerados os vínculos diretos, sem somar os componentes de sub-receitas.
- Ajuste a visibilidade em **Colunas**. Use **XLSX** para agrupar os insumos de todas as páginas filtradas sob cada produto. Na coluna **Custo na receita**, a linha do produto soma os custos arredondados dos insumos exportados. Se faltar algum custo, o total fica em branco. Com filtros, o total se refere apenas aos insumos incluídos. No Excel, use + e − para expandir ou recolher cada receita. Código, descrição e quantidade com unidade sempre aparecem na planilha. As demais colunas respeitam a visibilidade da tela. Use **Exportar** para a tabela plana nativa. Dados ausentes ou vínculos ambíguos ficam em branco. O valor zero indica um valor informado pela Cloudfy.

### Entrada de mercadorias

- Em Entrada de mercadorias (H02SF0130A), abra a importação do item e selecione o produto. Em **Conversão de unidade**, informe a quantidade recebida no campo **Qtde. entrada em estoque (convertido)**. Pressione Enter ou saia do campo. Esc cancela a digitação.
- O fator é calculado com até seis casas decimais, mantendo a quantidade da nota. Se o resultado exibido pela Cloudfy divergir da quantidade digitada em quatro casas, o assistente pede revisão.
- Confira a quantidade e o custo na etapa seguinte. O salvamento continua pelo fluxo normal da Cloudfy. Confira o fator a cada entrega, pois o peso pode variar.

### Inventário inteligente

- Em Estoque → Inventário, selecione o centro e carregue os produtos. A grade compacta usa os itens da tela H02SF0102N. Use **Tabela original** para exclusões, exportação e outras operações nativas.
- Digite quantidades ou expressões como `3*12+5` ou `(5,84-0,84)/2`. Use até quatro casas decimais, sem separador de milhar. Enter e setas verticais navegam entre itens. Esc descarta a digitação em curso.
- Use as abas para filtrar a contagem. Campos em branco estão pendentes e zeros em amarelo precisam de revisão. O seletor de linhas fica no rodapé.
- Os indicadores consideram o inventário completo. O impacto estimado usa a diferença entre contagem e saldo anterior multiplicada pelo custo unitário. Itens pendentes ficam fora do cálculo.
- Salve pelo botão da Cloudfy. Um campo em branco pode voltar como zero ao reabrir. Em **Zeros a revisar**, confirme cada zero com Enter ou informe a quantidade real. O controle de confirmação vale durante a edição atual.
- Antes de movimentar, confira todos os itens, inclusive os ocultos pelos filtros. A confirmação final permanece na Cloudfy.

### NFC-e — Cupons pendentes

- Na tela de correção e emissão de NFC-e (H02SF0109H), abra **Cupons pendentes**. Marque um único cupom e clique em **Corrigir NFC-e** ou **Baixar XML**. As linhas carregadas com o script ativo também oferecem os ícones ao passar o mouse.
- A correção abre o assistente da Cloudfy se o sistema retornar os dados do cupom. Confira o destinatário, os itens, os pagamentos e a situação da venda antes de emitir. O script não transmite cupons automaticamente.
- Na etapa de produtos, abra **Informações tributárias** pelo ícone ao lado da validação ou pelo menu da linha. O atalho confere o item da grade antes de chamar a janela nativa.
- Na correção de pendentes e de rejeições identificadas por 564, 531, 602 ou 603, soma os subtotais brutos em centavos e, se todas as bases estiverem disponíveis, as bases de ICMS arredondadas por item. Soma PIS e COFINS em centavos por item quando os dados de ICMS e das contribuições estão disponíveis. Preserva preços, descontos, pagamentos e alíquotas. Interrompe a emissão se a diferença exceder o arredondamento esperado.
- O download exige um XML já disponível na Cloudfy. Cupons ainda sem envio podem não ter XML.

### Conciliador bancário

- **Selecionar todos os PIX** marca entradas e saídas PIX pendentes do dia conforme os filtros. Clique novamente para desmarcar. Em dias mistos, **Só recebidos** marca as entradas PIX e desmarca as saídas PIX do mesmo filtro e dia.
- Use **Data e itens** para conferir a composição e editar a data do agrupamento.

- Compara extrato, sistema e diferença lado a lado. Mostra os títulos sugeridos com valores alinhados e destaca a seleção no extrato.
- Com uma sugestão ativa, use **Opções manuais** para acessar o formulário nativo ou **Voltar à sugestão** para rever os títulos. Sem sugestão, o formulário fica aberto.

- Organiza o extrato por dia em seções recolhíveis. Pesquisa por trechos do histórico, documento, data ou valor e filtra créditos e débitos.
- Seleciona lançamentos individuais ou todos os resultados filtrados de um dia. Exibe o total líquido e alterna entre conciliação individual e agrupada.
- Destaca valores iguais e diferenças de até R$ 0,01. Sugere o ajuste e permite confirmar a conciliação diretamente quando há candidato elegível.
- Para créditos PIX selecionados no mesmo dia, busca um título ou uma combinação de títulos que corresponda ao total. Apresenta até cinco sugestões para conferência.

### Cópia rápida de produto

- Janela compacta com descrição e referência em maiúsculas.

Em **Produtos → Manutenção de produtos**, abra **Copiar**. O nome original aparece sem o sufixo automático. Revise o preço único para venda à vista e a prazo, a taxa de serviço, o grupo e a unidade. Deixe a referência vazia para geração automática ou digite até 30 caracteres. O código de barras é gerado pela Cloudfy. Se a referência for recusada, corrija na mesma janela. Se não houver confirmação, consulte o cadastro antes de repetir. Produtos com grade ou preço individual por filial mantêm a cópia original nesta beta.

### Alterar preços multiloja em lote

**Beta 0.2.0** — O editor acompanha a abertura e o recolhimento da lateral. Nomes longos de filiais aparecem em até duas linhas, com nome completo ao passar o mouse. A edição informa quais itens não puderam ser carregados. Na alteração exclusiva de preços comuns, a conferência inicial aproveita a consulta geral e a verificação final continua por filial.

1. Abra **Produtos → Alterar preços multiloja em lote**. A beta usa a tela de Manutenção de produtos como base. Se o menu não for reconhecido, procure o botão na manutenção. O parâmetro de preço por filial deve estar ativo.
2. Pesquise produtos ativos de venda ou ambos. Marque os itens e clique em **Editar selecionados**. A caixa do cabeçalho seleciona todos os resultados do filtro, inclusive nas outras páginas.
3. Escolha uma operação ou edite as células. A coluna **Todas as filiais** replica valores e Venda PDV no modo individual. O seletor laranja indica estados mistos. No modo comum, a Venda PDV fica indisponível. Para ativar preço comum, escolha a origem. Desativá-lo replica os valores e ativa Venda PDV.
4. Aplique valores fixos ou ajustes em reais e percentuais sobre o preço à vista. Cada preço editado iguala à vista e a prazo. Alterar apenas Venda PDV preserva a diferença. Os ajustes atingem os filtrados em todas as páginas. Um destino parcial exclui produtos de preço comum.
5. Confira os destaques e a contagem. **Salvar alterações** inclui pendências ocultas por filtros posteriores. Use **Desfazer** na linha ou **Descartar** antes de salvar. Sair ou recarregar perde o rascunho.

**Limites da beta** — Teste primeiro em cadastros de homologação. Grades, duplicidades, novos preços zerados e dados inconsistentes ficam bloqueados. A edição direta por filial usa a gravação completa do produto, limitada ao perfil simples observado nos testes, com custo zero, tipo 20, sem ilhas vinculadas, sem dados nutricionais ou receita especial. Alterações simples de modo e preços comuns usam as rotinas em lote. O envio pode ser parcial e não tem reversão automática. Em caso de erro, confira o retorno por produto e recarregue antes de repetir.

## Como trocar de canal

1. Abra o gerenciador e escolha **Produção** ou **Beta** na linha da ferramenta.
2. Se aparecer **Instalar**, confirme a instalação no Tampermonkey. Se as duas versões compatíveis já estiverem habilitadas, clique em **Trocar canal**.
3. Salve o trabalho em andamento e pressione **F5**. Confira a coluna **Em uso**.

Cada perfil do navegador guarda sua preferência por ferramenta. Cópias antigas ou desativadas podem aparecer como **Não detectada**.

## Manutenção

Edite as fontes em `modules/` e os recursos compartilhados em `core/`. A composição e as versões ficam em `.github/interface.mjs`. Suba a versão de cada canal afetado. A produção do Interface 1.0.0 permanece congelada. O Manager tem fonte própria em `manager/`.

Execute `node .github/catalog.mjs` e `node tests/packages.mjs` na raiz. Inclua os instaladores gerados em beta e scripts no mesmo commit das fontes e do catálogo. O fluxo existente do GitHub Actions publica automaticamente apenas o catálogo e os instaladores do Interface. Os arquivos `cloudfy-*.user.js` são avulsos legados fora do catálogo.

### Qook Financeiro · Beta 1.1.0

Em **Extrato bancário → Parâmetros**, configure os nomes e as palavras-chave dos agrupadores. Separe expressões com vírgulas. A seleção por dia respeita os filtros. As preferências ficam no navegador por usuário, empresa, filial e conta identificados pela Cloudfy.

A taxa esperada começa em 0% e vale apenas para créditos do primeiro grupo (PIX). Para sugestões agrupadas, o cálculo considera a soma bruta dos títulos do dia e arredonda a taxa uma vez. Com 3%, R$ 100,00 correspondem a R$ 97,00 líquidos, com tolerância de R$ 0,01 para mais ou para menos. **Conciliar com diferença** usa a ação da Cloudfy após confirmação pelo usuário. A estimativa não cadastra uma tarifa separada.
