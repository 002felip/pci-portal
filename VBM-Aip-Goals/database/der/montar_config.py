"""Monta o config.json do DER do AIP Goals a partir do esqueleto (esqueleto_config.py) + textos abaixo.
Uso: python3 montar_config.py  (lê schema.json e config.json do esqueleto; grava config.json)"""
import json

s = json.load(open('schema.json'))
c = json.load(open('config.json'))
alt = {t['name']: 40 + 19 * len(t['cols']) for t in s['tables']}

c['titulo'] = 'DER do AIP Goals'
c['subtitulo'] = 'VBM AIP Goals · modelo proposto (fase 1) · Azure SQL, convenções do Schema IBP · 19/11/2026 · níveis de aprovação por ciclo (30/11/2026) · janela do ciclo no comando do fluxo e comentário da devolução opcional (04/12/2026)'
c['descricao_svg'] = 'Diagrama do banco do AIP Goals: o ciclo e os grupos à esquerda, o desdobramento de metas e pesos no centro, o Goal Card com versões e decisões e, à direita, comentários, log e notificações.'
c['legenda_figura'] = ('O <b>AIP_GOAL_CARD</b> é o centro: uma meta do desdobramento numa unidade (BU), com versões, decisão do grupo de aprovação e comentários. '
    'O <b>AIP_CICLO</b> organiza tudo, com as datas da jornada: só um ciclo fica aberto por vez. Pessoas vêm do MDM pela matrícula (CD_MATRICULA). '
    'Passe o mouse numa linha para ver o nome da regra. <b>Clique numa tabela para ver aqui o detalhe dela: cada campo explicado, com exemplo, ligações e regras.</b>')
c['texto_exemplos'] = ('Linhas fictícias, gravadas num banco de teste e aprovadas por todas as regras (exemplos.sql). Campos SG_ usam S/N, como no esquema IBP. Os IDs batem entre as tabelas: '
    'o AIP 2027 (ciclo 2) foi criado a partir do AIP 2026; o Goal Card GC-ONT-04 teve a v1 devolvida no nível 1 para ajuste na unidade e na régua (o comentário e a resposta estão no log), e o GC-ONP-04 foi aprovado nos níveis 1 e 2. '
    'As matrículas são fictícias. Clique numa tabela do diagrama para destacar o exemplo dela.')
c['grupos'] = {
    'cic': {'nome': 'CICLO', 'claro': '#dfe8e2', 'escuro': '#233229'},
    'des': {'nome': 'DESDOBRAMENTO', 'claro': '#efe6d6', 'escuro': '#352d1f'},
    'gc': {'nome': 'GOAL CARD', 'claro': '#dde6ef', 'escuro': '#1f2c38'},
    'aud': {'nome': 'LOG', 'claro': '#e9e1ec', 'escuro': '#2e2533'},
    'ibp': {'nome': 'IBP', 'claro': '#e6e6e6', 'escuro': '#2b2b2b'},
}
c['grupo_destaque'] = 'gc'
c['layout'] = {'largura_tabela': 330, 'colunas': [20, 490, 960, 1430]}
c['formato'] = {'moeda': '', 'decimal': ',', 'fuso_horas': -3, 'prefixos_moeda': [], 'prefixos_percentual': []}

colunas = [
    ('cic', ['AIP_CICLO', 'AIP_CICLO_ETAPA', 'AIP_PAPEL', 'UNIDADE_ORGANIZACIONAL']),
    ('des', ['AIP_CICLO_SITE', 'AIP_META', 'AIP_META_PESO', 'AIP_NIVEL_APROVACAO']),
    ('gc', ['AIP_GOAL_CARD', 'AIP_GOAL_CARD_VERSAO', 'AIP_DECISAO_NIVEL']),
    ('aud', ['AIP_EVENTO_LOG', 'AIP_NOTIFICACAO']),
]
grupo_de = {'UNIDADE_ORGANIZACIONAL': 'cic', 'AIP_NOTIFICACAO': 'aud'}
ordem = []
for i, (g, ts) in enumerate(colunas):
    y = 20
    for t in ts:
        c['tabelas'][t]['pos'] = [i, y]
        c['tabelas'][t]['grupo'] = grupo_de.get(t, g)
        y += alt[t] + 34
        ordem.append(t)
c['ordem'] = ordem

