/* =============================================================================
   Cockpit / Lakebase — transferir a posse do banco e dos objetos
   -----------------------------------------------------------------------------
   PARA QUE SERVE
   Tirar a posse do banco Postgres do Lakebase de uma identidade que vai ser
   apagada e passá-la para outra (de preferência um GRUPO do Databricks), sem
   perder dado e sem derrubar a aplicação.

   POR QUE NÃO COPIAR O BANCO
   O caminho de "criar uma cópia com o novo dono, apagar o original e renomear
   a cópia" não funciona aqui, por três motivos:
     1. o banco do Cockpit é o `databricks_postgres`, e esse nome é RESERVADO
        pelo Lakebase (junto com postgres, template0 e template1) — a cópia
        nunca poderia receber o nome do original;
     2. renomear um banco pela API encerra todas as conexões ativas, e quem usa
        o nome antigo não reconecta até a string de conexão ser trocada;
     3. trocar o dono é operação suportada: no PATCH do banco
        (/api/2.0/postgres/.../databases/{id}) o campo spec.role é o papel dono,
        e basta passar outro papel existente.
   O que realmente trava a exclusão da conta é outra coisa: não se apaga um
   papel que é dono de um banco. Daí a necessidade desta transferência.

   O QUE SE VIU NA PRÁTICA (dez/2026, banco databricks_postgres)
   As TABELAS são todas dos service principals — tanto as de `cockpit` quanto as
   antigas de `public` —, mas o ESQUEMA `cockpit` pertencia ao dono atual. Ou
   seja: o passo 4 encontra pouca coisa, e mesmo assim encontra. Não confie em
   olhar só pg_class; rode 1.2 a 1.5 inteiras, porque é 1.3 (esquemas) que
   acusa esse caso.
   O esquema ser de outro dono não derruba a aplicação: o service principal do
   Portal cria e altera tabelas por GRANT explícito de USAGE e CREATE, e as
   tabelas são dele. Mas não deixe o esquema parado no papel intermediário —
   termine o passo 5.

   A APLICAÇÃO NÃO DEVE SENTIR
   O Cockpit conecta como o SERVICE PRINCIPAL dele (app_entry.py define PGUSER
   com o DATABRICKS_CLIENT_ID) e recebe PGHOST/PGDATABASE/PGUSER do recurso
   `database` do app — nada disso fica escrito no código. O schema da aplicação
   pertence a esse service principal, então o REASSIGN OWNED do passo 4 não
   encosta nas tabelas do Cockpit. Trocar o DONO não muda a conexão; o que
   quebraria seria RENOMEAR o banco.

   COMO USAR
   NÃO rode o arquivo inteiro de uma vez. Os passos 4 e 5 usam CONEXÕES
   DIFERENTES, e rodar tudo junto para no meio do caminho (o passo 5 falha com
   "must be able to SET ROLE", porque quem está conectado é o dono antigo).
   Para evitar isso, cada um desses passos começa com uma trava que confere o
   papel conectado e explica o que fazer antes de qualquer alteração.

   Rode PASSO A PASSO, na ordem, conferindo o resultado de cada um. Os passos 1
   a 3 não alteram nada (só leem). A partir do passo 4 há alteração.
   Onde rodar: SQL Editor do Lakebase, ou psql. Os passos 4 e 5 usam CONEXÕES
   DIFERENTES — cada bloco diz com qual papel conectar.

   JÁ PREENCHIDO PARA ESTE CASO
     dono atual    felipe.santos.souza@vale.com   (identidade a ser apagada)
     novo dono     cristian.alves@vale.com
     projeto       masterplancockpit
     branch        production
     banco         databricks-postgres  (nome Postgres: databricks_postgres)

   Projeto, branch e banco vieram do databricks.yml do Cockpit — confirme no
   painel antes do passo 3, porque o databricks.md avisa que o
   LAKEBASE_INSTANCE_NAME está fixo no app.yaml e pode divergir em outro
   workspace. O único placeholder que sobra é <sp_cockpit>, no passo 7: é o
   DATABRICKS_CLIENT_ID do app, na aba Environment.

   SOBRE PASSAR PARA UMA PESSOA
   O roteiro funciona igual, mas a situação se repete quando o Cristian sair.
   Passando para um GRUPO do Databricks, a troca seguinte seria só mexer em
   quem está no grupo. Para mudar de ideia, troque cristian.alves@vale.com pelo
   nome do papel do grupo — o resto do roteiro não muda.

   Referências: Databricks — "Transfer Postgres object ownership", "Manage
   databases", "Manage roles", "Update a Database" (API).
   ============================================================================= */


