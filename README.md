# Qook Tools

Ferramentas desenvolvidas pela Qook Consultoria para a Cloudfy.

## Instalar com Tampermonkey

[Instalar Qook Tools Manager](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/manager/qook-tools.user.js)

Confirme a instalação no Tampermonkey. Atualize as ferramentas antigas pelo menu de verificação de atualizações da extensão. Desative cópias manuais antigas. Recarregue a Cloudfy e abra o ícone de quatro quadrados ao lado de Wiki ou use o menu do Tampermonkey → Abrir Qook Tools.

O painel mostra as versões em execução e o canal disponível. Ferramentas anteriores à integração, desativadas ou ausentes aparecem como não detectadas. Abra o nome da ferramenta para consultar histórico e reinstalar. Os links são públicos.

| Ferramenta | Produção | Beta |
| --- | --- | --- |
| Auditor de Praça | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/cloudfy-auditoria-praca.user.js) | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-auditoria-praca.user.js) |
| Clientes em lote | Em validação | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-clientes-lote.user.js) |
| Conciliador bancário | Em validação | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-conciliador-bancario.user.js) |
| Linhas por página | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/scripts/cloudfy-linhas-por-pagina.user.js) | [Instalar](https://raw.githubusercontent.com/victorgtitan/qook-tools/main/beta/cloudfy-linhas-por-pagina.user.js) |

## Trocar de canal

Escolha Produção ou Beta na linha da ferramenta. Se o canal estiver ausente, clique em **Instalar** e confirme no Tampermonkey. Se os dois canais atualizados já estiverem instalados e habilitados, use **Trocar canal**. Salve o trabalho em andamento e pressione F5. Cada perfil do Chrome guarda sua escolha. Se só um canal estiver habilitado, ele será usado. Se os dois estiverem ativos sem preferência, o primeiro a iniciar assume a página.

## Verificações

A primeira abertura com o cabeçalho da Cloudfy carrega o catálogo. Novas aberturas usam a última consulta bem-sucedida por 15 minutos. Uma sessão contínua consulta novamente após 120 minutos. Abas compartilham essa informação. O Chrome pode adiar temporizadores de abas suspensas. O botão **Verificar atualizações** consulta imediatamente. Em caso de falha, o painel mantém o último catálogo e tenta novamente após 15 minutos.

O contador considera as versões em execução no canal ativo. Após atualização pelo Tampermonkey, recarregue para que a nova versão se apresente ao painel.

## Publicar atualizações

1. No GitHub Desktop, use **Fetch origin** e **Pull origin** quando disponível para receber mudanças automáticas do catálogo.
2. Na branch main, edite o arquivo em beta, scripts (produção) ou manager. Aumente @version no formato 1.2.3. Para promover uma alteração, preserve o cabeçalho de destino e atualize o corpo do script.
3. Faça commit e push. Acompanhe **Actions → Atualizar catálogo Qook**. O fluxo confere a sintaxe e os endereços e envia catalog.json quando houver mudanças. A automação precisa de permissão de escrita na main. Para gerar o catálogo localmente com Node.js, execute `node .github/catalog.mjs` na raiz e publique o arquivo gerado.
4. Novas ferramentas precisam usar o mesmo arquivo .user.js nos dois canais e o bloco de registro das ferramentas atuais, com o identificador igual ao nome sem .user.js. Use namespace qook.cloudfy.beta para beta e qook.cloudfy para produção.