T = {
 'AIP_CICLO': {
  'proposito': 'Um ciclo anual do AIP (ex.: AIP 2027); as etapas da jornada, com nomes e datas, ficam na AIP_CICLO_ETAPA. Só um ciclo pode estar aberto; os fechados ficam para consulta e podem ser reabertos se não houver outro aberto.',
  'campos': {
   'ID_CICLO': 'Número interno do ciclo.',
   'NO_ANO': 'Ano do ciclo, de 2020 a 2100; não se repete.',
   'NM_CICLO': 'Nome mostrado nas telas (ex.: AIP 2027).',
   'SG_STATUS': 'S = ciclo aberto; N = ciclo fechado. Fechar e reabrir é feito na Administração.',
   'ID_CICLO_ORIGEM': 'Ciclo de onde este foi criado (BUs, grupos e metas copiados). Vazio = criado do zero.',
   'DT_CRIACAO': 'Quando o ciclo foi aberto.',
   'CD_MATRICULA_CRIACAO': 'Matrícula (MDM) de quem abriu o ciclo.',
   'DT_FECHAMENTO': 'Quando foi fechado. Preenchido só se FECHADO.',
   'CD_MATRICULA_FECHAMENTO': 'Matrícula de quem fechou. Preenchida só se FECHADO.',
   'QTDE_PONTOS_HERDADOS_COO': 'Pontos que o COO VBM recebe do resultado do CEO (ex.: 75 de 100); o restante vai para as metas do COO. Editado em Metas e pesos.',
   'QTDE_PONTOS_HERDADOS_BU': 'Pontos que cada BU recebe do resultado do COO (ex.: 40 de 100); o restante vai para as metas da BU. Editado em Metas e pesos.'},
  'regras': ['Só um ciclo com SG_STATUS = S por vez (índice único parcial).', 'Ano entre 2020 e 2100 e único.', 'SG_STATUS: S ou N.', 'Data e matrícula de fechamento preenchidas se, e só se, o ciclo estiver FECHADO.', 'Pontos herdados de 0 a 99; cada unidade fecha 100 pts (herdado + metas).', 'Janelas editáveis só com o ciclo aberto (a tela desativa as de ciclo fechado).'],
  'condicional': {'DT_FECHAMENTO': 'se fechado (N)', 'CD_MATRICULA_FECHAMENTO': 'se fechado (N)'},
  'exemplos': ['1 · AIP 2026, fechado', '2 · AIP 2027, aberto, criado do 2026']},
 'AIP_PAPEL': {
  'proposito': 'Quem tem papel no ciclo: pontos focais (por BU), aprovadores (por nível de aprovação) e administradores. Quem não está aqui só lê (qualquer usuário do Portal). Os dados da pessoa vêm do MDM.',
  'campos': {
   'ID_PAPEL': 'Número interno da participação.',
   'ID_CICLO': 'Ciclo em que o papel vale.',
   'CD_MATRICULA': 'Matrícula da pessoa; nome, e-mail, cargo, estado e cidade são lidos do MDM.',
   'TP_GRUPO': 'CONTRIBUIDOR (na tela, Ponto focal: edita os cards da sua BU), APROVACAO (edita e decide os cards que aguardam o nível dela, sem telas administrativas) ou ADMIN (todas as telas).',
   'ID_SITE': 'BU que o ponto focal pode editar (uma linha por BU). Na aprovação, opcional: vazio = o aprovador decide aquele nível em todas as BUs; preenchido = só naquela BU. Vazio na administração.',
   'ID_NIVEL_APROVACAO': 'Só na aprovação: o nível do ciclo em que a pessoa aprova (a mesma pessoa pode estar em vários níveis, uma linha por nível).',
   'SG_ATIVO': 'N = a pessoa perde o acesso sem apagar o histórico.',
   'DT_ATUALIZACAO': 'Última mudança nesta participação (inclusão pelo popup Adicionar usuário, troca de grupo ou desativação). Quem fez fica no Action Log.'},
  'regras': ['TP_GRUPO: CONTRIBUIDOR, APROVACAO, ADMIN.', 'Leitura não precisa de papel: qualquer usuário do Portal lê.', 'BU obrigatória para ponto focal; vazia para aprovação e administrador.', 'Uma pessoa não se repete no mesmo grupo e BU do ciclo.'],
  'condicional': {'ID_SITE': 'se contribuidor'},
  'exemplos': ['1 · Ponto focal de Ontario', '2 · Grupo de aprovação', '3 · Administrador']},
 'UNIDADE_ORGANIZACIONAL': {
  'proposito': 'Estrutura das unidades do desdobramento (D-40): Presidente › CEO › COO › BUs. A BU é a unidade de nível 4; ID_UNIDADE_ORGANIZACIONAL é o ID_SITE das tabelas do AIP. Substitui a IBP.SITES no AIP. Cadastro na Administração › Unidades organizacionais.',
  'campos': {'ID_UNIDADE_ORGANIZACIONAL': 'Identificador da unidade (é o ID_SITE nas tabelas do AIP).', 'NM_UNIDADE_ORGANIZACIONAL': 'Nome mostrado nas telas (ex.: Salobo, CEO VBM). Único.',
    'NO_NIVEL_HIERARQUIA': '1 Presidente, 2 CEO, 3 COO, 4 BU (5 em diante livres).', 'ID_UNIDADE_PAI': 'Unidade do nível acima. Vazio só no nível 1.',
    'NM_AREA': 'Área padrão da unidade; o ciclo guarda a sua em AIP_CICLO_SITE.', 'NM_RESPONSAVEL_AREA': 'Responsável padrão (texto, sem ligação com o MDM).',
    'NM_ESCOPO_ATUACAO': 'Corporativo, Brasil, Canadá, Ásia, Reino Unido…: agrupa as BUs nas telas.', 'CD_MATRICULA': 'Quem fez a última alteração.', 'DT_ATUALIZACAO': 'Quando foi a última alteração.'},
  'regras': ['Nome único.', 'Nível 1 a 9; um só nível 1.', 'Pai obrigatório a partir do nível 2, no nível de cima (validado na API).', 'Excluir só sem unidades abaixo e sem Goal Card submetido ou comentado.'],
  'exemplos': ['1 · Presidente', '2 · CEO VBM', '3 · COO VBM']},
 'AIP_CICLO_SITE': {
  'proposito': 'Uma BU (unidade de nível 4) dentro de um ciclo. Guarda o que é próprio dela naquele ciclo: se participa, a área e o responsável do ciclo e a exceção (texto) mostrada nos Goal Cards. Alimenta as telas Unidades organizacionais e Exceções da Administração.',
  'campos': {'ID_CICLO': 'Ciclo.', 'ID_SITE': 'BU (PM.UNIDADE_ORGANIZACIONAL, nível 4).', 'SG_ATIVA': 'S = o site participa do ciclo; N = tirado do ciclo (não recebe Goal Cards nem avisos e sai das somas), sem apagar o histórico.', 'NM_AREA': 'Área da BU neste ciclo (Area Responsible do Goal Card).', 'NM_RESPONSAVEL_AREA': 'Responsável neste ciclo (texto; muda de um ciclo para outro).', 'DS_EXCECAO': 'Texto de Exceptions and Considerations do site, escolhido pelo administrador na aba Exceções (não editável pela BU). Pode ser o mesmo para vários sites.', 'SG_EXCECAO_VER': 'S = o texto aparece no Goal Card do site (olho aberto); N = oculto (olho riscado).'},
  'regras': ['Um registro por BU em cada ciclo.', 'Só unidades de nível 4.'],
  'exemplos': ['AIP 2027 · Onça Puma (4), Kilma Cunha e texto do Brasil', 'AIP 2027 · Ontario (5), texto do Canadá oculto']},
 'AIP_META': {
  'proposito': 'As metas de cada nível do desdobramento (número, título, tipo e direção). As metas da BU podem vir de uma meta do COO.',
  'campos': {
   'ID_META': 'Número interno da meta.',
   'ID_CICLO': 'Ciclo da meta.', 'CD_NIVEL': 'Nível da meta: CEO, COO, BU ou N5 a N9 (níveis abaixo da BU, D-43).',
   'NO_META': 'Número mostrado nas telas (ex.: 04); único no nível.',
   'NO_ORDEM': 'Posição da meta na lista do nível (D-79), gravada quando o administrador arrasta as metas na Goals Matrix ou no AIP Goals. Vazio = segue o NO_META; a meta 0 fica sempre no topo.',
   'NM_TITULO': 'Título da meta (Goal Title).',
   'TP_META': 'FORMULA (Por fórmula) ou MARCOS (Por marcos).',
   'TP_ORIENTACAO': 'MAIOR (maior é melhor) ou MENOR (menor é melhor).',
   'ID_META_ORIGEM': 'Meta do nível acima de onde esta foi desdobrada. Vazio = meta própria do nível.',
   'VL_PESO': 'Peso das metas do CEO e do COO (um valor só, pois há um só COO e um só CEO). Vazio nas metas da BU, que têm um peso por site na AIP_META_PESO.',
   'SG_ATIVA': 'N = fora do ciclo, sem apagar o histórico.'},
  'regras': ['Número único por ciclo e nível.', 'CD_NIVEL: CEO, COO, BU ou N5 a N9 (níveis abaixo da BU, D-43).', 'TP_META: FORMULA ou MARCOS; TP_ORIENTACAO: MAIOR ou MENOR.'],
  'exemplos': ['1 · Meta 02 do COO', '2 · Meta 04 das BUs', '3 · Meta 05 da BU, desdobrada da 02 do COO']},
 'AIP_META_PESO': {
  'proposito': 'O peso de cada meta da BU em cada site. Somado aos pontos herdados, fecha os 100 pontos do site (RN-16). As metas do CEO e do COO têm um peso só, na própria AIP_META.',
  'campos': {'ID_META': 'Meta da BU.', 'ID_SITE': 'Site que recebe o peso.', 'VL_PESO': 'Pontos da meta nesta unidade (aceita meio ponto, ex.: 7,5).'},
  'regras': ['Um peso por meta e site; maior que zero.', 'Para cada site: pontos herdados + soma dos pesos = 100 (validado na API antes de gravar).'],
  'exemplos': ['Meta 04 vale 10 em Onça Puma', 'Meta 04 vale 10 em Ontario', 'Meta 05 vale 5 em Ontario']},
 'AIP_GOAL_CARD': {
  'proposito': 'O Goal Card de uma meta da BU num site (ex.: GC-ONT-04): estado atual, nível de aprovação em que aguarda, versão oficial e o rascunho em edição.',
  'campos': {
   'ID_GOAL_CARD': 'Número interno do card.',
   'CD_GOAL_CARD': 'Código mostrado nas telas: GC-<BU>-<meta>.',
   'ID_META': 'Meta do card.',
   'ID_SITE': 'Site (BU) dono do card.',
   'TP_ESTADO': 'RASCUNHO, EM_APROVACAO, EM_REVISAO (devolvido para ajuste) ou APROVADO. Não existe Negado no modelo.',
   'NO_VERSAO_OFICIAL': 'Versão aprovada que vale como oficial. Preenchida só se APROVADO.',
   'DS_EXCECAO': 'Exceção própria desta meta nesta unidade (D-62), escrita na Administração › Exceções. Vazia = o card mostra a exceção padrão da unidade (AIP_CICLO_SITE).',
   'ID_NIVEL_APROVACAO': 'Nível de aprovação em que o card aguarda (EM_APROVACAO) ou em que parou ao ser devolvido (EM_REVISAO): ao ressubmeter, volta a esse nível. Vazio em rascunho e aprovado.',
   'DS_RASCUNHO': 'O que o ponto focal já digitou e salvou, mas ainda não submeteu: guarda os campos do card em JSON. Ex.: {"objective": "Cumprir o orçamento de produção", "unit": "%", "ruler": {"min": 95, "meta": 100, "exc": 105}} (faltam fórmula, evidência e exceções da BU). Ao submeter, o conteúdo vira a versão vN e o rascunho é limpo. Vazio = nada pendente (card aprovado ou recém-criado).',
   'CD_MATRICULA': 'Matrícula de quem fez a última mudança no card.',
   'DT_ATUALIZACAO': 'Quando foi a última mudança (coluna "Última atualização").'},
  'regras': ['Código único; um card por meta e site.', 'Em aprovação ou devolvido, o card guarda o nível em que aguarda ou parou.', 'TP_ESTADO: RASCUNHO, EM_APROVACAO, EM_REVISAO, APROVADO.', 'Versão oficial preenchida se, e só se, APROVADO.'],
  'condicional': {'NO_VERSAO_OFICIAL': 'se APROVADO'},
  'exemplos': ['1 · GC-ONT-04, devolvido para ajuste', '2 · GC-ONP-04, aprovado (v1 oficial)', '3 · GC-ONT-05, rascunho com 2 campos preenchidos']},
 'AIP_GOAL_CARD_VERSAO': {
  'proposito': 'Cada submissão gera uma versão (v1, v2…) com a foto de todos os campos e o resultado final: aprovada (no último nível) ou devolvida (em qualquer nível). A decisão de cada nível fica na AIP_DECISAO_NIVEL. É o que as telas Versões e Aprovações usam.',
  'campos': {'ID_VERSAO': 'Número interno da versão.', 'ID_GOAL_CARD': 'Card da versão.', 'NO_VERSAO': 'Número da versão no card (1, 2…).', 'TP_MOTIVO': 'SUBMISSAO, RESUBMISSAO ou REABERTURA.', 'DS_CAMPOS': 'Foto dos campos do card no momento da submissão.', 'DT_VERSAO': 'Quando foi submetida.', 'CD_MATRICULA_AUTOR': 'Quem submeteu.', 'TP_DECISAO': 'APROVADO ou DEVOLVIDO. Vazio = aguardando decisão.', 'DS_COMENTARIO_DECISAO': 'Justificativa da decisão; obrigatória para devolver (mínimo de caracteres controlado na aplicação).', 'DS_REVISAO_SECOES': 'Marcação de cada seção na decisão: OK ou AJUSTAR (ex.: {"UNIT": "AJUSTAR"}). Devolver exige ao menos uma AJUSTAR.', 'DT_DECISAO': 'Quando foi decidida.', 'CD_MATRICULA_DECISAO': 'Membro do grupo que decidiu (não pode ser quem editou ou submeteu, RN-12).'},
  'regras': ['Número de versão único por card.', 'TP_MOTIVO: SUBMISSAO, RESUBMISSAO, REABERTURA.', 'Os campos da versão não mudam depois da submissão; a decisão é gravada uma única vez (decisão idempotente).', 'TP_DECISAO: APROVADO, DEVOLVIDO; data, quem decidiu e revisão das seções vêm juntos.', 'Comentário obrigatório se DEVOLVIDO.'],
  'condicional': {'TP_DECISAO': 'depois da decisão', 'DS_COMENTARIO_DECISAO': 'se devolvido', 'DS_REVISAO_SECOES': 'depois da decisão', 'DT_DECISAO': 'depois da decisão', 'CD_MATRICULA_DECISAO': 'depois da decisão'},
  'exemplos': ['1 · v1 do GC-ONT-04, devolvida', '2 · v1 do GC-ONP-04, aprovada']},
 'AIP_CICLO_ETAPA': {
  'proposito': 'As etapas da jornada do ciclo, em ordem, com nome em português e em inglês e as datas de início e fim. As 4 de origem (Desdobramento COO, Propostas BU\'s, Calibração e Aprovação, Goal Card oficial) têm código fixo e só mudam de nome; o administrador acrescenta mais, no fim, até 8 etapas (D-55). A etapa de hoje é a última cujo início já passou.',
  'campos': {
   'ID_CICLO_ETAPA': 'Número interno da etapa.',
   'ID_CICLO': 'Ciclo da etapa.',
   'NO_ORDEM': 'Posição na jornada: 1, 2, 3… (de 1 a 8, única no ciclo). Só a última etapa acrescentada pode ser retirada.',
   'CD_ETAPA': 'Código: desdobramento, proposta, calibracao e oficial (de origem, fixos) ou e5, e6… (acrescentadas). Não muda quando o nome muda.',
   'NM_ETAPA': 'Nome da etapa em português, mostrado nas telas.',
   'NM_ETAPA_EN': 'Nome da etapa em inglês.',
   'DT_INICIO': 'Início da etapa; vem preenchido com o fim da anterior e pode ser alterado. Vazio no ciclo recém-aberto (D-35).',
   'DT_FIM': 'Fim da etapa; depois do início.',
   'CD_ATIVIDADE': 'Atividade da janela (D-75), escolhida no combo da Administração: cascata (metas cascateadas), proposta (cards enviados ÷ cadastrados), nivel1…nivel9 (cards aprovados no nível de aprovação com esse código) ou nenhuma (só prazo). Vazio = padrão pela etapa de origem.'},
  'regras': ['Uma posição e um código por etapa em cada ciclo (UQ).', 'NO_ORDEM entre 1 e 8.', 'O fim vem depois do início; os inícios seguem a ordem das etapas.', 'Datas editáveis só com o ciclo aberto (D-35); um novo ciclo copia as etapas do anterior, com as datas em branco.'],
  'condicional': {'DT_INICIO': 'ciclo recém-aberto: em branco', 'DT_FIM': 'ciclo recém-aberto: em branco'},
  'exemplos': ['1 · 2026, Desdobramento COO', '2 · 2026, Propostas BU\'s', '3 · 2026, Calibração e Aprovação']},
 'AIP_NIVEL_APROVACAO': {
  'proposito': 'Os níveis de aprovação do ciclo, na ordem do fluxo (ex.: 1 Área reguladora das metas, 2 Diretor das Business Units, 3 Diretor COO). O card submetido vai ao nível 1 e, a cada aprovação, segue ao próximo nível que vale para o tipo da sua unidade; só o último nível torna a versão oficial. Cadastrados pelo administrador antes de o ciclo começar; um novo ciclo copia os do anterior.',
  'campos': {
   'ID_NIVEL_APROVACAO': 'Número interno do nível.',
   'ID_CICLO': 'Ciclo em que o nível vale.',
   'NO_NIVEL': 'Código do nível, que segue em todo o fluxo: 1, 2, 3… sem buracos e único no ciclo. Só o último nível pode ser retirado, e só se não tiver decisões nem cards esperando.',
   'NM_AREA_APROVADORA': 'Nome da área responsável pela aprovação (ex.: Diretor COO). Mostrado na linha do tempo do card e nas Aprovações.',
   'DS_NIVEIS_UNIDADE': 'Tipos de unidade (nível da hierarquia) que passam por este nível, separados por vírgula: 4 = só BUs; 2,3 = CEO e COO. Vazio = todos.',
   'SG_ATIVO': 'N = o nível sai do fluxo sem apagar o histórico das decisões.',
   'CD_MATRICULA': 'Matrícula de quem cadastrou ou alterou o nível.',
   'DT_ATUALIZACAO': 'Quando o nível foi alterado pela última vez.'},
  'regras': ['Um código de nível por ciclo (UQ).', 'NO_NIVEL entre 1 e 20.', 'SG_ATIVO: S ou N.', 'Card já aprovado não refaz nível criado depois.'],
  'exemplos': ['1 · Área reguladora das metas (todas as unidades)', '2 · Diretor das Business Units (só BUs)', '3 · Diretor COO (só BUs)']},
 'AIP_DECISAO_NIVEL': {
  'proposito': 'A decisão de cada nível de aprovação sobre uma versão do card: aprovado (o card segue ao próximo nível) ou devolvido (volta ao ponto focal e, ressubmetido, retorna a este nível), com a marcação das seções e o comentário.',
  'campos': {
   'ID_VERSAO': 'Versão do card decidida.', 'ID_NIVEL_APROVACAO': 'Nível que decidiu.',
   'TP_DECISAO': 'APROVADO ou DEVOLVIDO.',
   'DS_COMENTARIO_DECISAO': 'Justificativa da decisão. Obrigatória se devolvido.',
   'DS_REVISAO_SECOES': 'Marcação de cada seção (OK ou AJUSTAR) e o motivo dos ajustes, em JSON.',
   'CD_MATRICULA_DECISAO': 'Matrícula de quem decidiu.', 'DT_DECISAO': 'Quando decidiu.'},
  'regras': ['Uma decisão por versão e nível (PK composta).', 'TP_DECISAO: APROVADO ou DEVOLVIDO.', 'Comentário obrigatório se devolvido.'],
  'exemplos': ['1 · v1 do GC-ONT-04 devolvida no nível 1', '2 · v1 do GC-ONP-04 aprovada no nível 1', '3 · v1 do GC-ONP-04 aprovada no nível 2']},
 'AIP_EVENTO_LOG': {
  'proposito': 'A linha do tempo única e imutável do ciclo (Action Log): submissões, decisões, comentários do Goal Card (com respostas), mudanças de configuração e abertura/fechamento de ciclo, com antes e depois.',
  'campos': {
   'ID_EVENTO': 'Número interno do evento.', 'ID_CICLO': 'Ciclo do evento.',
   'TP_EVENTO': 'RASCUNHO, SUBMISSAO, RECOLHIMENTO, DECISAO, REABERTURA, COMENTARIO, CONFIGURACAO, CICLO_ABERTO, CICLO_FECHADO, CICLO_REABERTO ou ACESSO_NEGADO.',
   'DT_EVENTO': 'Quando aconteceu.', 'CD_MATRICULA': 'Quem fez.', 'TP_GRUPO': 'Grupo da pessoa no momento (mostrado ao lado do nome).',
   'ID_GOAL_CARD': 'Card envolvido. Vazio em eventos de ciclo e configuração.', 'CD_SECAO': 'Seção envolvida, quando houver.', 'DS_COMENTARIO': 'Texto do comentário (eventos COMENTARIO) ou da justificativa da decisão.', 'ID_EVENTO_PAI': 'Comentário respondido. Vazio = comentário novo.',
   'DS_ANTES': 'Valor antes da mudança.', 'DS_DEPOIS': 'Valor depois da mudança.'},
  'regras': ['Registro imutável: um gatilho bloqueia UPDATE e DELETE.', 'TP_EVENTO numa lista fixa (inclui abrir, fechar e reabrir ciclo).', 'Evento COMENTARIO exige texto, card e seção.'],
  'condicional': {'DS_COMENTARIO': 'se comentário', 'ID_EVENTO_PAI': 'se resposta'},
  'exemplos': ['1 · AIP 2026 fechado', '2 · v1 do GC-ONT-04 submetida', '3 · Aprovador comenta na Unit']},
 'AIP_NOTIFICACAO': {
  'proposito': 'Avisos gerados a partir dos eventos (ex.: card devolvido), por e-mail ou na aplicação, com envio e leitura.',
  'campos': {'ID_NOTIFICACAO': 'Número interno do aviso.', 'ID_EVENTO': 'Evento que gerou o aviso.', 'CD_MATRICULA_DESTINO': 'Quem recebe (e-mail vem do MDM).', 'TP_CANAL': 'EMAIL ou APP.', 'DT_ENVIO': 'Quando foi enviado. Vazio = na fila.', 'DT_LEITURA': 'Quando foi lido. Vazio = não lido.'},
  'regras': ['TP_CANAL: EMAIL ou APP.', 'Só tem leitura depois de enviado.'],
  'exemplos': ['1 · E-mail lido pelo ponto focal', '2 · Aviso na aplicação ainda não lido']},
}
for t, v in T.items():
    tab = c['tabelas'][t]
    faltam = set(tab['campos']) - set(v['campos'])
    assert not faltam, (t, faltam)
    assert len(v['exemplos']) == len(tab['exemplos']), (t, len(tab['exemplos']))
    tab.update(v)