/* =============================================================================
   PASSO 1 — INVENTÁRIO (não altera nada)
   Conecte como felipe.santos.souza@vale.com. Guarde a saída: é com ela que você confere, no
   passo 6, que não sobrou nada no seu nome.
   ============================================================================= */

-- 1.1 Quais bancos o papel possui. Repita os passos 4 a 7 em CADA banco que
--     aparecer aqui com o seu nome na coluna "dono".
SELECT d.datname        AS banco,
       pg_get_userbyid(d.datdba) AS dono
FROM pg_database d
WHERE d.datallowconn
ORDER BY 1;

-- 1.2 Tabelas, views, sequences e afins que o papel possui NO BANCO ATUAL.
SELECT n.nspname AS esquema,
       c.relname AS objeto,
       CASE c.relkind WHEN 'r' THEN 'tabela'
                      WHEN 'p' THEN 'tabela particionada'
                      WHEN 'v' THEN 'view'
                      WHEN 'm' THEN 'view materializada'
                      WHEN 'S' THEN 'sequence'
                      WHEN 'f' THEN 'tabela externa'
                      ELSE c.relkind::text END AS tipo
FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE pg_get_userbyid(c.relowner) = 'felipe.santos.souza@vale.com'
  AND c.relkind IN ('r','p','v','m','S','f')
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY 1, 2;

-- 1.3 Esquemas que o papel possui.
SELECT nspname AS esquema
FROM pg_namespace
WHERE pg_get_userbyid(nspowner) = 'felipe.santos.souza@vale.com'
  AND nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY 1;

-- 1.4 Funções e procedures.
SELECT n.nspname AS esquema, p.proname AS rotina
FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE pg_get_userbyid(p.proowner) = 'felipe.santos.souza@vale.com'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
ORDER BY 1, 2;

-- 1.5 Tipos criados pelo papel.
SELECT n.nspname AS esquema, t.typname AS tipo
FROM pg_type t
  JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE pg_get_userbyid(t.typowner) = 'felipe.santos.souza@vale.com'
  AND n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND t.typtype <> 'b'
ORDER BY 1, 2;

-- 1.6 Privilégios padrão (default privileges) definidos pelo papel. O REASSIGN
--     OWNED do passo 4 NÃO move isto — anote para recriar no passo 7.
SELECT n.nspname AS esquema, d.defaclobjtype AS tipo_objeto, d.defaclacl AS privilegios
FROM pg_default_acl d
  LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
WHERE pg_get_userbyid(d.defaclrole) = 'felipe.santos.souza@vale.com';


/* =============================================================================
   PASSO 2 — PRÉ-REQUISITOS (não altera nada)
   ============================================================================= */

-- 2.1 Os dois papéis existem neste branch? Tem que devolver DUAS linhas.
--     O cristian.alves@vale.com precisa de papel Postgres ANTES de tudo: sem
--     ele não dá para fazer o passo 5, que roda conectado como ele. Se faltar,
--     crie em Roles & Databases > Add role > OAuth e selecione o usuário
--     (só o papel do dono do projeto nasce automático).
SELECT rolname, rolcanlogin, rolcreatedb, rolcreaterole
FROM pg_roles
WHERE rolname IN ('felipe.santos.souza@vale.com', 'cristian.alves@vale.com');

-- 2.2 Você precisa ser MEMBRO do papel de destino para poder reatribuir.
--     Se o destino for um grupo do Databricks, entre no grupo em
--     Settings > Identity and access > Groups antes de seguir.
SELECT r.rolname AS papel, m.rolname AS membro
FROM pg_auth_members am
  JOIN pg_roles r ON r.oid = am.roleid
  JOIN pg_roles m ON m.oid = am.member
WHERE r.rolname = 'cristian.alves@vale.com'
ORDER BY 2;