rot = {
 ('AIP_CICLO', 'ID_CICLO_ORIGEM'): 'criado a partir de',
 ('AIP_PAPEL', 'ID_CICLO'): 'participa de', ('AIP_PAPEL', 'ID_SITE'): 'atua na',
 ('UNIDADE_ORGANIZACIONAL', 'ID_UNIDADE_PAI'): 'abaixo de', ('AIP_CICLO_SITE', 'ID_CICLO'): 'participa de', ('AIP_CICLO_SITE', 'ID_SITE'): 'é a BU',
 ('AIP_META', 'ID_CICLO'): 'meta do', ('AIP_META', 'ID_META_ORIGEM'): 'desdobrada de',
 ('AIP_META_PESO', 'ID_META'): 'peso da', ('AIP_META_PESO', 'ID_SITE'): 'na BU',
 ('AIP_GOAL_CARD', 'ID_META'): 'card da', ('AIP_GOAL_CARD', 'ID_SITE'): 'da BU',
 ('AIP_GOAL_CARD_VERSAO', 'ID_GOAL_CARD'): 'versão de',
 ('AIP_NIVEL_APROVACAO', 'ID_CICLO'): 'nível do', ('AIP_CICLO_ETAPA', 'ID_CICLO'): 'etapa do', ('AIP_PAPEL', 'ID_NIVEL_APROVACAO'): 'aprova no nível', ('AIP_GOAL_CARD', 'ID_NIVEL_APROVACAO'): 'aguarda o nível',
 ('AIP_DECISAO_NIVEL', 'ID_VERSAO'): 'decide a versão', ('AIP_DECISAO_NIVEL', 'ID_NIVEL_APROVACAO'): 'decidida pelo nível',

 ('AIP_EVENTO_LOG', 'ID_EVENTO_PAI'): 'responde a', ('AIP_EVENTO_LOG', 'ID_CICLO'): 'registrado em',
 ('AIP_EVENTO_LOG', 'ID_GOAL_CARD'): 'sobre', ('AIP_NOTIFICACAO', 'ID_EVENTO'): 'avisa sobre',
}
for l in c['ligacoes']:
    l['rotulo'] = rot[(l['filho'], l['campo'])]

c['secoes_extras'] = [{'id': 'como-pontos', 'html': (
 '<section class="explica" id="como-pontos"><h2>Como os pontos descem do CEO até a BU</h2>'
 '<p>Cada site (e o CEO e o COO) precisa fechar 100 pontos. Uma parte vem do resultado do nível acima '
 '(<code>QTDE_PONTOS_HERDADOS_COO</code> e <code>_BU</code> do AIP_CICLO) e o restante é distribuído entre as metas do nível (<code>VL_PESO</code> da AIP_META_PESO).</p>'
 '<ol class="ordem"><li>O CEO fecha 100 pontos só com metas próprias (não herda).</li>'
 '<li>O COO herda 75 pontos do resultado do CEO e distribui 25 entre as suas metas (ex.: meta 02 com 5 pontos).</li>'
 '<li>Cada BU herda 40 pontos do resultado do COO e distribui 60 entre as metas da BU (ex.: meta 04 com 10 pontos em Ontario).</li>'
 '<li>Meta: herdado + soma dos pesos = total em todos os sites, no CEO e no COO (RN-16). Nunca acima do total (bloqueado); abaixo, a tela avisa e deixa salvar parcial para terminar depois.</li></ol>'
 '<div class="tscroll"><table class="passo"><thead><tr><th>Quem</th><th>Herdado</th><th>Metas</th><th>Total</th></tr></thead><tbody>'
 '<tr><td>CEO VBM</td><td>0</td><td>100</td><td>100</td></tr><tr><td>COO VBM</td><td>75</td><td>25</td><td>100</td></tr>'
 '<tr class="hl"><td>Ontario</td><td>40</td><td>60</td><td>100</td></tr></tbody></table></div></section>')}]