/* =============================================================================
   PASSO 3 — TROCAR O DONO DO BANCO  (fora do SQL)
   -----------------------------------------------------------------------------
   Não é ALTER DATABASE: no Lakebase isso se faz pelo painel ou pela API.

   Painel:  branch > aba "Roles & Databases" > menu do banco > trocar o dono.

   Antes da API, pegue o nome do recurso do papel do Cristian (o id do papel
   pode não ser o e-mail):

     databricks postgres list-roles projects/masterplancockpit/branches/production

   Ou, de dentro de um notebook, sem depender do nome do subcomando — a chamada
   crua usa o mesmo caminho REST do PATCH, então não há o que adivinhar:

     from databricks.sdk import WorkspaceClient

     w = WorkspaceClient()
     BRANCH = "projects/masterplancockpit/branches/production"
     EMAIL  = "cristian.alves@vale.com"

     def lista(caminho):
         r = w.api_client.do("GET", f"/api/2.0/postgres/{caminho}")
         # a chave da coleção muda entre versões da API: pega a primeira lista
         return next((v for v in r.values() if isinstance(v, list)), []) or print(r) or []

     for papel in lista(f"{BRANCH}/roles"):
         marca = "   <= este" if EMAIL.lower() in str(papel).lower() else ""
         print(papel.get("name"), marca)

     # de quebra, quem é o dono de cada banco hoje
     for banco in lista(f"{BRANCH}/databases"):
         print(banco.get("name"), "->", (banco.get("status") or {}).get("role"))

   CLI (confira o nome exato do subcomando com `databricks postgres --help`;
   o padrão é <nome do recurso> <update_mask> --json):

     databricks postgres update-database \
       projects/masterplancockpit/branches/production/databases/databricks-postgres \
       spec.role \
       --json '{"spec": {"role": "projects/masterplancockpit/branches/production/roles/cristian.alves@vale.com"}}'

   Python SDK (caminho oficial; num notebook do Databricks o WorkspaceClient
   já se autentica sozinho):

     from databricks.sdk import WorkspaceClient
     from databricks.sdk.service.postgres import Database, DatabaseDatabaseSpec, FieldMask

     w = WorkspaceClient()
     BANCO = "projects/masterplancockpit/branches/production/databases/databricks-postgres"

     result = w.postgres.update_database(
         name=BANCO,
         database=Database(
             name=BANCO,
             spec=DatabaseDatabaseSpec(
                 role="projects/masterplancockpit/branches/production/roles/<id-do-papel-do-cristian>",
             ),
         ),
         update_mask=FieldMask(field_mask=["spec.role"]),
     ).wait()
     print("Novo dono:", result.status.role)

   REST:

     curl -X PATCH \
       "https://$DATABRICKS_HOST/api/2.0/postgres/projects/masterplancockpit/branches/production/databases/databricks-postgres?update_mask=spec.role" \
       -H "Authorization: Bearer $DATABRICKS_TOKEN" \
       -H "Content-Type: application/json" \
       -d '{"spec":{"role":"projects/masterplancockpit/branches/production/roles/cristian.alves@vale.com"}}'

   NÃO mexa em spec.postgres_database: renomear derruba as conexões ativas.
   ============================================================================= */

-- 3.1 Conferência: o banco já deve aparecer com o novo dono.
SELECT datname AS banco, pg_get_userbyid(datdba) AS dono
FROM pg_database
WHERE datname = current_database();


/* =============================================================================
   PASSO 4 — MOVER OS OBJETOS PARA UM PAPEL INTERMEDIÁRIO
   Conecte como felipe.santos.souza@vale.com, no banco a tratar.
   A partir daqui há alteração. O desfazer é o próprio REASSIGN no sentido
   contrário, enquanto os dois papéis existirem.

   Por que o intermediário: o Lakebase não aceita passar a posse direto para um
   papel de grupo com ALTER TABLE ... OWNER TO. O caminho documentado é um papel
   NOLOGIN compartilhado pelos dois lados.
   ============================================================================= */

-- ATENÇÃO: se as consultas 1.2 a 1.5 voltaram TODAS vazias, não rode o passo 4
--     — não há o que mover, e você só criaria um papel à toa. Vá ao passo 3
--     (se ainda não fez) e depois ao 6. Confira as quatro: no Cockpit as
--     tabelas são dos service principals, mas o ESQUEMA era do dono atual.

-- 4.0 Trava: este passo roda como o DONO ATUAL. Se você estiver conectado com
--     outro papel, a execução para aqui, antes de alterar qualquer coisa.
DO $$
BEGIN
  IF current_user <> 'felipe.santos.souza@vale.com' THEN
    RAISE EXCEPTION
      'PARE: o passo 4 roda conectado como felipe.santos.souza@vale.com. Você está como %.',
      current_user;
  END IF;