c['secoes_extras'].append({'id': 'enxuto', 'html': (
 '<section class="explica" id="enxuto"><h2>O que foi simplificado nesta revisão</h2>'
 '<p>De 16 para 12 tabelas do AIP (mais a UNIDADE_ORGANIZACIONAL), sem perder nenhuma regra das telas:</p>'
 '<ul class="fn">'
 '<li><code>AIP_CICLO_JANELA</code><span>Virou a AIP_CICLO_ETAPA, com nome em português e inglês e a possibilidade de acrescentar etapas (D-55).</span></li>'
 '<li><code>AIP_UNIDADE</code><span>Não existe: o desdobramento usa o próprio site. O que era da unidade ficou na AIP_CICLO_SITE (diretor, exceção, participa) e o peso do CEO e do COO na AIP_META.</span></li>'
 '<li><code>AIP_BU</code><span>A BU é a unidade de nível 4 da UNIDADE_ORGANIZACIONAL (ID_SITE).</span></li>'
 '<li><code>AIP_DECISAO</code> e <code>AIP_REVISAO_SECAO</code><span>Viraram colunas da AIP_GOAL_CARD_VERSAO (resultado final) e, com os níveis de aprovação por ciclo, a decisão de cada nível ficou na AIP_DECISAO_NIVEL, com a marcação das seções em DS_REVISAO_SECOES.</span></li>'
 '<li><code>AIP_COMENTARIO</code><span>Cada comentário já era um evento do Action Log: agora é só o evento COMENTARIO, com resposta em ID_EVENTO_PAI.</span></li>'
 '<li><code>AIP_NIVEL</code><span>Com CEO, COO e BU fixos (100 pts), os pontos herdados viraram colunas do AIP_CICLO e o nível virou o código CD_NIVEL na meta e na unidade. A aba Parâmetros foi descontinuada.</span></li>'
 '<li><code>GG e GA</code><span>Fora no primeiro momento: o desdobramento vai até a BU,.</span></li>'
 '</ul></section>')})
c['tabelas']['AIP_CICLO']['link_extra'] = {'href': '#como-pontos', 'texto': 'Ver como os pontos descem ↓'}
c['tabelas']['AIP_META_PESO']['link_extra'] = {'href': '#como-pontos', 'texto': 'Ver como os pontos descem ↓'}
c['funcoes'] = [{'nome': 'aip_evento_imutavel', 'descricao': 'Gatilho da AIP_EVENTO_LOG: recusa qualquer UPDATE ou DELETE, mantendo o Action Log imutável.'}]
json.dump(c, open('config.json', 'w'), ensure_ascii=False, indent=1)
print('ok', len(c['ligacoes']), 'ligações')