END $$;

-- 4.1 Papel intermediário, sem login.
CREATE ROLE temp_table_owners NOLOGIN;

-- 4.2 Permissão nos esquemas. Repita para cada esquema do passo 1.3.
--     No Cockpit dentro do Portal as tabelas vivem no esquema `cockpit`
--     (DB_SCHEMA=cockpit) e as antigas ficaram em `public` como backup — mas
--     os dois pertencem a service principals, não a você.
GRANT USAGE, CREATE ON SCHEMA public TO temp_table_owners;
-- GRANT USAGE, CREATE ON SCHEMA cockpit TO temp_table_owners;

-- 4.3 Os dois lados entram no papel intermediário.
GRANT temp_table_owners TO "felipe.santos.souza@vale.com";
GRANT temp_table_owners TO "cristian.alves@vale.com";

-- 4.4 Move TUDO o que é seu neste banco: tabelas, views, views materializadas,
--     sequences, funções, esquemas e tipos.
REASSIGN OWNED BY "felipe.santos.souza@vale.com" TO temp_table_owners;

-- 4.5 Conferência: as consultas 1.2 a 1.5 devem voltar vazias agora.


/* =============================================================================
   PASSO 5 — ENTREGAR AO NOVO DONO
   RECONECTE como cristian.alves@vale.com, no MESMO banco.
   No projeto Lakebase: botão "Connect" > escolher o papel na lista "Roles" >
   "Copy OAuth Token". Depois:

     export PGPASSWORD='<token_oauth>'
     psql -h <host_lakebase> -p 5432 -d databricks_postgres -U "cristian.alves@vale.com" --set=sslmode=require
   ============================================================================= */

-- 5.0 Trava: daqui para baixo é o NOVO DONO quem roda. Conectado como outro
--     papel, o REASSIGN falharia com "must be able to SET ROLE" — o Postgres
--     exige que você seja membro do papel de destino. A trava para antes.
DO $$
BEGIN
  IF current_user <> 'cristian.alves@vale.com' THEN
    RAISE EXCEPTION
      'PARE: o passo 5 roda conectado como cristian.alves@vale.com. Você está como %. Reconecte com o token OAuth dele (projeto > Connect > Roles > Copy OAuth Token).',
      current_user;
  END IF;
END $$;

-- 5.1 Tudo o que está no intermediário passa para o novo dono.
REASSIGN OWNED BY temp_table_owners TO "cristian.alves@vale.com";

-- 5.2 O intermediário não serve para mais nada neste banco.
--     Só rode depois de 5.1; se der erro de dependência, pare e investigue.
DROP ROLE temp_table_owners;


/* -----------------------------------------------------------------------------
   SE O NOVO DONO NÃO CONSEGUIR CONECTAR
   O passo 5 existe porque o Postgres exige ser membro do papel de destino para
   reatribuir. Há duas saídas, as duas rodando como o dono atual:

   a) virar membro do papel do Cristian por um instante, fazer a entrega e sair:

        GRANT "cristian.alves@vale.com" TO "felipe.santos.souza@vale.com";
        REASSIGN OWNED BY temp_table_owners TO "cristian.alves@vale.com";
        DROP ROLE temp_table_owners;
        REVOKE "cristian.alves@vale.com" FROM "felipe.santos.souza@vale.com";

      O GRANT só funciona se você tiver ADMIN sobre o papel dele; se der erro de
      permissão, peça a um administrador do workspace.

   b) desfazer e tentar outro dia — nada se perde, os objetos voltam para você:

        REASSIGN OWNED BY temp_table_owners TO "felipe.santos.souza@vale.com";
        DROP ROLE temp_table_owners;
   ----------------------------------------------------------------------------- */


/* =============================================================================
   PASSO 6 — CONFERIR
   Conecte como quiser (as consultas são de leitura).
   ============================================================================= */

-- 6.1 Nada mais pode aparecer no nome do usuário antigo: as quatro consultas
--     abaixo têm de voltar VAZIAS. Se alguma trouxer linha, repita o passo 4
--     para o objeto que sobrou.
SELECT 'tabela/view/sequence' AS tipo, n.nspname AS esquema, c.relname AS nome
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE pg_get_userbyid(c.relowner) = 'felipe.santos.souza@vale.com'
  AND c.relkind IN ('r','p','v','m','S','f')
  AND n.nspname NOT IN ('pg_catalog','information_schema')
UNION ALL
SELECT 'esquema', nspname, NULL
FROM pg_namespace
WHERE pg_get_userbyid(nspowner) = 'felipe.santos.souza@vale.com'
  AND nspname NOT IN ('pg_catalog','information_schema')
UNION ALL
SELECT 'rotina', n.nspname, p.proname
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE pg_get_userbyid(p.proowner) = 'felipe.santos.souza@vale.com'
  AND n.nspname NOT IN ('pg_catalog','information_schema')
UNION ALL
SELECT 'banco', datname, NULL
FROM pg_database
WHERE pg_get_userbyid(datdba) = 'felipe.santos.souza@vale.com';

-- 6.2 E o novo dono tem de aparecer no lugar.
SELECT n.nspname AS esquema, c.relname AS objeto, pg_get_userbyid(c.relowner) AS dono
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE c.relkind IN ('r','p','v','m','S')
  AND n.nspname NOT IN ('pg_catalog','information_schema')
ORDER BY 1, 2;


/* =============================================================================
   PASSO 7 — PRIVILÉGIOS (o REASSIGN não cuida disto)
   O REASSIGN OWNED muda só a POSSE. Os GRANT existentes e os privilégios
   padrão continuam como estavam, em nome do usuário antigo.
   ============================================================================= */

-- 7.1 Veja quem tem o quê nas tabelas, para decidir o que recriar.
SELECT table_schema, table_name, grantee, string_agg(privilege_type, ', ') AS privilegios
FROM information_schema.role_table_grants
WHERE table_schema NOT IN ('pg_catalog', 'information_schema')
GROUP BY 1, 2, 3
ORDER BY 1, 2, 3;

-- 7.2 Garanta que o service principal do Cockpit continua com o que precisa.
--     Troque <sp_cockpit> pelo DATABRICKS_CLIENT_ID do app (aba Environment).
--     O esquema do Cockpit no Portal é `cockpit`; o service principal precisa de
--     USAGE e CREATE nele, porque o ensure_schema() cria e altera tabelas a cada
--     versão. Rode como o novo dono.
-- GRANT USAGE, CREATE ON SCHEMA cockpit TO "<sp_cockpit>";
-- GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA cockpit TO "<sp_cockpit>";
-- GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA cockpit TO "<sp_cockpit>";

-- 7.3 Privilégios padrão para o que for criado daqui em diante, no nome do
--     NOVO dono (os antigos somem junto com o usuário).
-- ALTER DEFAULT PRIVILEGES FOR ROLE "cristian.alves@vale.com" IN SCHEMA cockpit
--   GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO "<sp_cockpit>";
-- ALTER DEFAULT PRIVILEGES FOR ROLE "cristian.alves@vale.com" IN SCHEMA cockpit
--   GRANT USAGE, SELECT ON SEQUENCES TO "<sp_cockpit>";


/* =============================================================================
   PASSO 8 — OS OUTROS BANCOS
   O REASSIGN OWNED roda só no banco corrente. Para cada banco que apareceu no
   passo 1.1 com o seu nome, reconecte nele e repita os passos 4 a 7.
   ============================================================================= */


/* =============================================================================
   PASSO 9 — ANTES DE APAGAR A CONTA
   -----------------------------------------------------------------------------
   [ ] passo 6.1 voltou vazio em TODOS os bancos;
   [ ] outra pessoa (ou um grupo) tem CAN MANAGE no projeto Lakebase. Permissão
       de projeto é coisa à parte dos papéis do Postgres e vale para o projeto
       inteiro — sem isso ninguém administra o projeto depois;
   [ ] o Cockpit continua subindo e lendo/gravando (teste em /VBM-Cockpit/);
   [ ] se o painel oferecer "Reassign owned objects" ao apagar o papel, saiba
       que ele reatribui o que dá e APAGA o que não dá — por isso este roteiro
       vem antes, para não sobrar nada nessa situação.

   Sem volta: apagar um papel é irreversível, e a reatribuição de posse não se
   desfaz sem apagar o novo papel dono. Só peça a exclusão da conta depois que
   o passo 6.1 estiver limpo.
   ============================================================================= */
